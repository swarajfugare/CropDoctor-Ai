import crypto from "node:crypto";
import fs from "node:fs";
import { NodeApiConfig } from "../config/env.js";

export interface FcmSendPayload {
  token: string;
  title: string;
  body: string;
  category: string;
  deepLink: string;
  notificationId: string;
}

export interface FcmSendResult {
  ok: boolean;
  messageId?: string;
  errorCode?: string;
  errorMessage?: string;
  invalidToken?: boolean;
}

export interface FcmService {
  isConfigured(): boolean;
  sendToToken(payload: FcmSendPayload): Promise<FcmSendResult>;
}

interface ServiceAccountCreds {
  project_id?: string;
  client_email: string;
  private_key: string;
  token_uri?: string;
}

export class GoogleFcmService implements FcmService {
  private cachedToken: { accessToken: string; expiresAtMs: number } | null = null;
  private parsedCreds: ServiceAccountCreds | null | undefined = undefined;

  constructor(private readonly cfg: NodeApiConfig) {}

  private loadCredentials(): ServiceAccountCreds | null {
    if (this.parsedCreds !== undefined) return this.parsedCreds;

    let rawJson = this.cfg.fcmServiceAccountJson;
    if (!rawJson && this.cfg.googleApplicationCredentials) {
      try {
        if (fs.existsSync(this.cfg.googleApplicationCredentials)) {
          rawJson = fs.readFileSync(this.cfg.googleApplicationCredentials, "utf8");
        }
      } catch {
        this.parsedCreds = null;
        return null;
      }
    }

    if (!rawJson) {
      this.parsedCreds = null;
      return null;
    }

    try {
      const parsed = JSON.parse(rawJson) as Partial<ServiceAccountCreds>;
      if (!parsed.client_email || !parsed.private_key) {
        this.parsedCreds = null;
        return null;
      }
      this.parsedCreds = {
        project_id: parsed.project_id,
        client_email: parsed.client_email,
        private_key: parsed.private_key,
        token_uri: parsed.token_uri || "https://oauth2.googleapis.com/token",
      };
      return this.parsedCreds;
    } catch {
      this.parsedCreds = null;
      return null;
    }
  }

  private resolveProjectId(): string {
    return this.cfg.fcmProjectId || this.loadCredentials()?.project_id || "";
  }

  isConfigured(): boolean {
    return Boolean(this.resolveProjectId() && this.loadCredentials());
  }

  private async getAccessToken(creds: ServiceAccountCreds): Promise<string> {
    const now = Date.now();
    if (this.cachedToken && this.cachedToken.expiresAtMs - 60_000 > now) {
      return this.cachedToken.accessToken;
    }

    const iat = Math.floor(now / 1000);
    const exp = iat + 3600;
    const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
    const claims = Buffer.from(
      JSON.stringify({
        iss: creds.client_email,
        scope: "https://www.googleapis.com/auth/firebase.messaging",
        aud: creds.token_uri || "https://oauth2.googleapis.com/token",
        iat,
        exp,
      }),
    ).toString("base64url");

    const unsigned = `${header}.${claims}`;
    const signer = crypto.createSign("RSA-SHA256");
    signer.update(unsigned);
    signer.end();
    const signature = signer.sign(creds.private_key, "base64url");
    const assertion = `${unsigned}.${signature}`;

    const tokenRes = await fetch(creds.token_uri || "https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }),
    });

    if (!tokenRes.ok) {
      throw new Error(`Google OAuth2 token exchange failed (${tokenRes.status})`);
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
    if (!tokenJson.access_token) {
      throw new Error("Google OAuth2 response missing access_token");
    }

    this.cachedToken = {
      accessToken: tokenJson.access_token,
      expiresAtMs: now + (tokenJson.expires_in ?? 3600) * 1000,
    };
    return tokenJson.access_token;
  }

  async sendToToken(payload: FcmSendPayload): Promise<FcmSendResult> {
    const projectId = this.resolveProjectId();
    const creds = this.loadCredentials();
    if (!projectId || !creds) {
      return {
        ok: false,
        errorCode: "FCM_NOT_CONFIGURED",
        errorMessage:
          "Firebase Cloud Messaging credentials are not configured on the server (FCM_PROJECT_ID / GOOGLE_APPLICATION_CREDENTIALS).",
      };
    }

    try {
      const accessToken = await this.getAccessToken(creds);
      const endpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/messages:send`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            token: payload.token,
            notification: {
              title: payload.title,
              body: payload.body,
            },
            data: {
              notification_id: payload.notificationId,
              category: payload.category,
              deep_link: payload.deepLink,
            },
            android: {
              priority: "HIGH",
              notification: {
                channel_id: payload.category,
                click_action: "OPEN_CROPDOCTOR_DEEP_LINK",
              },
            },
          },
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        name?: string;
        error?: { status?: string; message?: string; details?: Array<{ errorCode?: string }> };
      };

      if (res.ok && body.name) {
        return { ok: true, messageId: body.name };
      }

      const fcmDetailCode = body.error?.details?.find((d) => d.errorCode)?.errorCode;
      const errCode = fcmDetailCode || body.error?.status || `HTTP_${res.status}`;
      const invalidToken = errCode === "UNREGISTERED" || errCode === "INVALID_ARGUMENT";
      return {
        ok: false,
        errorCode: errCode,
        errorMessage: body.error?.message || `FCM send failed (${res.status})`,
        invalidToken,
      };
    } catch (err) {
      return {
        ok: false,
        errorCode: "FCM_REQUEST_FAILED",
        errorMessage: err instanceof Error ? err.message : "FCM transport error",
      };
    }
  }
}
