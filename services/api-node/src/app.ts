import crypto from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import Fastify, { FastifyInstance } from "fastify";
import { loadConfig, NodeApiConfig } from "./config/env.js";
import {
  AuthenticatedUser,
  createSupabaseJwtVerifier,
  extractBearerToken,
  JwtVerifier,
} from "./middleware/auth.js";
import { AdminRepository, SupabaseAdminRepository } from "./repositories/adminRepo.js";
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
import {
  NotificationRepository,
  SupabaseNotificationRepository,
} from "./repositories/notificationRepo.js";
import { PublicRepository, SupabasePublicRepository } from "./repositories/publicRepo.js";
import {
  AdvisoryRepository,
  ReportsRepository,
  SupabaseAdvisoryRepository,
  SupabaseReportsRepository,
} from "./repositories/reportsAdvisoryRepo.js";
import { ScanRepository, SupabaseScanRepository } from "./repositories/scanRepo.js";
import { registerAdminRoutes } from "./routes/admin.js";
import { registerAdvisoryRoutes } from "./routes/advisories.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerCropRoutes } from "./routes/crops.js";
import { registerDiaryRoutes } from "./routes/diary.js";
import { registerExpenseRoutes } from "./routes/expenses.js";
import { registerFarmRoutes } from "./routes/farms.js";
import { registerFollowUpRoutes } from "./routes/followUps.js";
import { registerHealthRoutes } from "./routes/health.js";
import { registerIntelligenceRoutes } from "./routes/intelligence.js";
import { registerNotificationRoutes } from "./routes/notifications.js";
import { registerPlotRoutes } from "./routes/plots.js";
import { registerProfileRoutes } from "./routes/profile.js";
import { registerPublicRoutes } from "./routes/public.js";
import { registerReportRoutes } from "./routes/reports.js";
import { registerScanRoutes } from "./routes/scans.js";
import { registerSettingsRoutes } from "./routes/settings.js";
import { registerWebAuthRoutes, WebAuthService } from "./routes/webAuth.js";
import { EmailService, SmtpEmailService } from "./services/emailService.js";
import { FcmService, GoogleFcmService } from "./services/fcmService.js";
import { GeminiCropAdapter } from "./services/geminiAdapter.js";
import {
  classifyApiRateLimit,
  createRateLimitKeyGenerator,
  shouldBypassApiRateLimit,
} from "./services/rateLimitPolicy.js";
import { ShortShareStore } from "./services/shareTokenService.js";
import { SettingsService } from "./services/settingsService.js";
import { StorageService, SupabaseStorageService } from "./services/storageService.js";
import { OpenMeteoWeatherService, WeatherService } from "./services/weatherService.js";
import { AppError, formatErrorEnvelope } from "./utils/errors.js";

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
  adminRepo?: AdminRepository;
  weatherService?: WeatherService;
  notificationRepo?: NotificationRepository;
  fcmService?: FcmService;
  webAuthService?: WebAuthService;
  nextHandler?: (req: IncomingMessage, res: ServerResponse) => Promise<void> | void;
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
  const notificationRepo = deps.notificationRepo ?? new SupabaseNotificationRepository(cfg);
  const fcmService = deps.fcmService ?? new GoogleFcmService(cfg);
  const adminRepo = deps.adminRepo ?? new SupabaseAdminRepository(cfg, storageService);
  const weatherService = deps.weatherService ?? new OpenMeteoWeatherService(cfg.openMeteoBaseUrl);

  const app = Fastify({
    routerOptions: { maxParamLength: 4096 },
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
    limits: { fileSize: Math.max(cfg.maxUploadSizeBytes, 150 * 1024 * 1024), files: 1 },
  });

  const generateRateLimitKey = createRateLimitKeyGenerator(verifier);

  await app.register(rateLimit, {
    max: (req) => classifyApiRateLimit(req.method, req.url, cfg).max,
    timeWindow: "1 minute",
    keyGenerator: (req) => generateRateLimitKey(req, cfg),
    allowList: (req) => shouldBypassApiRateLimit(req.url),
    addHeadersOnExceeding: {
      "x-ratelimit-limit": true,
      "x-ratelimit-remaining": true,
      "x-ratelimit-reset": true,
    },
    addHeaders: {
      "x-ratelimit-limit": true,
      "x-ratelimit-remaining": true,
      "x-ratelimit-reset": true,
      "retry-after": true,
    },
    errorResponseBuilder: (req, context) => {
      const retryAfterSec = Math.max(1, Math.ceil(context.ttl / 1000));
      return {
        statusCode: 429,
        ...formatErrorEnvelope(
          "RATE_LIMITED",
          `Rate limit exceeded. Retry in ${retryAfterSec}s.`,
          req.id,
          { retry_after_seconds: retryAfterSec },
        ),
      };
    },
  });

  app.addHook("onSend", async (req, reply, payload) => {
    reply.header("X-Request-ID", req.id);
    if (req.url.startsWith("/api/v1/") && !reply.hasHeader("cache-control")) {
      reply.header("Cache-Control", "private, no-store");
    }
    return payload;
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof AppError) {
      if (err.statusCode >= 500) {
        req.log.error(
          {
            err_code: err.code,
            err_message: err.message.slice(0, 300),
            method: req.method,
            url: req.url,
          },
          "Server AppError",
        );
      }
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
    const safeMsg = err instanceof Error ? err.message : "Unknown error";
    req.log.error(
      {
        err_name: err instanceof Error ? err.name : "UnknownError",
        err_message: safeMsg.slice(0, 300),
        method: req.method,
        url: req.url,
      },
      "Unhandled error",
    );
    return reply
      .code(500)
      .send(formatErrorEnvelope("INTERNAL_SERVER_ERROR", "An unexpected error occurred", req.id));
  });

  const authenticate = async (authHeader: string | undefined): Promise<AuthenticatedUser> => {
    const token = extractBearerToken(authHeader);
    return verifier(token);
  };

  const settingsService = new SettingsService(cfg);
  registerHealthRoutes(app, cfg);
  registerAuthRoutes(app, cfg, authenticate, profileRepo);
  registerProfileRoutes(app, authenticate, profileRepo);
  registerFarmRoutes(app, authenticate, farmRepo, settingsService);
  registerPlotRoutes(app, authenticate, plotRepo, farmRepo);
  registerCropRoutes(app, authenticate, cropRepo, plotRepo);
  registerDiaryRoutes(app, authenticate, diaryRepo, farmRepo);
  registerExpenseRoutes(app, authenticate, expenseRepo, farmRepo);
  const shortShareStore = new ShortShareStore();

  registerFollowUpRoutes(app, authenticate, followUpRepo, cropRepo);
  registerScanRoutes(app, cfg, authenticate, {
    scanRepo,
    farmRepo,
    plotRepo,
    cropRepo,
    storageService,
    geminiAdapter,
    shortShareStore,
    settingsService,
  });
  registerReportRoutes(app, authenticate, {
    reportsRepo,
    scanRepo,
    cropRepo,
    storageService,
  });
  registerAdvisoryRoutes(app, advisoryRepo);
  registerPublicRoutes(app, cfg, publicRepo, emailService, { scanRepo, shortShareStore, settingsService });
  registerIntelligenceRoutes(app, cfg, authenticate, weatherService);
  registerAdminRoutes(app, authenticate, profileRepo, adminRepo, geminiAdapter, cfg);
  registerSettingsRoutes(app, cfg, authenticate, profileRepo, adminRepo, settingsService, {
    geminiAdapter,
    emailService,
  });
  registerNotificationRoutes(
    app,
    authenticate,
    profileRepo,
    notificationRepo,
    fcmService,
    adminRepo,
  );
  registerWebAuthRoutes(app, cfg, profileRepo, deps.webAuthService, settingsService);

  app.addHook("preHandler", async (request, reply) => {
    const urlPath = request.url.split("?")[0];
    if (
      !urlPath.startsWith("/api/v1/") ||
      urlPath.startsWith("/api/v1/health") ||
      urlPath.startsWith("/api/v1/admin") ||
      urlPath.startsWith("/api/v1/public") ||
      urlPath.startsWith("/api/v1/auth") ||
      urlPath.startsWith("/api/v1/web/auth")
    ) {
      return;
    }
    const effective = await settingsService.getEffectiveSettings();
    if (effective.maintenance.api_maintenance_mode || effective.maintenance.maintenance_mode) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return reply.code(503).send({
          error: {
            code: "MAINTENANCE_MODE",
            message:
              effective.maintenance.maintenance_message ||
              "Platform is currently undergoing scheduled maintenance.",
          },
        });
      }
    }
  });

  const nextHandler = deps.nextHandler;
  if (nextHandler) {
    app.setNotFoundHandler(async (request, reply) => {
      if (request.url === "/api/v1" || request.url.startsWith("/api/v1/")) {
        return reply
          .code(404)
          .send(formatErrorEnvelope("NOT_FOUND", "Endpoint not found", request.id));
      }
      reply.hijack();
      await nextHandler(request.raw, reply.raw);
    });
  }

  return app;
}
