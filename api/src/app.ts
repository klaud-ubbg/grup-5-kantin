import cors, { type CorsOptions } from 'cors';
import express, { type ErrorRequestHandler, type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import { ZodError } from 'zod';
import type { AuthService } from './auth/authService';
import type { ApiConfig } from './config';
import { toPublicOrder, type PublicOrder } from './lib/dto';
import { ApiError } from './lib/errors';
import { UUID_REGEX } from './lib/format';
import type { Logger } from './lib/logger';
import { normalizeOrderCode } from './lib/orderCode';
import {
  createMenuItemSchema,
  createOrderSchema,
  loginSchema,
  parseWithSchema,
  registerSchema,
  updateMenuItemSchema,
  updateStatusSchema,
} from './lib/validate';
import type { EventBus, OrderQueue } from './queue/types';
import type { Repository } from './repositories/types';
import { OrderService, type ExportRange } from './services/orderService';
import { isPngBuffer, MAX_UPLOAD_BYTES, type Uploader } from './storage/uploads';
import type { AuthUser, OrderStatus } from './types';

export interface AppDeps {
  config: ApiConfig;
  repo: Repository;
  queue: OrderQueue;
  events: EventBus;
  auth: AuthService;
  uploader?: Uploader;
  logger: Logger;
  startedAt?: number;
}

interface CheckResult {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;

const asyncHandler =
  (handler: AsyncHandler): RequestHandler =>
  (req, res, next) => {
    handler(req, res, next).catch(next);
  };

async function measure(task: () => Promise<unknown>): Promise<CheckResult> {
  const started = Date.now();
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      task(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timed out after 3s')), 3000);
        timer.unref?.();
      }),
    ]);
    return { ok: true, latencyMs: Date.now() - started };
  } catch (error) {
    return { ok: false, latencyMs: Date.now() - started, error: (error as Error).message };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function buildCorsOptions(config: ApiConfig): CorsOptions {
  const allowAll = config.corsOrigins.includes('*');
  const allowed = new Set(config.corsOrigins);
  return {
    origin(origin, callback) {
      if (!origin || allowAll || allowed.has(origin)) return callback(null, true);
      if (config.allowVercelPreviews && /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin)) return callback(null, true);
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    // Lets the storefront read the timestamped CSV filename on cross-origin downloads.
    exposedHeaders: ['Content-Disposition'],
    maxAge: 86_400,
  };
}

export function createApp(deps: AppDeps): express.Express {
  const { config, repo, queue, events, auth, logger } = deps;
  const uploader: Uploader | undefined = deps.uploader;
  const startedAt = deps.startedAt ?? Date.now();
  const service = new OrderService(repo, queue, events, logger);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(cors(buildCorsOptions(config)));

  // Local dev/demo uploads (production uses the Supabase Storage public URL instead).
  if (uploader?.publicDir) {
    app.use('/uploads', express.static(uploader.publicDir, { index: false, immutable: true, maxAge: '30d' }));
  }

  app.use(express.json({ limit: '64kb' }));

  // Compact request log (health checks are skipped to keep Render logs readable).
  app.use((req, res, next) => {
    const started = process.hrtime.bigint();
    res.on('finish', () => {
      if (req.path === '/health') return;
      const durationMs = Number(process.hrtime.bigint() - started) / 1e6;
      const meta = { method: req.method, path: req.path, status: res.statusCode, ms: Math.round(durationMs) };
      if (req.path === '/api/status' || (req.method === 'GET' && req.path === '/api/admin/orders')) logger.debug('http', meta);
      else logger.info('http', meta);
    });
    next();
  });

  // ------------------------------------------------------------ auth utils ---
  const bearerToken = (req: Request): string | null => {
    const header = req.headers.authorization ?? '';
    return header.startsWith('Bearer ') ? header.slice(7).trim() || null : null;
  };

  /** Returns the verified user, or throws 401 when the token is missing/invalid. */
  const resolveUser = async (req: Request): Promise<AuthUser> => {
    const token = bearerToken(req);
    if (!token) throw new ApiError(401, 'Please sign in first.', 'unauthorized');
    const user = await auth.verify(token);
    if (!user) throw new ApiError(401, 'Your session has expired. Please sign in again.', 'unauthorized');
    return user;
  };

  const optionalUser = async (req: Request): Promise<AuthUser | null> => {
    if (!bearerToken(req)) return null;
    return resolveUser(req);
  };

  const requireUser = asyncHandler(async (req, res, next) => {
    res.locals.user = await resolveUser(req);
    next();
  });

  const requireStaff = asyncHandler(async (req, res, next) => {
    const user = await resolveUser(req);
    if (user.role !== 'staff' && user.role !== 'admin') {
      throw new ApiError(403, 'This account is not a staff account yet. Register as staff first, or ask an admin to add your email to STAFF_EMAILS.', 'forbidden');
    }
    res.locals.user = user;
    next();
  });

  // ------------------------------------------------------------- service ---
  app.get('/', (_req, res) => {
    res.json({
      service: config.serviceName,
      description: 'Kantin Online (Group 5) — order API for Kantin UBBG',
      version: config.version,
      docs: 'https://github.com/klaud-ubbg',
      endpoints: {
        health: 'GET /health',
        menu: 'GET /api/menu',
        register: 'POST /api/auth/register (dev mode)',
        login: 'POST /api/auth/login (dev mode)',
        me: 'GET /api/auth/me (Bearer token)',
        createOrder: 'POST /api/orders (optional Bearer token)',
        myOrders: 'GET /api/orders/mine (Bearer token)',
        trackOrder: 'GET /api/orders/:code',
        liveTracking: 'GET /api/orders/:code/stream (SSE)',
        status: 'GET /api/status',
        admin: 'GET /api/admin/* (Bearer staff token)',
        uploadPng: 'POST /api/admin/uploads (Bearer staff token, image/png, max 4 MB)',
      },
    });
  });

  app.get(
    '/health',
    asyncHandler(async (_req, res) => {
      const [database, redis] = await Promise.all([measure(() => repo.ping()), measure(() => queue.ping())]);
      const ok = database.ok && redis.ok;
      res.status(ok ? 200 : 503).json({
        status: ok ? 'ok' : 'degraded',
        service: config.serviceName,
        version: config.version,
        uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
        timestamp: new Date().toISOString(),
        checks: { database, redis },
      });
    })
  );

  // ---------------------------------------------------------------- auth ---
  app.post(
    '/api/auth/register',
    asyncHandler(async (req, res) => {
      if (auth.mode !== 'dev' || !auth.register) {
        throw new ApiError(400, 'In production, registration is handled by Supabase Auth on the Create account page.', 'use_supabase_auth');
      }
      const input = parseWithSchema(registerSchema, req.body);
      const session = await auth.register(input);
      res.status(201).json(session);
    })
  );

  app.post(
    '/api/auth/login',
    asyncHandler(async (req, res) => {
      if (auth.mode !== 'dev' || !auth.login) {
        throw new ApiError(400, 'In production, sign-in is handled by Supabase Auth on the Sign in page.', 'use_supabase_auth');
      }
      const input = parseWithSchema(loginSchema, req.body);
      const session = await auth.login(input);
      res.json(session);
    })
  );

  app.get('/api/auth/me', requireUser, (req, res) => {
    const user = res.locals.user as AuthUser;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role, mode: user.mode } });
  });

  // -------------------------------------------------------------- public ---
  app.get(
    '/api/status',
    asyncHandler(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json(await service.getPublicStatus());
    })
  );

  app.get(
    '/api/menu',
    asyncHandler(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      const menu = await service.getMenu();
      res.json({ ...menu, updatedAt: new Date().toISOString() });
    })
  );

  app.post(
    '/api/orders',
    asyncHandler(async (req, res) => {
      const input = parseWithSchema(createOrderSchema, req.body);
      const user = await optionalUser(req);
      const order = await service.createOrder(input, user ? { email: user.email } : null);
      res.status(201).location(`/api/orders/${order.orderCode}`).json({ order: toPublicOrder(order, 0) });
    })
  );

  app.get(
    '/api/orders/mine',
    requireUser,
    asyncHandler(async (req, res) => {
      const user = res.locals.user as AuthUser;
      const limit = Number.parseInt(typeof req.query.limit === 'string' ? req.query.limit : '100', 10);
      const orders = await service.listOrdersForCustomer(user.email, Number.isFinite(limit) ? limit : 100);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ orders: orders.map((order) => toPublicOrder(order, 0)) });
    })
  );

  app.get(
    '/api/orders/:code',
    asyncHandler(async (req, res) => {
      const code = normalizeOrderCode(String(req.params.code));
      const result = await service.getPublicOrder(code);
      if (!result) throw new ApiError(404, `We couldn't find an order with code ${code}.`, 'order_not_found');
      res.setHeader('Cache-Control', 'no-store');
      res.json({ order: toPublicOrder(result.order, result.aheadCount) });
    })
  );

  // Server-Sent Events: pushes a full order snapshot whenever the worker or the
  // kitchen updates this order (delivered through Upstash Redis Pub/Sub).
  app.get('/api/orders/:code/stream', async (req, res) => {
    const code = normalizeOrderCode(String(req.params.code));
    const initial = await service.getPublicOrder(code).catch(() => null);
    if (!initial) {
      res.status(404).json({ error: 'order_not_found', message: `We couldn't find an order with code ${code}.` });
      return;
    }

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let closed = false;
    let unsubscribe: (() => void) | null = null;
    let heartbeat: NodeJS.Timeout | undefined;

    const send = (event: string, data: unknown) => {
      if (closed) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    const cleanup = () => {
      if (closed) return;
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      if (unsubscribe) unsubscribe();
    };

    send('snapshot', toPublicOrder(initial.order, initial.aheadCount));

    heartbeat = setInterval(() => {
      if (!closed) res.write(`: keep-alive ${Date.now()}\n\n`);
    }, 15_000);
    heartbeat.unref?.();

    try {
      unsubscribe = await events.subscribe(code, () => {
        void service
          .getPublicOrder(code)
          .then((fresh) => {
            if (fresh) send('order', toPublicOrder(fresh.order, fresh.aheadCount));
          })
          .catch(() => undefined);
      });
    } catch (error) {
      logger.warn('SSE subscribe failed — client will fall back to polling', { error: (error as Error).message });
      send('unavailable', { reason: 'live updates are temporarily unavailable' });
      cleanup();
      res.end();
      return;
    }

    req.on('close', () => {
      cleanup();
      res.end();
    });
  });

  const requireAdmin = asyncHandler(async (req, res, next) => {
    const user = await resolveUser(req);
    if (user.role !== 'admin') throw new ApiError(403, 'Only an admin can do this.', 'forbidden');
    res.locals.user = user;
    next();
  });

  // --------------------------------------------------------------- admin ---
  app.post(
    '/api/admin/uploads',
    requireAdmin,
    express.raw({ type: 'image/png', limit: MAX_UPLOAD_BYTES }),
    asyncHandler(async (req, res) => {
      if (!uploader) throw new ApiError(503, 'Image storage is not configured.', 'upload_unavailable');
      const body: unknown = req.body;
      if (!Buffer.isBuffer(body) || body.length === 0) {
        throw new ApiError(400, 'Send a PNG file in the request body with Content-Type: image/png.', 'invalid_image');
      }
      if (body.length > MAX_UPLOAD_BYTES) {
        throw new ApiError(413, 'The image is too large (maximum 4 MB).', 'payload_too_large');
      }
      if (!isPngBuffer(body)) {
        throw new ApiError(400, 'The file must be a valid PNG image.', 'invalid_image');
      }
      const saved = await uploader.savePng(body);
      res.status(201).json({ upload: { url: saved.url, bytes: saved.bytes, mimeType: 'image/png' } });
    })
  );

  app.get(
    '/api/admin/summary',
    requireStaff,
    asyncHandler(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ summary: await service.getSummary(), staff: res.locals.user });
    })
  );

  app.get(
    '/api/admin/orders/export.csv',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const rawRange = String(req.query.range ?? 'all');
      const range: ExportRange = rawRange === 'today' || rawRange === '7d' || rawRange === 'all' ? rawRange : 'all';
      const { csv, filename } = await service.exportOrdersCsv(range);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.send(`\uFEFF${csv}`);
    })
  );

  app.get(
    '/api/admin/orders',
    requireStaff,
    asyncHandler(async (req, res) => {
      const status = typeof req.query.status === 'string' ? req.query.status : 'all';
      const limit = Number.parseInt(typeof req.query.limit === 'string' ? req.query.limit : '100', 10);
      const orders = await service.listOrdersForAdmin(status, limit);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ orders: orders.map((order) => toPublicOrder(order, 0)), serverTime: new Date().toISOString() });
    })
  );

  app.patch(
    '/api/admin/orders/:code/status',
    requireStaff,
    asyncHandler(async (req, res) => {
      const body = parseWithSchema(updateStatusSchema, req.body);
      const updated = await service.updateOrderStatus(String(req.params.code), body.status as OrderStatus, body.note);
      res.json({ order: toPublicOrder(updated, 0) });
    })
  );

  app.get(
    '/api/admin/menu',
    requireStaff,
    asyncHandler(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json(await service.getMenu());
    })
  );

  app.post(
    '/api/admin/menu',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const input = parseWithSchema(createMenuItemSchema, req.body);
      const item = await service.createMenuItem(input);
      res.status(201).json({ item });
    })
  );

  app.patch(
    '/api/admin/menu/:id',
    requireStaff,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id);
      if (!UUID_REGEX.test(id)) throw new ApiError(400, 'Invalid menu item id.', 'validation_error');
      const input = parseWithSchema(updateMenuItemSchema, req.body);
      // Kitchen staff may only mark dishes sold out or available again.
      if (res.locals.user.role !== 'admin' && Object.keys(input).some((key) => key !== 'isAvailable')) {
        throw new ApiError(403, 'Only an admin can edit menu details.', 'forbidden');
      }
      const item = await service.updateMenuItem(id, input);
      res.json({ item });
    })
  );

  app.get(
    '/api/admin/queue',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      type QueueResult = CheckResult & { stats: Awaited<ReturnType<OrderQueue['getStats']>> | null };
      const [database, queueResult] = await Promise.all([
        measure(() => repo.ping()),
        (async (): Promise<QueueResult> => {
          const started = Date.now();
          try {
            const stats = await queue.getStats();
            return { ok: true, latencyMs: Date.now() - started, stats };
          } catch (error) {
            return { ok: false, latencyMs: Date.now() - started, error: (error as Error).message, stats: null };
          }
        })(),
      ]);
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        api: {
          version: config.version,
          uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
          now: new Date().toISOString(),
        },
        checks: {
          database,
          redis: { ok: queueResult.ok, latencyMs: queueResult.latencyMs },
        },
        queue: queueResult.stats ?? { waiting: 0, processedTotal: 0, failedTotal: 0, workerOnline: false, worker: null },
      });
    })
  );

  // -------------------------------------------------------------- errors ---
  app.use((req, res) => {
    res.status(404).json({ error: 'not_found', message: `Route ${req.method} ${req.path} not found.` });
  });

  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    if (res.headersSent) return;
    if (error instanceof ApiError) {
      res.status(error.status).json({ error: error.code, message: error.message, details: error.details });
      return;
    }
    if (error instanceof ZodError) {
      res.status(400).json({ error: 'validation_error', message: error.issues[0]?.message ?? 'Invalid request body.', details: error.issues });
      return;
    }
    const type = (error as { type?: string } | null)?.type;
    if (type === 'entity.parse.failed') {
      res.status(400).json({ error: 'invalid_json', message: 'Request body must be valid JSON.' });
      return;
    }
    if (type === 'entity.too.large') {
      res.status(413).json({ error: 'payload_too_large', message: 'Request body is too large (JSON max 64 KB, PNG max 4 MB).' });
      return;
    }
    logger.error('unhandled error', { error: (error as Error)?.message, stack: (error as Error)?.stack });
    res.status(500).json({ error: 'internal_error', message: 'Something went wrong on our side. Please try again.' });
  };
  app.use(errorHandler);

  return app;
}

export type { PublicOrder };
