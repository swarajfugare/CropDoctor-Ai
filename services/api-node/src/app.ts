import crypto from "node:crypto";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import Fastify, { FastifyInstance } from "fastify";
import { loadConfig, NodeApiConfig } from "./config/env.js";
import {
  AuthenticatedUser,
  createSupabaseJwtVerifier,
  ensureSuperAdmin,
  extractBearerToken,
  JwtVerifier,
} from "./middleware/auth.js";
import { CropRepository, SupabaseCropRepository } from "./repositories/cropRepo.js";
import {
  DiaryRepository,
  ExpenseRepository,
  FollowUpRepository,
  SupabaseDiaryRepository,
  SupabaseExpenseRepository,
  SupabaseFollowUpRepository,
} from "./repositories/farmerOpsRepo.js";
import { FarmRepository, SupabaseFarmRepository } from "./repositories/farmRepo.js";
import { PlotRepository, SupabasePlotRepository } from "./repositories/plotRepo.js";
import { ProfileRepository, SupabaseProfileRepository } from "./repositories/profileRepo.js";
import { PublicRepository, SupabasePublicRepository } from "./repositories/publicRepo.js";
import {
  AdvisoryRepository,
  ReportsRepository,
  SupabaseAdvisoryRepository,
  SupabaseReportsRepository,
} from "./repositories/reportsAdvisoryRepo.js";
import { ScanRepository, SupabaseScanRepository } from "./repositories/scanRepo.js";
import { registerAdvisoryRoutes } from "./routes/advisories.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerCropRoutes } from "./routes/crops.js";
import { registerDiaryRoutes } from "./routes/diary.js";
import { registerExpenseRoutes } from "./routes/expenses.js";
import { registerFarmRoutes } from "./routes/farms.js";
import { registerFollowUpRoutes } from "./routes/followUps.js";
import { registerHealthRoutes } from "./routes/health.js";
import { registerPlotRoutes } from "./routes/plots.js";
import { registerProfileRoutes } from "./routes/profile.js";
import { registerPublicRoutes } from "./routes/public.js";
import { registerReportRoutes } from "./routes/reports.js";
import { registerScanRoutes } from "./routes/scans.js";
import { EmailService, SmtpEmailService } from "./services/emailService.js";
import { GeminiCropAdapter } from "./services/geminiAdapter.js";
import { StorageService, SupabaseStorageService } from "./services/storageService.js";
import { AppError, formatErrorEnvelope, NotFoundError } from "./utils/errors.js";

export interface AppDependencies {
  config?: NodeApiConfig;
  jwtVerifier?: JwtVerifier;
  profileRepo?: ProfileRepository;
  farmRepo?: FarmRepository;
  plotRepo?: PlotRepository;
  cropRepo?: CropRepository;
  diaryRepo?: DiaryRepository;
  expenseRepo?: ExpenseRepository;
  followUpRepo?: FollowUpRepository;
  scanRepo?: ScanRepository;
  storageService?: StorageService;
  geminiAdapter?: GeminiCropAdapter;
  reportsRepo?: ReportsRepository;
  advisoryRepo?: AdvisoryRepository;
  publicRepo?: PublicRepository;
  emailService?: EmailService;
}

export async function buildApp(deps: AppDependencies = {}): Promise<FastifyInstance> {
  const cfg = deps.config ?? loadConfig();
  const verifier = deps.jwtVerifier ?? createSupabaseJwtVerifier(cfg);
  const profileRepo = deps.profileRepo ?? new SupabaseProfileRepository(cfg);
  const farmRepo = deps.farmRepo ?? new SupabaseFarmRepository(cfg);
  const plotRepo = deps.plotRepo ?? new SupabasePlotRepository(cfg);
  const cropRepo = deps.cropRepo ?? new SupabaseCropRepository(cfg);
  const diaryRepo = deps.diaryRepo ?? new SupabaseDiaryRepository(cfg);
  const expenseRepo = deps.expenseRepo ?? new SupabaseExpenseRepository(cfg);
  const followUpRepo = deps.followUpRepo ?? new SupabaseFollowUpRepository(cfg);
  const scanRepo = deps.scanRepo ?? new SupabaseScanRepository(cfg);
  const storageService = deps.storageService ?? new SupabaseStorageService(cfg);
  const geminiAdapter = deps.geminiAdapter ?? new GeminiCropAdapter(cfg);
  const reportsRepo = deps.reportsRepo ?? new SupabaseReportsRepository(cfg);
  const advisoryRepo = deps.advisoryRepo ?? new SupabaseAdvisoryRepository(cfg);
  const publicRepo = deps.publicRepo ?? new SupabasePublicRepository(cfg);
  const emailService = deps.emailService ?? new SmtpEmailService(cfg);

  const app = Fastify({
    logger: {
      level: cfg.logLevel,
      redact: [
        "req.headers.authorization",
        "req.headers.apikey",
        "*.password",
        "*.token",
      ],
    },
    bodyLimit: cfg.maxUploadSizeBytes,
    genReqId: (req) => (req.headers["x-request-id"] as string | undefined) ?? crypto.randomUUID(),
  });

  await app.register(cors, {
    origin: cfg.corsAllowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type", "X-Request-ID"],
  });

  await app.register(multipart, {
    limits: { fileSize: cfg.maxUploadSizeBytes, files: 1 },
  });

  await app.register(rateLimit, {
    max: cfg.rateLimitPerMinute,
    timeWindow: "1 minute",
    allowList: (req) => req.url.endsWith("/health"),
    errorResponseBuilder: (req, context) => ({
      statusCode: 429,
      ...formatErrorEnvelope(
        "RATE_LIMITED",
        `Rate limit exceeded. Retry in ${Math.ceil(context.ttl / 1000)}s.`,
        req.id,
      ),
    }),
  });

  app.addHook("onSend", async (req, reply, payload) => {
    reply.header("X-Request-ID", req.id);
    return payload;
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof AppError) {
      return reply
        .code(err.statusCode)
        .send(formatErrorEnvelope(err.code, err.message, req.id, err.details));
    }
    const fastifyErr = err as { statusCode?: number; code?: string; message?: string };
    if (fastifyErr.statusCode === 429) {
      return reply
        .code(429)
        .send(
          formatErrorEnvelope(
            "RATE_LIMITED",
            fastifyErr.message || "Too many requests. Please slow down and try again.",
            req.id,
          ),
        );
    }
    if (fastifyErr.statusCode === 413 || fastifyErr.code === "FST_ERR_CTP_BODY_TOO_LARGE") {
      return reply
        .code(413)
        .send(formatErrorEnvelope("PAYLOAD_TOO_LARGE", "Request payload exceeds limit", req.id));
    }
    req.log.error({ err_name: err instanceof Error ? err.name : "UnknownError" }, "Unhandled error");
    return reply
      .code(500)
      .send(formatErrorEnvelope("INTERNAL_SERVER_ERROR", "An unexpected error occurred", req.id));
  });

  const authenticate = async (authHeader: string | undefined): Promise<AuthenticatedUser> => {
    const token = extractBearerToken(authHeader);
    return verifier(token);
  };

  registerHealthRoutes(app, cfg);
  registerAuthRoutes(app, authenticate, profileRepo);
  registerProfileRoutes(app, authenticate, profileRepo);
  registerFarmRoutes(app, authenticate, farmRepo);
  registerPlotRoutes(app, authenticate, plotRepo, farmRepo);
  registerCropRoutes(app, authenticate, cropRepo, plotRepo);
  registerDiaryRoutes(app, authenticate, diaryRepo, farmRepo);
  registerExpenseRoutes(app, authenticate, expenseRepo, farmRepo);
  registerFollowUpRoutes(app, authenticate, followUpRepo, cropRepo);
  registerScanRoutes(app, cfg, authenticate, {
    scanRepo,
    farmRepo,
    plotRepo,
    cropRepo,
    storageService,
    geminiAdapter,
  });
  registerReportRoutes(app, authenticate, {
    reportsRepo,
    scanRepo,
    cropRepo,
    storageService,
  });
  registerAdvisoryRoutes(app, advisoryRepo);
  registerPublicRoutes(app, cfg, publicRepo, emailService);

  // Foundational Super Admin identity check preserving Phase 6.1 contract
  app.get("/api/v1/admin/me", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const profile = await profileRepo.getById(user.userId, user.accessToken);
    if (!profile) throw new NotFoundError("Profile");
    ensureSuperAdmin(profile.role, profile.is_active);
    return {
      user_id: user.userId,
      email: user.email,
      full_name: profile.full_name,
      role: profile.role,
      is_active: profile.is_active,
    };
  });

  return app;
}
