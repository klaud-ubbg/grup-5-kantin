import type { AuthMode } from './types';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

export interface ApiConfig {
  nodeEnv: string;
  port: number;
  logLevel: LogLevel;
  serviceName: string;
  version: string;
  databaseUrl: string;
  databaseSsl: boolean;
  redisUrl: string;
  queueKey: string;
  workerHeartbeatKey: string;
  processedKey: string;
  failedKey: string;
  eventsChannel: string;
  corsOrigins: string[];
  allowVercelPreviews: boolean;
  authMode: AuthMode;
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
  staffEmails: string[];
  adminEmails: string[];
  storageBucket: string;
  uploadDir: string;
  demoMode: boolean;
}

const LOG_LEVELS: LogLevel[] = ['debug', 'info', 'warn', 'error', 'silent'];

export function splitList(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

function parseLogLevel(value: string | undefined): LogLevel {
  const candidate = (value ?? 'info').toLowerCase() as LogLevel;
  return LOG_LEVELS.includes(candidate) ? candidate : 'info';
}

function parseAuthMode(value: string | undefined, env: NodeJS.ProcessEnv): AuthMode {
  const explicit = (value ?? '').toLowerCase();
  if (explicit === 'dev' || explicit === 'supabase') return explicit;
  const nodeEnv = env.NODE_ENV ?? 'development';
  if (env.SUPABASE_URL && env.SUPABASE_ANON_KEY) return 'supabase';
  return nodeEnv === 'production' ? 'supabase' : 'dev';
}

function parsePort(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const nodeEnv = env.NODE_ENV ?? 'development';
  const corsOrigins = env.CORS_ORIGINS
    ? splitList(env.CORS_ORIGINS)
    : ['http://localhost:3000', 'http://127.0.0.1:3000'];
  const demoMode = env.DEMO_MODE === '1' || env.DEMO_MODE === 'true';
  const authMode = demoMode ? 'dev' : parseAuthMode(env.AUTH_MODE, env);

  return {
    nodeEnv,
    port: parsePort(env.PORT, 8080),
    logLevel: parseLogLevel(env.LOG_LEVEL),
    serviceName: 'kantin-api',
    version: env.APP_VERSION ?? '1.0.0',
    databaseUrl: (env.DATABASE_URL ?? '').trim(),
    databaseSsl: (env.DATABASE_SSL ?? 'true').toLowerCase() !== 'false',
    redisUrl: (env.REDIS_URL ?? '').trim(),
    queueKey: env.QUEUE_KEY ?? 'kantin:orders:jobs',
    workerHeartbeatKey: env.WORKER_HEARTBEAT_KEY ?? 'kantin:worker:heartbeat',
    processedKey: env.PROCESSED_KEY ?? 'kantin:worker:processed',
    failedKey: env.FAILED_KEY ?? 'kantin:worker:failed',
    eventsChannel: env.EVENTS_CHANNEL ?? 'kantin:orders:events',
    corsOrigins,
    allowVercelPreviews: (env.ALLOW_VERCEL_PREVIEWS ?? 'true').toLowerCase() !== 'false',
    authMode,
    supabaseUrl: (env.SUPABASE_URL ?? '').trim().replace(/\/+$/, ''),
    supabaseAnonKey: (env.SUPABASE_ANON_KEY ?? '').trim(),
    supabaseServiceRoleKey: (env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim(),
    adminEmails: splitList(env.ADMIN_EMAILS).map((email) => email.toLowerCase()),
    staffEmails: splitList(env.STAFF_EMAILS).map((email) => email.toLowerCase()),
    storageBucket: (env.SUPABASE_STORAGE_BUCKET ?? 'menu-images').trim() || 'menu-images',
    uploadDir: (env.UPLOAD_DIR ?? '.data/uploads').trim() || '.data/uploads',
    demoMode,
  };
}
