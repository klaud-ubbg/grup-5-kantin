import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import type { ApiConfig } from '../config';
import { ApiError } from '../lib/errors';
import type { Logger } from '../lib/logger';
import type { LoginInput, RegisterInput } from '../lib/validate';
import type { AuthMode, AuthUser, UserRole } from '../types';

export interface AuthSession {
  token: string;
  user: AuthUser;
}

export interface AuthService {
  readonly mode: AuthMode;
  /** Returns the signed-in user for a bearer token, or null when the token is not valid. */
  verify(token: string): Promise<AuthUser | null>;
  /** Dev-mode email + password accounts (Supabase Auth handles this in the browser in production). */
  register?(input: RegisterInput): Promise<AuthSession>;
  login?(input: LoginInput): Promise<AuthSession>;
}

interface DevUserRecord {
  id: string;
  name: string;
  email: string;
  salt: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 32).toString('hex');
}

function toAuthUser(record: DevUserRecord): AuthUser {
  return { id: record.id, email: record.email, name: record.name, role: record.role, mode: 'dev' };
}

/**
 * Local/demo auth service: real email + password accounts kept in memory.
 * Passwords are salted and hashed with scrypt; tokens are random opaque strings.
 * Staff accounts are created explicitly through POST /api/auth/register (role=staff) —
 * there is no auto-login and no shared magic token.
 */
export class DevAuthService implements AuthService {
  readonly mode = 'dev' as const;
  private readonly usersByEmail = new Map<string, DevUserRecord>();
  private readonly usersById = new Map<string, DevUserRecord>();
  private readonly tokens = new Map<string, string>();

  constructor(private readonly adminEmails: string[] = []) {}

  async register(input: RegisterInput): Promise<AuthSession> {
    const email = input.email.trim().toLowerCase();
    if (this.usersByEmail.has(email)) {
      throw new ApiError(409, 'This email is already registered. Please sign in instead.', 'email_taken');
    }
    const salt = randomBytes(16).toString('hex');
    const record: DevUserRecord = {
      id: randomUUID(),
      name: input.name.trim(),
      email,
      salt,
      passwordHash: hashPassword(input.password, salt),
      role: this.adminEmails.includes(email) ? 'admin' : input.role,
      createdAt: new Date().toISOString(),
    };
    this.usersByEmail.set(email, record);
    this.usersById.set(record.id, record);
    return this.issueToken(record);
  }

  async login(input: LoginInput): Promise<AuthSession> {
    const email = input.email.trim().toLowerCase();
    const record = this.usersByEmail.get(email);
    if (!record) {
      throw new ApiError(401, 'Incorrect email or password.', 'invalid_credentials');
    }
    const candidate = Buffer.from(hashPassword(input.password, record.salt), 'hex');
    const expected = Buffer.from(record.passwordHash, 'hex');
    if (candidate.length !== expected.length || !timingSafeEqual(candidate, expected)) {
      throw new ApiError(401, 'Incorrect email or password.', 'invalid_credentials');
    }
    return this.issueToken(record);
  }

  async verify(token: string): Promise<AuthUser | null> {
    const email = this.tokens.get(token);
    if (!email) return null;
    const record = this.usersByEmail.get(email);
    return record ? toAuthUser(record) : null;
  }

  private issueToken(record: DevUserRecord): AuthSession {
    const token = randomBytes(24).toString('hex');
    this.tokens.set(token, record.email);
    return { token, user: toAuthUser(record) };
  }
}

/**
 * Production auth service: verifies Supabase Auth access tokens via
 * `GET {SUPABASE_URL}/auth/v1/user`. A signed-in user is staff only when their
 * verified email is listed in STAFF_EMAILS (fail closed when the allowlist is empty).
 */
export function createSupabaseAuthService(
  config: Pick<ApiConfig, 'supabaseUrl' | 'supabaseAnonKey' | 'staffEmails' | 'adminEmails'>,
  logger: Logger,
  fetchImpl: typeof fetch = fetch
): AuthService {
  return {
    mode: 'supabase',
    async verify(token: string) {
      if (!config.supabaseUrl || !config.supabaseAnonKey) {
        logger.error('AUTH_MODE=supabase but SUPABASE_URL / SUPABASE_ANON_KEY is not configured');
        return null;
      }
      let response: Response;
      try {
        response = await fetchImpl(`${config.supabaseUrl}/auth/v1/user`, {
          headers: {
            apikey: config.supabaseAnonKey,
            Authorization: `Bearer ${token}`,
          },
          signal: AbortSignal.timeout(6000),
        });
      } catch (error) {
        logger.warn('supabase auth unreachable', { error: (error as Error).message });
        throw new ApiError(503, 'The authentication service is temporarily unreachable. Please try again.', 'auth_unavailable');
      }
      if (response.status === 401 || response.status === 403) return null;
      if (!response.ok) {
        logger.warn('supabase auth returned an error', { status: response.status });
        throw new ApiError(503, 'The authentication service is having trouble. Please try again.', 'auth_unavailable');
      }
      const user = (await response.json().catch(() => null)) as
        | { id?: string; email?: string; user_metadata?: { full_name?: string; name?: string } }
        | null;
      if (!user?.id || !user?.email) return null;
      const email = user.email.toLowerCase();
      const isStaff = config.staffEmails.length > 0 && config.staffEmails.includes(email);
      const name = (user.user_metadata?.full_name || user.user_metadata?.name || email.split('@')[0] || 'Pengguna').toString();
      return {
        id: user.id,
        email,
        name,
        role: config.adminEmails.includes(email) ? 'admin' : isStaff ? 'staff' : 'customer',
        mode: 'supabase',
      };
    },
  };
}

export function createAuthService(
  config: Pick<ApiConfig, 'authMode' | 'supabaseUrl' | 'supabaseAnonKey' | 'staffEmails' | 'adminEmails'>,
  logger: Logger,
  fetchImpl: typeof fetch = fetch
): AuthService {
  if (config.authMode === 'dev') return new DevAuthService(config.adminEmails);
  return createSupabaseAuthService(config, logger, fetchImpl);
}
