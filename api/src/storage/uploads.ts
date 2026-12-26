import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ApiConfig } from '../config';
import { ApiError } from '../lib/errors';
import type { Logger } from '../lib/logger';

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export interface UploadResult {
  url: string;
  key: string;
  bytes: number;
}

export interface Uploader {
  /** Absolute directory served at /uploads for local uploads; null for Supabase Storage. */
  readonly publicDir: string | null;
  savePng(buffer: Buffer): Promise<UploadResult>;
}

export function isPngBuffer(buffer: Buffer): boolean {
  return buffer.length > PNG_SIGNATURE.length && buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE);
}

/** Dev/demo uploader: writes PNG files to a local folder that the API serves at /uploads. */
export class LocalUploader implements Uploader {
  readonly publicDir: string;

  constructor(dir: string) {
    this.publicDir = path.resolve(dir);
  }

  async savePng(buffer: Buffer): Promise<UploadResult> {
    const key = `${randomUUID()}.png`;
    await mkdir(this.publicDir, { recursive: true });
    await writeFile(path.join(this.publicDir, key), buffer);
    return { url: `/uploads/${key}`, key, bytes: buffer.length };
  }
}

/**
 * Production uploader: stores PNGs in a public Supabase Storage bucket using the
 * service-role key (server-side only, never exposed to the browser).
 */
export class SupabaseStorageUploader implements Uploader {
  readonly publicDir = null;
  private readonly fetchImpl: typeof fetch;

  constructor(
    private readonly options: { supabaseUrl: string; serviceRoleKey: string; bucket: string; fetchImpl?: typeof fetch }
  ) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async savePng(buffer: Buffer): Promise<UploadResult> {
    const key = `menu/${randomUUID()}.png`;
    const endpoint = `${this.options.supabaseUrl}/storage/v1/object/${encodeURIComponent(this.options.bucket)}/${key}`;
    let response: Response;
    try {
      response = await this.fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.options.serviceRoleKey}`,
          apikey: this.options.serviceRoleKey,
          'Content-Type': 'image/png',
          'Cache-Control': '31536000',
          'x-upsert': 'false',
        },
        body: new Uint8Array(buffer),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      throw new ApiError(502, `Could not upload the image to Supabase Storage: ${(error as Error).message}`, 'upload_failed');
    }
    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 200);
      throw new ApiError(502, `Could not upload the image to Supabase Storage (HTTP ${response.status}). ${detail}`, 'upload_failed');
    }
    const url = `${this.options.supabaseUrl}/storage/v1/object/public/${encodeURIComponent(this.options.bucket)}/${key}`;
    return { url, key, bytes: buffer.length };
  }
}

export function createUploader(config: Pick<ApiConfig, 'authMode' | 'supabaseUrl' | 'supabaseServiceRoleKey' | 'storageBucket' | 'uploadDir'>, logger?: Logger): Uploader {
  if (config.authMode === 'supabase' && config.supabaseUrl && config.supabaseServiceRoleKey) {
    return new SupabaseStorageUploader({
      supabaseUrl: config.supabaseUrl,
      serviceRoleKey: config.supabaseServiceRoleKey,
      bucket: config.storageBucket,
    });
  }
  if (config.authMode === 'supabase') {
    logger?.warn('SUPABASE_SERVICE_ROLE_KEY is not set — PNG uploads fall back to local disk (ephemeral on Render)', {
      bucket: config.storageBucket,
    });
  }
  return new LocalUploader(config.uploadDir);
}
