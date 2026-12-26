import { Pool, type PoolClient } from 'pg';
import { DuplicateOrderCodeError } from '../lib/errors';
import type { Logger } from '../lib/logger';
import type { Category, MenuItem, Order, OrderEvent, OrderItem, OrderStatus, OrderWithDetails } from '../types';
import type {
  ApplyWorkerResultArgs,
  CreateOrderRecord,
  ListOrdersOptions,
  MenuItemPatch,
  NewMenuItemRecord,
  Repository,
  UpdateOrderStatusArgs,
} from './types';

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value)).toISOString();
}

function toIsoOrNull(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return toIso(value);
}

/** `sslmode` in the URL can conflict with the explicit `ssl` option we pass to pg. */
function stripSslModeParam(connectionString: string): string {
  return connectionString
    .replace(/([?&])sslmode=[^&]*&?/i, (_match, prefix: string) => (prefix === '?' ? '?' : '&'))
    .replace(/\?&/, '?')
    .replace(/[?&]$/, '');
}

type Row = Record<string, any>;

function mapCategory(row: Row): Category {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    sortOrder: row.sort_order,
  };
}

function mapMenuItem(row: Row): MenuItem {
  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description,
    price: row.price,
    imageUrl: row.image_url ?? '',
    badge: row.badge ?? null,
    prepMinutes: row.prep_minutes,
    isAvailable: row.is_available,
    isFeatured: row.is_featured,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapOrder(row: Row): Order {
  return {
    id: row.id,
    orderCode: row.order_code,
    customerName: row.customer_name,
    customerEmail: row.customer_email ?? null,
    orderType: row.order_type,
    note: row.note ?? '',
    status: row.status,
    subtotal: row.subtotal,
    total: row.total,
    etaMinutes: row.eta_minutes ?? null,
    estimatedReadyAt: toIsoOrNull(row.estimated_ready_at),
    queueState: row.queue_state,
    workerProcessedAt: toIsoOrNull(row.worker_processed_at),
    isFlagged: Boolean(row.is_flagged),
    preparingAt: toIsoOrNull(row.preparing_at),
    readyAt: toIsoOrNull(row.ready_at),
    completedAt: toIsoOrNull(row.completed_at),
    cancelledAt: toIsoOrNull(row.cancelled_at),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapOrderItem(row: Row): OrderItem {
  return {
    id: row.id,
    orderId: row.order_id,
    menuItemId: row.menu_item_id ?? null,
    name: row.name,
    imageUrl: row.image_url ?? '',
    unitPrice: row.unit_price,
    quantity: row.quantity,
    lineTotal: row.line_total,
    note: row.note ?? '',
  };
}

function mapOrderEvent(row: Row): OrderEvent {
  return {
    id: String(row.id),
    orderId: row.order_id,
    fromStatus: row.from_status ?? null,
    toStatus: row.to_status,
    actor: row.actor,
    note: row.note ?? '',
    createdAt: toIso(row.created_at),
  };
}

type Queryable = Pick<Pool, 'query'> | Pick<PoolClient, 'query'>;

export interface PostgresRepositoryOptions {
  connectionString: string;
  ssl?: boolean;
  max?: number;
  logger?: Logger;
}

/** Supabase Postgres adapter (uses the `pg` driver with a small connection pool). */
export class PostgresRepository implements Repository {
  private readonly pool: Pool;

  constructor(options: PostgresRepositoryOptions) {
    const url = stripSslModeParam(options.connectionString);
    const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(url) || /^postgres(ql)?:\/\/[^@]*@?localhost/.test(url);
    this.pool = new Pool({
      connectionString: url,
      max: options.max ?? 5,
      ssl: options.ssl !== false && !isLocal ? { rejectUnauthorized: false } : undefined,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
      application_name: 'kantin-api',
    });
    this.pool.on('error', (error) => {
      options.logger?.error('postgres pool error', { error: error.message });
    });
  }

  async ping(): Promise<void> {
    await this.pool.query('select 1');
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  // ---------------------------------------------------------------- menu ---
  async listCategories(): Promise<Category[]> {
    const result = await this.pool.query('select * from categories order by sort_order asc, name asc');
    return result.rows.map(mapCategory);
  }

  async listMenuItems(): Promise<MenuItem[]> {
    const result = await this.pool.query(
      `select m.*
         from menu_items m
         join categories c on c.id = m.category_id
        order by c.sort_order asc, m.is_featured desc, m.name asc`
    );
    return result.rows.map(mapMenuItem);
  }

  async getMenuItemsByIds(ids: string[]): Promise<MenuItem[]> {
    if (ids.length === 0) return [];
    const result = await this.pool.query('select * from menu_items where id = any($1::uuid[])', [ids]);
    return result.rows.map(mapMenuItem);
  }

  async getMenuItem(id: string): Promise<MenuItem | null> {
    const result = await this.pool.query('select * from menu_items where id = $1', [id]);
    return result.rows[0] ? mapMenuItem(result.rows[0]) : null;
  }

  async createMenuItem(input: NewMenuItemRecord): Promise<MenuItem> {
    const result = await this.pool.query(
      `insert into menu_items
         (id, category_id, name, description, price, image_url, badge, prep_minutes,
          is_available, is_featured, created_at, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       returning *`,
      [
        input.id,
        input.categoryId,
        input.name,
        input.description,
        input.price,
        input.imageUrl,
        input.badge,
        input.prepMinutes,
        input.isAvailable,
        input.isFeatured,
        input.createdAt,
        input.updatedAt,
      ]
    );
    return mapMenuItem(result.rows[0]);
  }

  async updateMenuItem(id: string, patch: MenuItemPatch): Promise<MenuItem | null> {
    const columns: Array<[keyof MenuItemPatch, string]> = [
      ['categoryId', 'category_id'],
      ['name', 'name'],
      ['description', 'description'],
      ['price', 'price'],
      ['imageUrl', 'image_url'],
      ['badge', 'badge'],
      ['prepMinutes', 'prep_minutes'],
      ['isAvailable', 'is_available'],
      ['isFeatured', 'is_featured'],
    ];
    const sets: string[] = [];
    const params: unknown[] = [];
    for (const [key, column] of columns) {
      if (patch[key] !== undefined) {
        params.push(patch[key]);
        sets.push(`${column} = $${params.length}`);
      }
    }
    params.push(patch.updatedAt);
    sets.push(`updated_at = $${params.length}`);
    params.push(id);
    const result = await this.pool.query(
      `update menu_items set ${sets.join(', ')} where id = $${params.length} returning *`,
      params
    );
    return result.rows[0] ? mapMenuItem(result.rows[0]) : null;
  }

  // -------------------------------------------------------------- orders ---
  private async fetchDetails(client: Queryable, orderRow: Row): Promise<OrderWithDetails> {
    const [itemsResult, eventsResult] = await Promise.all([
      client.query('select * from order_items where order_id = $1 order by name asc', [orderRow.id]),
      client.query('select * from order_events where order_id = $1 order by created_at asc, id asc', [orderRow.id]),
    ]);
    return {
      ...mapOrder(orderRow),
      items: itemsResult.rows.map(mapOrderItem),
      events: eventsResult.rows.map(mapOrderEvent),
    };
  }

  async createOrder(record: CreateOrderRecord): Promise<OrderWithDetails> {
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      const orderResult = await client.query(
        `insert into orders
           (id, order_code, customer_name, customer_email, order_type, note, status, subtotal, total,
            queue_state, created_at, updated_at)
         values ($1,$2,$3,$4,$5,$6,'received',$7,$8,'pending',$9,$9)
         returning *`,
        [record.id, record.orderCode, record.customerName, record.customerEmail, record.orderType, record.note, record.subtotal, record.total, record.now]
      );
      for (const item of record.items) {
        await client.query(
          `insert into order_items (id, order_id, menu_item_id, name, image_url, unit_price, quantity, line_total, note)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [item.id, record.id, item.menuItemId, item.name, item.imageUrl, item.unitPrice, item.quantity, item.lineTotal, item.note]
        );
      }
      await client.query(
        `insert into order_events (order_id, from_status, to_status, actor, note, created_at)
         values ($1, null, 'received', 'customer', 'Order placed', $2)`,
        [record.id, record.now]
      );
      const details = await this.fetchDetails(client, orderResult.rows[0]);
      await client.query('commit');
      return details;
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      const pgError = error as { code?: string; constraint?: string };
      if (pgError.code === '23505' && (pgError.constraint ?? '').includes('order_code')) {
        throw new DuplicateOrderCodeError(record.orderCode);
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async getOrderByCode(code: string): Promise<OrderWithDetails | null> {
    const result = await this.pool.query('select * from orders where order_code = $1', [code]);
    if (!result.rows[0]) return null;
    return this.fetchDetails(this.pool, result.rows[0]);
  }

  async getOrderById(id: string): Promise<OrderWithDetails | null> {
    const result = await this.pool.query('select * from orders where id = $1', [id]);
    if (!result.rows[0]) return null;
    return this.fetchDetails(this.pool, result.rows[0]);
  }

  async listOrders(options: ListOrdersOptions = {}): Promise<OrderWithDetails[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (options.statuses && options.statuses.length > 0) {
      params.push(options.statuses);
      conditions.push(`status = any($${params.length}::text[])`);
    }
    if (options.customerEmail) {
      params.push(options.customerEmail.toLowerCase());
      conditions.push(`lower(customer_email) = $${params.length}`);
    }
    if (options.since) {
      params.push(options.since);
      conditions.push(`created_at >= $${params.length}::timestamptz`);
    }
    params.push(Math.min(Math.max(options.limit ?? 100, 1), 5000));
    const limitIndex = params.length;
    const sql = `select * from orders
      ${conditions.length > 0 ? `where ${conditions.join(' and ')}` : ''}
      order by created_at desc, order_code desc
      limit $${limitIndex}`;
    const ordersResult = await this.pool.query(sql, params);
    const orders = ordersResult.rows.map(mapOrder);
    if (orders.length === 0) return [];

    const ids = orders.map((order) => order.id);
    const [itemsResult, eventsResult] = await Promise.all([
      this.pool.query('select * from order_items where order_id = any($1::uuid[]) order by name asc', [ids]),
      this.pool.query('select * from order_events where order_id = any($1::uuid[]) order by created_at asc, id asc', [ids]),
    ]);
    const itemsByOrder = new Map<string, OrderItem[]>();
    for (const row of itemsResult.rows) {
      const item = mapOrderItem(row);
      const list = itemsByOrder.get(item.orderId) ?? [];
      list.push(item);
      itemsByOrder.set(item.orderId, list);
    }
    const eventsByOrder = new Map<string, OrderEvent[]>();
    for (const row of eventsResult.rows) {
      const event = mapOrderEvent(row);
      const list = eventsByOrder.get(event.orderId) ?? [];
      list.push(event);
      eventsByOrder.set(event.orderId, list);
    }
    return orders.map((order) => ({
      ...order,
      items: itemsByOrder.get(order.id) ?? [],
      events: eventsByOrder.get(order.id) ?? [],
    }));
  }

  async markOrderQueued(orderId: string, now: string): Promise<void> {
    await this.pool.query(
      `update orders set queue_state = 'queued', updated_at = $2 where id = $1 and queue_state = 'pending'`,
      [orderId, now]
    );
  }

  async markOrderFailed(orderId: string, now: string): Promise<void> {
    await this.pool.query(
      `update orders set queue_state = 'failed', updated_at = $2 where id = $1 and queue_state <> 'processed'`,
      [orderId, now]
    );
  }

  async updateOrderStatus(args: UpdateOrderStatusArgs): Promise<OrderWithDetails | null> {
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      const updated = await client.query(
        `update orders
            set status = $2,
                updated_at = $3::timestamptz,
                preparing_at = case when $2 = 'preparing' then $3::timestamptz else preparing_at end,
                ready_at     = case when $2 = 'ready'     then $3::timestamptz else ready_at end,
                completed_at = case when $2 = 'completed' then $3::timestamptz else completed_at end,
                cancelled_at = case when $2 = 'cancelled' then $3::timestamptz else cancelled_at end
          where order_code = $1 and status = $4
          returning *`,
        [args.code, args.to, args.now, args.from]
      );
      if (updated.rowCount === 0) {
        await client.query('rollback');
        return null;
      }
      const row = updated.rows[0];
      await client.query(
        `insert into order_events (order_id, from_status, to_status, actor, note, created_at)
         values ($1,$2,$3,$4,$5,$6)`,
        [row.id, args.from, args.to, args.actor, args.note, args.now]
      );
      const details = await this.fetchDetails(client, row);
      await client.query('commit');
      return details;
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async applyWorkerResult(args: ApplyWorkerResultArgs): Promise<OrderWithDetails | null> {
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      const locked = await client.query('select * from orders where id = $1 for update', [args.orderId]);
      const row = locked.rows[0];
      if (!row) {
        await client.query('rollback');
        return null;
      }
      if (row.queue_state === 'processed') {
        const details = await this.fetchDetails(client, row);
        await client.query('commit');
        return details;
      }
      const updated = await client.query(
        `update orders
            set queue_state = 'processed',
                eta_minutes = $2,
                estimated_ready_at = $3::timestamptz,
                worker_processed_at = $4::timestamptz,
                updated_at = $4::timestamptz
          where id = $1
          returning *`,
        [args.orderId, args.etaMinutes, args.estimatedReadyAt, args.now]
      );
      await client.query(
        `insert into order_events (order_id, from_status, to_status, actor, note, created_at)
         values ($1,$2,$2,'worker',$3,$4)`,
        [args.orderId, row.status, args.note, args.now]
      );
      const details = await this.fetchDetails(client, updated.rows[0]);
      await client.query('commit');
      return details;
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async countActiveAhead(order: Pick<Order, 'id' | 'createdAt'>): Promise<number> {
    const result = await this.pool.query(
      `select count(*)::int as count
         from orders
        where status in ('received', 'preparing')
          and created_at < $1::timestamptz
          and id <> $2`,
      [order.createdAt, order.id]
    );
    return Number(result.rows[0]?.count ?? 0);
  }

  async getActiveOrders(): Promise<Array<Pick<Order, 'id' | 'createdAt' | 'status'>>> {
    const result = await this.pool.query(
      `select id, created_at, status from orders
        where status in ('received', 'preparing')
        order by created_at asc`
    );
    return result.rows.map((row: Row) => ({
      id: row.id,
      createdAt: toIso(row.created_at),
      status: row.status as OrderStatus,
    }));
  }
}
