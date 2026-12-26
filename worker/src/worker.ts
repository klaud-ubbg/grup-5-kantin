import Redis, { type RedisOptions } from 'ioredis';
import type { Pool } from 'pg';
import type { WorkerConfig } from './config';
import type { Logger } from './logger';
import { OrderProcessor, type OrderJob } from './processor';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    timer.unref?.();
  });
}

function createRedis(url: string, logger: Logger, role: string, extra: RedisOptions = {}): Redis {
  const client = new Redis(url, {
    maxRetriesPerRequest: 1,
    connectTimeout: 8000,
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

export interface WorkerInfo {
  consumer: string;
  running: boolean;
  processed: number;
  failed: number;
  lastJobAt: string | null;
}

export interface KantinWorkerOptions {
  config: WorkerConfig;
  pool: Pool;
  logger: Logger;
  processor?: OrderProcessor;
}

/**
 * Queue consumer + scheduler.
 *
 *  - Consumer group reader: XREADGROUP on `kantin:orders:jobs`
 *  - Heartbeat: writes `kantin:worker:heartbeat` (TTL 45s) every 15s
 *  - Outbox sweeper: orders stuck in queue_state='pending' (Redis was down at
 *    checkout, or the API crashed between commit and XADD) are processed directly
 *  - Pending retry: idle unacknowledged stream entries are reclaimed and retried
 *  - Overdue sweeper: orders still 'received' after N minutes are flagged
 */
export class KantinWorker {
  private readonly config: WorkerConfig;
  private readonly pool: Pool;
  private readonly logger: Logger;
  private processor: OrderProcessor;
  private cmd: Redis | null = null;
  private blocking: Redis | null = null;
  private running = false;
  private stopping = false;
  private loopPromise: Promise<void> | null = null;
  private timers: NodeJS.Timeout[] = [];
  private readonly startedAt = Date.now();
  private stats = { processed: 0, failed: 0, lastJobAt: null as string | null };

  constructor(options: KantinWorkerOptions) {
    this.config = options.config;
    this.pool = options.pool;
    this.logger = options.logger;
    this.processor = options.processor as OrderProcessor;
  }

  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;
    this.stopping = false;

    this.cmd = createRedis(this.config.redisUrl, this.logger, 'worker-commands');
    this.blocking = createRedis(this.config.redisUrl, this.logger, 'worker-blocking', { maxRetriesPerRequest: null });
    if (!this.processor) {
      this.processor = new OrderProcessor({
        pool: this.pool,
        redis: this.cmd,
        config: {
          eventsChannel: this.config.eventsChannel,
          processedKey: this.config.processedKey,
          telegramBotToken: this.config.telegramBotToken,
          telegramChatId: this.config.telegramChatId,
        },
        logger: this.logger,
      });
    }

    await this.ensureGroup().catch((error) => {
      this.logger.warn('could not create consumer group yet — will retry', { error: (error as Error).message });
    });

    this.loopPromise = this.consumeLoop();
    await this.sendHeartbeat().catch(() => undefined);

    this.timers.push(
      setInterval(() => void this.sendHeartbeat().catch(() => undefined), this.config.heartbeatIntervalMs),
      setInterval(() => void this.sweep().catch((error) => this.logger.warn('sweeper failed', { error: (error as Error).message })), this.config.sweeperIntervalMs),
      setInterval(() => void this.sweepOverdue().catch((error) => this.logger.warn('overdue sweep failed', { error: (error as Error).message })), this.config.overdueIntervalMs)
    );
    for (const timer of this.timers) timer.unref?.();

    this.logger.info('worker started', {
      consumer: this.config.consumerName,
      queueKey: this.config.queueKey,
      group: this.config.consumerGroup,
      telegram: Boolean(this.config.telegramBotToken && this.config.telegramChatId),
    });
  }

  async stop(): Promise<void> {
    if (!this.running) return;
    this.running = false;
    this.stopping = true;
    for (const timer of this.timers) clearInterval(timer);
    this.timers = [];

    this.blocking?.disconnect();
    await Promise.race([this.loopPromise?.catch(() => undefined), sleep(1500)]);

    if (this.cmd) {
      await this.cmd.del(this.config.heartbeatKey).catch(() => undefined);
      try {
        await this.cmd.quit();
      } catch {
        this.cmd.disconnect();
      }
    }
    this.logger.info('worker stopped', { consumer: this.config.consumerName });
  }

  /** Used by the /health endpoint. */
  async pingRedis(): Promise<void> {
    if (!this.cmd) throw new Error('worker not started');
    await this.cmd.ping();
  }

  info(): WorkerInfo {
    return {
      consumer: this.config.consumerName,
      running: this.running,
      processed: this.stats.processed,
      failed: this.stats.failed,
      lastJobAt: this.stats.lastJobAt,
    };
  }

  private async ensureGroup(): Promise<void> {
    if (!this.cmd) return;
    try {
      await this.cmd.xgroup('CREATE', this.config.queueKey, this.config.consumerGroup, '0', 'MKSTREAM');
    } catch (error) {
      if (!String((error as Error).message).includes('BUSYGROUP')) throw error;
    }
  }

  private async sendHeartbeat(): Promise<void> {
    if (!this.cmd) return;
    const payload = {
      worker: this.config.consumerName,
      at: new Date().toISOString(),
      processed: this.stats.processed,
      failed: this.stats.failed,
      lastJobAt: this.stats.lastJobAt,
      uptimeSeconds: Math.round((Date.now() - this.startedAt) / 1000),
    };
    await this.cmd.set(this.config.heartbeatKey, JSON.stringify(payload), 'EX', 45);
  }

  private parseFields(fields: string[]): Record<string, string> {
    const result: Record<string, string> = {};
    for (let i = 0; i + 1 < fields.length; i += 2) result[fields[i]] = fields[i + 1];
    return result;
  }

  private async handleEntry(id: string, fields: string[]): Promise<void> {
    if (!this.cmd) return;
    const data = this.parseFields(fields);
    const job: OrderJob = { orderId: data.orderId, orderCode: data.orderCode, enqueuedAt: data.enqueuedAt };
    if (!job.orderId || !job.orderCode) {
      this.logger.warn('dropping malformed queue entry', { id });
      await this.cmd.xack(this.config.queueKey, this.config.consumerGroup, id).catch(() => undefined);
      return;
    }
    try {
      const result = await this.processor.process(job);
      await this.cmd.xack(this.config.queueKey, this.config.consumerGroup, id);
      if (result.status === 'processed') {
        this.stats.processed += 1;
        this.stats.lastJobAt = new Date().toISOString();
        this.logger.info('order processed', {
          orderCode: result.orderCode,
          etaMinutes: result.etaMinutes,
          ordersAhead: result.ordersAhead,
          notified: result.notified,
        });
      } else {
        this.logger.info('queue entry skipped', { orderCode: job.orderCode, status: result.status });
      }
    } catch (error) {
      this.stats.failed += 1;
      this.logger.error('job failed — leaving it pending for retry', {
        orderCode: job.orderCode,
        error: (error as Error).message,
      });
    }
  }

  private async consumeLoop(): Promise<void> {
    const blocking = this.blocking;
    if (!blocking) return;
    while (this.running) {
      try {
        const response = (await blocking.xreadgroup(
          'GROUP',
          this.config.consumerGroup,
          this.config.consumerName,
          'COUNT',
          10,
          'BLOCK',
          this.config.pollBlockMs,
          'STREAMS',
          this.config.queueKey,
          '>'
        )) as unknown as Array<[string, Array<[string, string[]]>]> | null;
        if (!response) continue;
        for (const [, entries] of response) {
          for (const [id, fields] of entries) {
            await this.handleEntry(id, fields);
          }
        }
      } catch (error) {
        if (!this.running || this.stopping) break;
        const message = (error as Error).message ?? '';
        if (message.includes('NOGROUP')) {
          await this.ensureGroup().catch(() => undefined);
          continue;
        }
        this.logger.warn('consumer loop error — retrying', { error: message });
        await sleep(1000);
      }
    }
  }

  /** Outbox + pending retry sweep. Runs every `sweeperIntervalMs`. */
  private async sweep(): Promise<void> {
    if (!this.running) return;

    // 1) Orders that never made it into the stream (Redis unavailable at checkout).
    const pending = await this.pool.query(
      `select id, order_code
         from orders
        where queue_state = 'pending'
          and created_at < now() - ($1::int * interval '1 second')
        order by created_at asc
        limit 20`,
      [this.config.outboxDelaySeconds]
    );
    for (const row of pending.rows) {
      try {
        const result = await this.processor.process({ orderId: row.id, orderCode: row.order_code });
        if (result.status === 'processed') {
          this.stats.processed += 1;
          this.stats.lastJobAt = new Date().toISOString();
          this.logger.info('order processed via outbox sweeper', {
            orderCode: result.orderCode,
            etaMinutes: result.etaMinutes,
          });
        }
      } catch (error) {
        this.stats.failed += 1;
        this.logger.error('outbox order failed — will retry next sweep', {
          orderCode: row.order_code,
          error: (error as Error).message,
        });
      }
    }

    // 2) Unacknowledged stream entries idle for too long → claim & retry.
    if (this.cmd) {
      try {
        const claimed = (await (this.cmd as unknown as {
          xautoclaim: (...args: unknown[]) => Promise<[string, Array<[string, string[]]>]>;
        }).xautoclaim(
          this.config.queueKey,
          this.config.consumerGroup,
          this.config.consumerName,
          this.config.pendingIdleMs,
          '0-0',
          'COUNT',
          10
        )) as [string, Array<[string, string[]]>];
        const entries = Array.isArray(claimed?.[1]) ? claimed[1] : [];
        for (const [id, fields] of entries) {
          await this.handleEntry(id, fields);
        }
      } catch (error) {
        const message = (error as Error).message ?? '';
        if (!message.includes('NOGROUP') && !message.includes('unknown command')) {
          this.logger.debug('pending retry sweep skipped', { error: message });
        }
      }
    }
  }

  /** Flags orders that have been waiting in 'received' for too long. */
  private async sweepOverdue(): Promise<void> {
    if (!this.running) return;
    const flagged = await this.pool.query(
      `update orders
          set is_flagged = true, updated_at = now()
        where status = 'received'
          and is_flagged = false
          and created_at < now() - ($1::int * interval '1 minute')
        returning id, order_code`,
      [this.config.overdueMinutes]
    );
    for (const row of flagged.rows) {
      await this.pool
        .query(
          `insert into order_events (order_id, from_status, to_status, actor, note, created_at)
           values ($1, 'received', 'received', 'worker', $2, now())`,
          [row.id, `No kitchen action after ${this.config.overdueMinutes} minutes — flagged for follow-up`]
        )
        .catch(() => undefined);
      try {
        await this.cmd?.publish(
          this.config.eventsChannel,
          JSON.stringify({ type: 'order.flagged', orderCode: row.order_code, status: 'received', at: new Date().toISOString() })
        );
      } catch {
        /* best effort */
      }
      this.logger.warn('order flagged as overdue', { orderCode: row.order_code });
    }
  }
}
