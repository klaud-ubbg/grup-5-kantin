import type Redis from 'ioredis';
import type { Pool } from 'pg';
import type { Logger } from '../lib/logger';

export interface ProcessorConfig {
  eventsChannel: string;
  processedKey: string;
  telegramBotToken: string;
  telegramChatId: string;
}

export interface OrderJob {
  orderId: string;
  orderCode: string;
  enqueuedAt?: string;
}

export type NotificationOutcome = 'telegram' | 'log' | 'failed';

export interface ProcessResult {
  status: 'processed' | 'already_processed' | 'not_found';
  orderId: string;
  orderCode: string;
  etaMinutes?: number;
  estimatedReadyAt?: string;
  orderPrepMinutes?: number;
  ordersAhead?: number;
  notified?: NotificationOutcome;
}

export interface TelegramOrderInput {
  orderCode: string;
  customerName: string;
  orderType: string;
  note: string;
  total: number;
  etaMinutes: number;
  items: Array<{ name: string; quantity: number }>;
}

/** ETA rule: longest prep time in the order + 2 minutes per order still ahead, clamped to 5–45 min. */
export function computeEtaMinutes(orderPrepMinutes: number, ordersAhead: number): number {
  const eta = Math.round(orderPrepMinutes + Math.max(0, ordersAhead) * 2);
  return Math.min(45, Math.max(5, eta));
}

export function escapeHtml(input: string): string {
  return String(input).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${rounded < 0 ? '-' : ''}Rp ${digits}`;
}

/** Formats the Telegram message the kitchen group receives for every new order. */
export function buildTelegramMessage(order: TelegramOrderInput, maxLength = 3900): string {
  const lines: string[] = [];
  lines.push(`<b>New order ${escapeHtml(order.orderCode)}</b>`);
  lines.push(`${escapeHtml(order.customerName)} · ${order.orderType === 'dine_in' ? 'Dine-in' : 'Pickup'}`);
  lines.push('');
  for (const item of order.items) {
    lines.push(`• ${item.quantity}× ${escapeHtml(item.name)}`);
  }
  lines.push('');
  lines.push(`Total: <b>${formatRupiah(order.total)}</b>`);
  lines.push(`Estimated ready in <b>${order.etaMinutes} min</b>`);
  const note = order.note.trim();
  if (note) lines.push(`Note: ${escapeHtml(note)}`);
  const text = lines.join('\n');
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

export interface OrderProcessorDeps {
  pool: Pool;
  redis: Redis;
  config: ProcessorConfig;
  logger: Logger;
  fetchImpl?: typeof fetch;
  now?: () => Date;
}

interface OrderRow {
  id: string;
  order_code: string;
  customer_name: string;
  order_type: string;
  note: string | null;
  status: string;
  total: number;
  queue_state: string;
  eta_minutes: number | null;
  created_at: string | Date;
}

interface ItemRow {
  name: string;
  quantity: number;
  prep_minutes: number;
}

/**
 * Core worker use-case, shared by the queue consumer, the outbox sweeper and
 * the pending-message retry sweep. Safe to call twice for the same order.
 */
export class OrderProcessor {
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => Date;

  constructor(private readonly deps: OrderProcessorDeps) {
    this.fetchImpl = deps.fetchImpl ?? fetch;
    this.now = deps.now ?? (() => new Date());
  }

  async process(job: OrderJob): Promise<ProcessResult> {
    const { pool, redis, config, logger } = this.deps;
    if (!job?.orderId) throw new Error('Job is missing orderId');

    const now = this.now();
    const nowIso = now.toISOString();
    const client = await pool.connect();
    let orderRow: OrderRow;
    let items: ItemRow[];
    let processed: ProcessResult;

    try {
      await client.query('begin');
      const orderResult = await client.query('select * from orders where id = $1 for update', [job.orderId]);
      const foundRow = orderResult.rows[0] as OrderRow | undefined;
      if (!foundRow) {
        await client.query('rollback');
        return { status: 'not_found', orderId: job.orderId, orderCode: job.orderCode };
      }
      orderRow = foundRow;
      if (orderRow.queue_state === 'processed') {
        await client.query('rollback');
        return {
          status: 'already_processed',
          orderId: orderRow.id,
          orderCode: orderRow.order_code,
          etaMinutes: orderRow.eta_minutes ?? undefined,
        };
      }

      const itemsResult = await client.query(
        `select oi.name,
                oi.quantity,
                coalesce(m.prep_minutes, 5)::int as prep_minutes
           from order_items oi
           left join menu_items m on m.id = oi.menu_item_id
          where oi.order_id = $1
          order by oi.name asc`,
        [job.orderId]
      );
      items = itemsResult.rows as ItemRow[];
      const orderPrepMinutes = Math.max(5, ...items.map((item) => Number(item.prep_minutes) || 5));

      const aheadResult = await client.query(
        `select count(*)::int as ahead
           from orders
          where status in ('received', 'preparing')
            and created_at <= $1
            and id <> $2`,
        [orderRow.created_at ?? job.enqueuedAt ?? nowIso, orderRow.id]
      );
      const ordersAhead = Number(aheadResult.rows[0]?.ahead ?? 0);
      const etaMinutes = computeEtaMinutes(orderPrepMinutes, ordersAhead);
      const estimatedReadyAt = new Date(now.getTime() + etaMinutes * 60_000).toISOString();

      await client.query(
        `update orders
            set queue_state = 'processed',
                eta_minutes = $2,
                estimated_ready_at = $3::timestamptz,
                worker_processed_at = $4::timestamptz,
                updated_at = $4::timestamptz
          where id = $1`,
        [orderRow.id, etaMinutes, estimatedReadyAt, nowIso]
      );
      await client.query(
        `insert into order_events (order_id, from_status, to_status, actor, note, created_at)
         values ($1, $2, $2, 'worker', $3, $4::timestamptz)`,
        [orderRow.id, orderRow.status, `Kitchen accepted your order · estimated ready in ${etaMinutes} min`, nowIso]
      );
      await client.query('commit');

      processed = {
        status: 'processed',
        orderId: orderRow.id,
        orderCode: orderRow.order_code,
        etaMinutes,
        estimatedReadyAt,
        orderPrepMinutes,
        ordersAhead,
      };
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }

    // 1) Notify the kitchen (Telegram if configured, otherwise structured log + audit row).
    processed.notified = await this.notify(orderRow, items, processed.etaMinutes ?? 10);

    // 2) Counters + live tracking event for SSE clients. If Redis hiccups here the
    //    order is already processed in Postgres — the message stays pending and is
    //    retried idempotently (status 'already_processed').
    try {
      const message = JSON.stringify({
        type: 'order.eta',
        orderCode: processed.orderCode,
        etaMinutes: processed.etaMinutes,
        estimatedReadyAt: processed.estimatedReadyAt,
        at: nowIso,
      });
      await redis.multi().incr(config.processedKey).publish(config.eventsChannel, message).exec();
    } catch (error) {
      logger.warn('could not publish worker result to redis', {
        orderCode: processed.orderCode,
        error: (error as Error).message,
      });
    }

    return processed;
  }

  private async notify(orderRow: OrderRow, items: ItemRow[], etaMinutes: number): Promise<NotificationOutcome> {
    const { pool, config, logger } = this.deps;
    const text = buildTelegramMessage({
      orderCode: orderRow.order_code,
      customerName: orderRow.customer_name,
      orderType: orderRow.order_type,
      note: orderRow.note ?? '',
      total: Number(orderRow.total),
      etaMinutes,
      items: items.map((item) => ({ name: item.name, quantity: Number(item.quantity) })),
    });

    let channel = 'log';
    let status = 'skipped';
    let detail = text.slice(0, 500);
    let outcome: NotificationOutcome = 'log';

    if (config.telegramBotToken && config.telegramChatId) {
      channel = 'telegram';
      try {
        const response = await this.fetchImpl(`https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: config.telegramChatId,
            text,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
          signal: AbortSignal.timeout(8000),
        });
        if (response.ok) {
          status = 'sent';
          detail = `telegram alert delivered for ${orderRow.order_code}`;
          outcome = 'telegram';
        } else {
          status = 'failed';
          detail = `telegram HTTP ${response.status}: ${(await response.text().catch(() => '')).slice(0, 240)}`;
          outcome = 'failed';
          logger.warn('telegram notification failed', { orderCode: orderRow.order_code, detail });
        }
      } catch (error) {
        status = 'failed';
        detail = `telegram error: ${(error as Error).message}`;
        outcome = 'failed';
        logger.warn('telegram notification error', { orderCode: orderRow.order_code, error: (error as Error).message });
      }
    } else {
      logger.info('new order (log notification)', {
        orderCode: orderRow.order_code,
        customer: orderRow.customer_name,
        total: orderRow.total,
        etaMinutes,
      });
    }

    try {
      await pool.query('insert into notifications (order_id, channel, status, detail) values ($1, $2, $3, $4)', [
        orderRow.id,
        channel,
        status,
        detail,
      ]);
    } catch (error) {
      logger.warn('could not record notification audit row', { error: (error as Error).message });
    }
    return outcome;
  }
}
