import { NodeApiConfig } from "../config/env.js";
import { createServiceStorageClient } from "../repositories/supabaseClient.js";

export interface StorageService {
  uploadPrivateImage(objectPath: string, data: Buffer, contentType: string): Promise<boolean>;
  createSignedUrl(objectPath: string, expiresInSeconds?: number): Promise<string | null>;
  deletePrivateImage(objectPath: string): Promise<boolean>;
}

/**
 * Server-side Supabase Storage client for private crop scan images.
 * Uses service-role credentials strictly for private bucket upload and short-lived signed URLs
 * AFTER route-level ownership verification. Never returns public URLs.
 */
export class SupabaseStorageService implements StorageService {
  constructor(private readonly cfg: NodeApiConfig) {}

  get isConfigured(): boolean {
    return Boolean(this.cfg.supabaseUrl && this.cfg.supabaseServiceRoleKey);
  }

  async uploadPrivateImage(
    objectPath: string,
    data: Buffer,
    contentType: string,
  ): Promise<boolean> {
    if (!this.isConfigured || !objectPath) return false;
    try {
      const sb = createServiceStorageClient(this.cfg);
      const { error } = await sb.storage
        .from(this.cfg.supabaseStorageBucketScans)
        .upload(objectPath, data, { contentType, upsert: true });
      return !error;
    } catch {
      return false;
    }
  }

  async createSignedUrl(
    objectPath: string,
    expiresInSeconds = this.cfg.signedUrlExpiresSeconds,
  ): Promise<string | null> {
    if (!this.isConfigured || !objectPath) return null;
    try {
      const sb = createServiceStorageClient(this.cfg);
      const { data, error } = await sb.storage
        .from(this.cfg.supabaseStorageBucketScans)
        .createSignedUrl(objectPath, expiresInSeconds);
      if (error || !data?.signedUrl) return null;
      return data.signedUrl;
    } catch {
      return null;
    }
  }

  async deletePrivateImage(objectPath: string): Promise<boolean> {
    if (!this.isConfigured || !objectPath) return false;
    try {
      const sb = createServiceStorageClient(this.cfg);
      const { error } = await sb.storage
        .from(this.cfg.supabaseStorageBucketScans)
        .remove([objectPath]);
      return !error;
    } catch {
      return false;
    }
  }
}
