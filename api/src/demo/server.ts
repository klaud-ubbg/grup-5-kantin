import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../app';
import { createAuthService } from '../auth/authService';
import { loadConfig, type ApiConfig, type LogLevel } from '../config';
import { createSeedData } from '../data/seed';
import { createLogger, type Logger } from '../lib/logger';
import { MemoryOrderQueue, MemoryEventBus } from '../queue/memory';
import { MemoryRepository } from '../repositories/memory';
import { createUploader, type Uploader } from '../storage/uploads';
import { MemoryWorker } from './memoryWorker';

export interface DemoOptions {
  port?: number;
  seedOrders?: boolean;
  logLevel?: LogLevel;
  host?: string;
}

export interface DemoInstance {
  config: ApiConfig;
  logger: Logger;
  repo: MemoryRepository;
  queue: MemoryOrderQueue;
  events: MemoryEventBus;
  uploader: Uploader;
  worker: MemoryWorker;
  server: Server;
  url: string;
  close: () => Promise<void>;
}

/** Seeds a few realistic (dummy) orders so the Kitchen Console is never empty in demo mode. */
export async function seedDemoOrders(repo: MemoryRepository, nowMs: number = Date.now()): Promise<void> {
  const seed = createSeedData();
  const menu = new Map(seed.items.map((item) => [item.id, item]));
  const ago = (minutes: number) => new Date(nowMs - minutes * 60_000).toISOString();

  const make = async (opts: {
    code: string;
    name: string;
    type: 'pickup' | 'dine_in';
    note: string;
    createdMinutesAgo: number;
    lines: Array<[string, number]>;
    etaMinutes: number;
    preparingMinutesAgo?: number;
    readyMinutesAgo?: number;
    completedMinutesAgo?: number;
  }) => {
    const menuId = (suffix: string) => `a0000000-0000-4000-8000-0000000000${suffix}`;
    const lines = opts.lines.map(([suffix, quantity]) => {
      const item = menu.get(menuId(suffix));
      if (!item) throw new Error(`Unknown seed menu item ${suffix}`);
      return {
        id: randomUUID(),
        menuItemId: item.id,
        name: item.name,
        imageUrl: item.imageUrl,
        unitPrice: item.price,
        quantity,
        lineTotal: item.price * quantity,
        note: '',
      };
    });
    const total = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const createdAt = ago(opts.createdMinutesAgo);
    const orderId = randomUUID();
    const order = await repo.createOrder({
      id: orderId,
      orderCode: opts.code,
      customerName: opts.name,
      customerEmail: null,
      orderType: opts.type,
      note: opts.note,
      subtotal: total,
      total,
      now: createdAt,
      items: lines,
    });
    const workerAt = new Date(Date.parse(createdAt) + 15_000).toISOString();
    await repo.markOrderQueued(order.id, workerAt);
    await repo.applyWorkerResult({
      orderId: order.id,
      etaMinutes: opts.etaMinutes,
      estimatedReadyAt: new Date(Date.parse(createdAt) + opts.etaMinutes * 60_000).toISOString(),
      note: `Kitchen accepted your order · estimated ready in ${opts.etaMinutes} min`,
      now: workerAt,
    });
    if (opts.preparingMinutesAgo !== undefined) {
      await repo.updateOrderStatus({
        code: opts.code,
        from: 'received',
        to: 'preparing',
        actor: 'kitchen',
        note: 'The kitchen started preparing your order',
        now: ago(opts.preparingMinutesAgo),
      });
    }
    if (opts.readyMinutesAgo !== undefined) {
      await repo.updateOrderStatus({
        code: opts.code,
        from: 'preparing',
        to: 'ready',
        actor: 'kitchen',
        note: 'Your order is ready — please pick it up at the counter',
        now: ago(opts.readyMinutesAgo),
      });
    }
    if (opts.completedMinutesAgo !== undefined) {
      await repo.updateOrderStatus({
        code: opts.code,
        from: 'ready',
        to: 'completed',
        actor: 'kitchen',
        note: 'Order picked up — enjoy your meal!',
        now: ago(opts.completedMinutesAgo),
      });
    }
  };

  await make({
    code: 'K5-7Q2M',
    name: 'Alya Putri',
    type: 'pickup',
    note: 'Less spicy, please',
    createdMinutesAgo: 1.6,
    lines: [['01', 1], ['14', 1]],
    etaMinutes: 12,
  });
  await make({
    code: 'K5-9XK4',
    name: 'Rizky Maulana',
    type: 'pickup',
    note: '',
    createdMinutesAgo: 6.5,
    lines: [['02', 1], ['03', 1], ['12', 1]],
    etaMinutes: 18,
    preparingMinutesAgo: 3.2,
  });
  await make({
    code: 'K5-3HTR',
    name: 'Salsabila Rahmi',
    type: 'dine_in',
    note: 'Dine-in at table 4',
    createdMinutesAgo: 13,
    lines: [['04', 2], ['13', 2]],
    etaMinutes: 15,
    preparingMinutesAgo: 10.5,
    readyMinutesAgo: 2.2,
  });
  await make({
    code: 'K5-8WFD',
    name: 'Demo Student',
    type: 'pickup',
    note: '',
    createdMinutesAgo: 46,
    lines: [['03', 1], ['07', 1]],
    etaMinutes: 12,
    preparingMinutesAgo: 43,
    readyMinutesAgo: 35,
    completedMinutesAgo: 31,
  });
}

/**
 * Starts the complete stack in one process (API + in-memory worker + seeded menu).
 * No Supabase, Upstash or Render account required — ideal for local demos and tests.
 */
export async function startDemo(options: DemoOptions = {}): Promise<DemoInstance> {
  const port = options.port ?? Number(process.env.PORT ?? 8080);
  const config = loadConfig({
    ...process.env,
    NODE_ENV: 'development',
    DEMO_MODE: '1',
    AUTH_MODE: 'dev',
    PORT: String(port),
    CORS_ORIGINS: '*',
    ALLOW_VERCEL_PREVIEWS: 'false',
    LOG_LEVEL: options.logLevel ?? 'info',
    DATABASE_URL: '',
    REDIS_URL: '',
  });
  const logger = createLogger(config.logLevel, { service: 'kantin-demo' });
  const repo = new MemoryRepository(createSeedData());
  const queue = new MemoryOrderQueue();
  const events = new MemoryEventBus();
  const auth = createAuthService(config, logger);

  let seededCount = 0;
  if (options.seedOrders !== false) {
    await seedDemoOrders(repo);
    seededCount = 4;
    queue.processedTotal = seededCount;
  }

  const worker = new MemoryWorker(repo, queue, events, logger, 300, seededCount > 0 ? { processed: seededCount, lastJobAt: new Date().toISOString() } : undefined);
  const uploader = createUploader(config, logger);
  const app = createApp({ config, repo, queue, events, auth, uploader, logger });

  const server: Server = await new Promise((resolve, reject) => {
    const instance = app.listen(port, options.host ?? '0.0.0.0', () => resolve(instance));
    instance.on('error', reject);
  });
  worker.start();
  const address = server.address() as AddressInfo | null;
  const url = `http://localhost:${address?.port ?? port}`;
  logger.info('Kantin Online demo API is ready', {
    url,
    auth: 'dev (register/login via /api/auth/register and /api/auth/login)',
    uploads: uploader.publicDir ?? 'supabase-storage',
    seededOrders: seededCount,
  });

  return {
    config,
    logger,
    repo,
    queue,
    events,
    uploader,
    worker,
    server,
    url,
    close: async () => {
      worker.stop();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
