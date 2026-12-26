import Redis, { type RedisOptions } from 'ioredis';
import type { Logger } from '../lib/logger';
import type { OrderEventMessage, OrderJob, QueueStats, WorkerHeartbeat } from '../types';
import type { EventBus, OrderQueue, RedisKeys } from './types';

export function createRedisClient(url: string, logger: Logger, role: string, extra: RedisOptions = {}): Redis {
  const client = new Redis(url, {
    maxRetriesPerRequest: 1,
    connectTimeout: 5000,
    keepAlive: 10_000,
    retryStrategy: (times) => Math.min(500 * 2 ** Math.min(times, 4), 10_000),
    ...extra,
  });
  let lastErrorAt = 0;
  client.on('error', (error) => {
    const now = Date.now();
    if (now - lastErrorAt > 5000) {
      lastErrorAt = now;
      logger.warn('redis connection issue', { role, error: error.message });
    }
  });
  client.on('ready', () => logger.info('redis connected', { role }));
  return client;
}

function parseHeartbeat(raw: string | null): WorkerHeartbeat | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<WorkerHeartbeat>;
    if (!parsed || typeof parsed.at !== 'string' || typeof parsed.worker !== 'string') return null;
    return {
      worker: parsed.worker,
      at: parsed.at,
      processed: Number(parsed.processed ?? 0),
      failed: Number(parsed.failed ?? 0),
      lastJobAt: typeof parsed.lastJobAt === 'string' ? parsed.lastJobAt : null,
      uptimeSeconds: Number(parsed.uptimeSeconds ?? 0),
    };
  } catch {
    return null;
  }
}

/**
 * Redis Streams producer.
 * Orders are appended with XADD to `kantin:orders:jobs`; the worker reads them
 * through a consumer group (at-least-once delivery).
 */
export class RedisOrderQueue implements OrderQueue {
  constructor(
    private readonly redis: Redis,
    private readonly keys: RedisKeys
  ) {}

  async enqueue(job: OrderJob): Promise<string> {
    const id = await this.redis.xadd(
      this.keys.queueKey,
      '*',
      'type',
      'order.created',
      'orderId',
      job.orderId,
      'orderCode',
      job.orderCode,
      'enqueuedAt',
      job.enqueuedAt
    );
    return String(id);
  }

  async getStats(): Promise<QueueStats> {
    const [waiting, heartbeatRaw, processedRaw, failedRaw] = await Promise.all([
      this.redis.xlen(this.keys.queueKey),
      this.redis.get(this.keys.heartbeatKey),
      this.redis.get(this.keys.processedKey),
      this.redis.get(this.keys.failedKey),
    ]);
    const worker = parseHeartbeat(heartbeatRaw);
    const fresh = worker ? Date.now() - Date.parse(worker.at) < 60_000 : false;
    return {
      waiting: Number(waiting ?? 0),
      processedTotal: Number(processedRaw ?? 0),
      failedTotal: Number(failedRaw ?? 0),
      workerOnline: Boolean(worker && fresh),
      worker,
    };
  }

  async ping(): Promise<void> {
    await this.redis.ping();
  }
}

/**
 * Redis Pub/Sub bridge for SSE.
 * One shared subscriber connection fans messages out to per-order listeners.
 */
export class RedisEventBus implements EventBus {
  private readonly subscriber: Redis;
  private readonly listeners = new Map<string, Set<(message: OrderEventMessage) => void>>();
  private subscribing: Promise<void> | null = null;

  constructor(
    private readonly publisher: Redis,
    url: string,
    private readonly channel: string,
    private readonly logger: Logger
  ) {
    this.subscriber = createRedisClient(url, logger, 'subscriber', { maxRetriesPerRequest: null });
    this.subscriber.on('message', (channel: string, raw: string) => {
      if (channel !== this.channel) return;
      try {
        const message = JSON.parse(raw) as OrderEventMessage;
        const listeners = this.listeners.get(message.orderCode);
        if (!listeners) return;
        for (const listener of [...listeners]) {
          try {
            listener(message);
          } catch (error) {
            this.logger.warn('event listener failed', { error: (error as Error).message });
          }
        }
      } catch {
        /* ignore malformed pub/sub payloads */
      }
    });
  }

  private async ensureSubscribed(): Promise<void> {
    if (!this.subscribing) {
      this.subscribing = this.subscriber
        .subscribe(this.channel)
        .then(() => undefined)
        .catch((error) => {
          this.subscribing = null;
          throw error;
        });
    }
    return this.subscribing;
  }

  async publish(message: OrderEventMessage): Promise<void> {
    await this.publisher.publish(this.channel, JSON.stringify(message));
  }

  async subscribe(orderCode: string, onEvent: (message: OrderEventMessage) => void): Promise<() => void> {
    await this.ensureSubscribed();
    let listeners = this.listeners.get(orderCode);
    if (!listeners) {
      listeners = new Set();
      this.listeners.set(orderCode, listeners);
    }
    listeners.add(onEvent);
    return () => {
      const current = this.listeners.get(orderCode);
      if (!current) return;
      current.delete(onEvent);
      if (current.size === 0) this.listeners.delete(orderCode);
    };
  }

  async close(): Promise<void> {
    this.subscriber.removeAllListeners('message');
    this.subscriber.disconnect();
  }
}
