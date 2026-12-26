import type Redis from 'ioredis';
import type { Pool } from 'pg';
import type { ApiConfig } from '../config';
import type { Logger } from '../lib/logger';
import { OrderProcessor } from './processor';

const num = (value: string | undefined, fallback: number) => Number.parseInt(value ?? '', 10) || fallback;

/**
 * Pengganti kitchen worker untuk Vercel. Fungsi serverless tidak bisa menjalankan
 * loop terus-menerus, jadi order diproses langsung saat dibuat, dan "sweeper"
 * dijalankan saat ada request masuk (maksimal sekali tiap 10 detik per instance).
 */
export function createServerlessWorker(deps: { config: ApiConfig; pool: Pool; redis: Redis; logger: Logger }) {
  const { config, pool, redis, logger } = deps;
  const processor = new OrderProcessor({
    pool,
    redis,
    logger,
    config: {
      eventsChannel: config.eventsChannel,
      processedKey: config.processedKey,
      telegramBotToken: (process.env.TELEGRAM_BOT_TOKEN ?? '').trim(),
      telegramChatId: (process.env.TELEGRAM_CHAT_ID ?? '').trim(),
    },
  });
  const overdueMinutes = num(process.env.OVERDUE_MINUTES, 10);
  const startedAt = Date.now();
  let processed = 0;
  let failed = 0;
  let lastJobAt: string | null = null;
  let lastTick = 0;

  async function processOrder(orderId: string): Promise<void> {
    try {
      const result = await processor.process({ orderId, orderCode: '' });
      if (result.status === 'processed') {
        processed += 1;
        lastJobAt = new Date().toISOString();
      }
    } catch (error) {
      failed += 1;
      logger.error('order processing failed, will retry on next sweep', { orderId, error: (error as Error).message });
    }
  }

  async function flagOverdue(): Promise<void> {
    const flagged = await pool.query(
      `update orders set is_flagged = true, updated_at = now()
        where status = 'received' and is_flagged = false
          and created_at < now() - ($1::int * interval '1 minute')
        returning id, order_code`,
      [overdueMinutes]
    );
    for (const row of flagged.rows) {
      await pool.query(
        `insert into order_events (order_id, from_status, to_status, actor, note, created_at)
         values ($1, 'received', 'received', 'worker', $2, now())`,
        [row.id, `No kitchen action after ${overdueMinutes} minutes — flagged for follow-up`]
      );
      await redis.publish(
        config.eventsChannel,
        JSON.stringify({ type: 'order.flagged', orderCode: row.order_code, status: 'received', at: new Date().toISOString() })
      );
    }
  }

  async function tick(): Promise<void> {
    if (Date.now() - lastTick < 10_000) return;
    lastTick = Date.now();
    try {
      const pending = await pool.query(
        `select id from orders
          where queue_state in ('pending', 'queued') and created_at < now() - interval '8 seconds'
          order by created_at asc limit 5`
      );
      for (const row of pending.rows) await processOrder(row.id);
      await flagOverdue();
      await redis.set(
        config.workerHeartbeatKey,
        JSON.stringify({
          worker: 'vercel-serverless',
          at: new Date().toISOString(),
          processed,
          failed,
          lastJobAt,
          uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
        }),
        'EX',
        45
      );
    } catch (error) {
      logger.warn('sweep failed', { error: (error as Error).message });
    }
  }

  return { processOrder, tick };
}
