import { randomUUID } from 'node:crypto';
import { toCsv } from '../lib/csv';
import { ApiError, DuplicateOrderCodeError } from '../lib/errors';
import { formatRupiah, formatWib, startOfJakartaDay } from '../lib/format';
import { generateOrderCode, normalizeOrderCode } from '../lib/orderCode';
import { canTransition, ORDER_STATUSES, STATUS_NOTES } from '../lib/status';
import { parseWithSchema, createMenuItemSchema, updateMenuItemSchema, type CreateOrderInput } from '../lib/validate';
import type { OrderQueue, EventBus } from '../queue/types';
import type { MenuItemPatch, Repository } from '../repositories/types';
import type { Logger } from '../lib/logger';
import type { MenuItem, OrderEventMessage, OrderStatus, OrderWithDetails, PublicStatus } from '../types';
import type { z } from 'zod';

export type CreateMenuItemInput = z.infer<typeof createMenuItemSchema>;
export type UpdateMenuItemInput = z.infer<typeof updateMenuItemSchema>;
export type ExportRange = 'today' | '7d' | 'all';

export interface OrderSummary {
  windowStart: string;
  totalOrders: number;
  activeOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  revenue: number;
  avgPrepSeconds: number | null;
  statusCounts: Record<OrderStatus, number>;
}

const ACTIVE_STATUSES: OrderStatus[] = ['received', 'preparing', 'ready'];
const HISTORY_STATUSES: OrderStatus[] = ['completed', 'cancelled'];

/** All Kantin Online business rules, independent of HTTP and storage. */
export class OrderService {
  constructor(
    private readonly repo: Repository,
    private readonly queue: OrderQueue,
    private readonly events: EventBus,
    private readonly logger: Logger,
    private readonly now: () => Date = () => new Date()
  ) {}

  // -------------------------------------------------------------- public ---
  async getMenu(): Promise<{ categories: Awaited<ReturnType<Repository['listCategories']>>; items: MenuItem[] }> {
    const [categories, items] = await Promise.all([this.repo.listCategories(), this.repo.listMenuItems()]);
    return { categories, items };
  }

  async getPublicStatus(): Promise<PublicStatus> {
    const active = await this.repo.getActiveOrders();
    let workerOnline = false;
    try {
      const stats = await this.queue.getStats();
      workerOnline = stats.workerOnline;
    } catch (error) {
      this.logger.warn('queue stats unavailable', { error: (error as Error).message });
    }
    const receivedOrders = active.filter((order) => order.status === 'received').length;
    return {
      ok: true,
      kitchen: 'open',
      activeOrders: active.length,
      receivedOrders,
      workerOnline,
      etaHintMinutes: Math.min(35, Math.max(6, 8 + active.length * 2)),
      updatedAt: this.now().toISOString(),
    };
  }

  async getPublicOrder(code: string): Promise<{ order: OrderWithDetails; aheadCount: number } | null> {
    const order = await this.repo.getOrderByCode(normalizeOrderCode(code));
    if (!order) return null;
    const aheadCount = order.status === 'received' ? await this.repo.countActiveAhead(order) : 0;
    return { order, aheadCount };
  }

  /**
   * Creates an order:
   *  1. prices are always recomputed from the database (never trusted from the client)
   *  2. Postgres transaction: orders + order_items + first order_event
   *  3. job pushed to the Redis Stream (queue_state → queued)
   * If Redis is down the order stays `pending`; the worker's outbox sweeper picks it up later.
   */
  async createOrder(input: CreateOrderInput, customer: { email: string } | null = null): Promise<OrderWithDetails> {
    const now = this.now().toISOString();
    const menuIds = [...new Set(input.items.map((item) => item.menuItemId))];
    const menuItems = await this.repo.getMenuItemsByIds(menuIds);
    const byId = new Map(menuItems.map((item) => [item.id, item]));

    const lines = input.items.map((item) => {
      const menu = byId.get(item.menuItemId);
      if (!menu) {
        throw new ApiError(400, 'One of the selected menu items is no longer available. Please refresh the menu.', 'menu_item_missing');
      }
      if (!menu.isAvailable) {
        throw new ApiError(409, `${menu.name} is sold out right now. Please remove it from your order.`, 'menu_item_sold_out');
      }
      return {
        id: randomUUID(),
        menuItemId: menu.id,
        name: menu.name,
        imageUrl: menu.imageUrl,
        unitPrice: menu.price,
        quantity: item.quantity,
        lineTotal: menu.price * item.quantity,
        note: item.note ?? '',
      };
    });
    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const orderId = randomUUID();

    let created: OrderWithDetails | null = null;
    for (let attempt = 0; attempt < 8 && !created; attempt += 1) {
      const orderCode = generateOrderCode();
      try {
        created = await this.repo.createOrder({
          id: orderId,
          orderCode,
          customerName: input.customerName,
          customerEmail: customer?.email?.trim().toLowerCase() || null,
          orderType: input.orderType,
          note: input.note ?? '',
          subtotal,
          total: subtotal,
          now,
          items: lines,
        });
      } catch (error) {
        if (error instanceof DuplicateOrderCodeError) continue;
        throw error;
      }
    }
    if (!created) {
      throw new ApiError(500, 'Could not allocate a pickup code. Please try again.', 'order_code_exhausted');
    }

    try {
      await this.queue.enqueue({ orderId: created.id, orderCode: created.orderCode, enqueuedAt: now });
      await this.repo.markOrderQueued(created.id, now);
      created = { ...created, queueState: 'queued' };
    } catch (error) {
      this.logger.warn('queue enqueue failed — leaving order pending for the worker outbox sweeper', {
        orderCode: created.orderCode,
        error: (error as Error).message,
      });
    }

    await this.safePublish({ type: 'order.created', orderCode: created.orderCode, status: created.status, at: now });
    return created;
  }

  // --------------------------------------------------------------- admin ---
  async listOrdersForAdmin(statusParam: string, limitParam: number): Promise<OrderWithDetails[]> {
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(Math.trunc(limitParam), 1), 500) : 100;
    let statuses: OrderStatus[] | undefined;
    if (statusParam === 'active') statuses = ACTIVE_STATUSES;
    else if (statusParam === 'history') statuses = HISTORY_STATUSES;
    else if (statusParam && statusParam !== 'all') {
      if (!(ORDER_STATUSES as string[]).includes(statusParam)) {
        throw new ApiError(400, 'Unknown status filter. Use active, history, all or a single status.', 'validation_error');
      }
      statuses = [statusParam as OrderStatus];
    }
    return this.repo.listOrders({ statuses, limit });
  }

  async listOrdersForCustomer(email: string, limitParam = 100): Promise<OrderWithDetails[]> {
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(Math.trunc(limitParam), 1), 200) : 100;
    return this.repo.listOrders({ customerEmail: email.trim().toLowerCase(), limit });
  }

  async updateOrderStatus(codeRaw: string, to: OrderStatus, note: string | undefined, actor = 'kitchen'): Promise<OrderWithDetails> {
    const code = normalizeOrderCode(codeRaw);
    const current = await this.repo.getOrderByCode(code);
    if (!current) throw new ApiError(404, `Order ${code} was not found.`, 'order_not_found');
    if (current.status === to) {
      throw new ApiError(409, `Order ${code} is already ${to}.`, 'invalid_transition');
    }
    if (!canTransition(current.status, to)) {
      throw new ApiError(409, `Order ${code} cannot move from ${current.status} to ${to}.`, 'invalid_transition');
    }
    const now = this.now().toISOString();
    const updated = await this.repo.updateOrderStatus({
      code,
      from: current.status,
      to,
      actor,
      note: note?.trim() || STATUS_NOTES[to],
      now,
    });
    if (!updated) {
      throw new ApiError(409, 'This order changed a moment ago. Refresh the board and try again.', 'status_conflict');
    }
    await this.safePublish({ type: 'order.updated', orderCode: code, status: to, at: now });
    return updated;
  }

  async getSummary(): Promise<OrderSummary> {
    const now = this.now();
    const windowStart = startOfJakartaDay(now).toISOString();
    const orders = await this.repo.listOrders({ since: windowStart, limit: 2000 });
    const statusCounts = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0])) as Record<OrderStatus, number>;
    for (const order of orders) statusCounts[order.status] += 1;

    const billable = orders.filter((order) => order.status !== 'cancelled');
    const readyDurations = orders
      .filter((order) => order.readyAt !== null)
      .map((order) => (Date.parse(order.readyAt as string) - Date.parse(order.createdAt)) / 1000)
      .filter((seconds) => Number.isFinite(seconds) && seconds >= 0);

    return {
      windowStart,
      totalOrders: orders.length,
      activeOrders: orders.filter((order) => ACTIVE_STATUSES.includes(order.status)).length,
      completedOrders: statusCounts.completed,
      cancelledOrders: statusCounts.cancelled,
      revenue: billable.reduce((sum, order) => sum + order.total, 0),
      avgPrepSeconds: readyDurations.length > 0 ? Math.round(readyDurations.reduce((a, b) => a + b, 0) / readyDurations.length) : null,
      statusCounts,
    };
  }

  async exportOrdersCsv(range: ExportRange): Promise<{ csv: string; filename: string }> {
    const now = this.now();
    let since: string | undefined;
    let label = 'all';
    if (range === 'today') {
      since = startOfJakartaDay(now).toISOString();
      label = 'today';
    } else if (range === '7d') {
      since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
      label = 'last-7-days';
    }
    const orders = (await this.repo.listOrders({ since, limit: 5000 })).slice().sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    const headers = [
      'Order Code',
      'Created (WIB)',
      'Status',
      'Type',
      'Customer',
      'Items',
      'Subtotal (IDR)',
      'Total (IDR)',
      'ETA (min)',
      'Estimated Ready (WIB)',
      'Preparing At (WIB)',
      'Ready At (WIB)',
      'Completed At (WIB)',
      'Customer Note',
    ];
    const rows = orders.map((order) => ({
      'Order Code': order.orderCode,
      'Created (WIB)': formatWib(order.createdAt),
      Status: order.status,
      Type: order.orderType === 'dine_in' ? 'Dine-in' : 'Pickup',
      Customer: order.customerName,
      Items: order.items.map((item) => `${item.quantity}x ${item.name} (${formatRupiah(item.lineTotal)})`).join('; '),
      'Subtotal (IDR)': order.subtotal,
      'Total (IDR)': order.total,
      'ETA (min)': order.etaMinutes ?? '',
      'Estimated Ready (WIB)': formatWib(order.estimatedReadyAt),
      'Preparing At (WIB)': formatWib(order.preparingAt),
      'Ready At (WIB)': formatWib(order.readyAt),
      'Completed At (WIB)': formatWib(order.completedAt),
      'Customer Note': order.note,
    }));
    const stamp = new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 16).replace(/[-:T]/g, '');
    return { csv: toCsv(headers, rows), filename: `kantin-orders-${label}-${stamp}.csv` };
  }

  // ---------------------------------------------------------------- menu ---
  async createMenuItem(input: CreateMenuItemInput): Promise<MenuItem> {
    const categories = await this.repo.listCategories();
    if (!categories.some((category) => category.id === input.categoryId)) {
      throw new ApiError(400, 'Please choose a valid category.', 'validation_error');
    }
    const now = this.now().toISOString();
    return this.repo.createMenuItem({
      id: randomUUID(),
      categoryId: input.categoryId,
      name: input.name,
      description: input.description ?? '',
      price: input.price,
      imageUrl: input.imageUrl ?? '',
      badge: input.badge ?? null,
      prepMinutes: input.prepMinutes,
      isAvailable: input.isAvailable,
      isFeatured: input.isFeatured,
      createdAt: now,
      updatedAt: now,
    });
  }

  async updateMenuItem(id: string, input: UpdateMenuItemInput): Promise<MenuItem> {
    if (input.categoryId) {
      const categories = await this.repo.listCategories();
      if (!categories.some((category) => category.id === input.categoryId)) {
        throw new ApiError(400, 'Please choose a valid category.', 'validation_error');
      }
    }
    const patch: MenuItemPatch = { ...input, updatedAt: this.now().toISOString() };
    const updated = await this.repo.updateMenuItem(id, patch);
    if (!updated) throw new ApiError(404, 'Menu item not found.', 'menu_item_not_found');
    return updated;
  }

  private async safePublish(message: OrderEventMessage): Promise<void> {
    try {
      await this.events.publish(message);
    } catch (error) {
      this.logger.warn('event publish failed', { type: message.type, orderCode: message.orderCode, error: (error as Error).message });
    }
  }
}

export { parseWithSchema };
