import { DuplicateOrderCodeError } from '../lib/errors';
import type { Category, MenuItem, Order, OrderEvent, OrderItem, OrderWithDetails } from '../types';
import type {
  ApplyWorkerResultArgs,
  CreateOrderRecord,
  ListOrdersOptions,
  MenuItemPatch,
  NewMenuItemRecord,
  Repository,
  UpdateOrderStatusArgs,
} from './types';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * In-memory adapter with the same behaviour as PostgresRepository.
 * Used by `npm run demo` (npm run demo in apps/api) and by the automated test-suite,
 * so the full order → queue → worker → status flow runs without cloud accounts.
 */
export class MemoryRepository implements Repository {
  private readonly categories: Category[];
  private readonly items = new Map<string, MenuItem>();
  private readonly orders = new Map<string, Order>();
  private readonly itemsByOrder = new Map<string, OrderItem[]>();
  private readonly eventsByOrder = new Map<string, OrderEvent[]>();
  private eventSeq = 1;

  constructor(seed?: { categories: Category[]; items: MenuItem[] }) {
    this.categories = clone(seed?.categories ?? []);
    for (const item of clone(seed?.items ?? [])) this.items.set(item.id, item);
  }

  async ping(): Promise<void> {
    /* always healthy */
  }

  async listCategories(): Promise<Category[]> {
    return clone([...this.categories].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)));
  }

  async listMenuItems(): Promise<MenuItem[]> {
    const order = new Map(this.categories.map((category) => [category.id, category.sortOrder]));
    const list = [...this.items.values()].sort((a, b) => {
      const categoryDiff = (order.get(a.categoryId) ?? 99) - (order.get(b.categoryId) ?? 99);
      if (categoryDiff !== 0) return categoryDiff;
      const featuredDiff = Number(b.isFeatured) - Number(a.isFeatured);
      if (featuredDiff !== 0) return featuredDiff;
      return a.name.localeCompare(b.name);
    });
    return clone(list);
  }

  async getMenuItemsByIds(ids: string[]): Promise<MenuItem[]> {
    const wanted = new Set(ids);
    return clone([...this.items.values()].filter((item) => wanted.has(item.id)));
  }

  async getMenuItem(id: string): Promise<MenuItem | null> {
    const item = this.items.get(id);
    return item ? clone(item) : null;
  }

  async createMenuItem(input: NewMenuItemRecord): Promise<MenuItem> {
    const item: MenuItem = { ...input };
    this.items.set(item.id, item);
    return clone(item);
  }

  async updateMenuItem(id: string, patch: MenuItemPatch): Promise<MenuItem | null> {
    const current = this.items.get(id);
    if (!current) return null;
    const { updatedAt, ...changes } = patch;
    const next: MenuItem = { ...current, ...changes, updatedAt };
    this.items.set(id, next);
    return clone(next);
  }

  private details(order: Order): OrderWithDetails {
    return clone({
      ...order,
      items: this.itemsByOrder.get(order.id) ?? [],
      events: this.eventsByOrder.get(order.id) ?? [],
    });
  }

  private pushEvent(orderId: string, event: Omit<OrderEvent, 'id' | 'orderId'>): void {
    const list = this.eventsByOrder.get(orderId) ?? [];
    list.push({ ...event, id: String(this.eventSeq++), orderId });
    this.eventsByOrder.set(orderId, list);
  }

  async createOrder(record: CreateOrderRecord): Promise<OrderWithDetails> {
    for (const existing of this.orders.values()) {
      if (existing.orderCode === record.orderCode) throw new DuplicateOrderCodeError(record.orderCode);
    }
    const order: Order = {
      id: record.id,
      orderCode: record.orderCode,
      customerName: record.customerName,
      customerEmail: record.customerEmail,
      orderType: record.orderType,
      note: record.note,
      status: 'received',
      subtotal: record.subtotal,
      total: record.total,
      etaMinutes: null,
      estimatedReadyAt: null,
      queueState: 'pending',
      workerProcessedAt: null,
      isFlagged: false,
      preparingAt: null,
      readyAt: null,
      completedAt: null,
      cancelledAt: null,
      createdAt: record.now,
      updatedAt: record.now,
    };
    const items: OrderItem[] = record.items.map((item) => ({ ...item, orderId: record.id }));
    this.orders.set(order.id, order);
    this.itemsByOrder.set(order.id, items);
    this.eventsByOrder.set(order.id, []);
    this.pushEvent(order.id, {
      fromStatus: null,
      toStatus: 'received',
      actor: 'customer',
      note: 'Order placed',
      createdAt: record.now,
    });
    return this.details(order);
  }

  async getOrderByCode(code: string): Promise<OrderWithDetails | null> {
    for (const order of this.orders.values()) {
      if (order.orderCode === code) return this.details(order);
    }
    return null;
  }

  async getOrderById(id: string): Promise<OrderWithDetails | null> {
    const order = this.orders.get(id);
    return order ? this.details(order) : null;
  }

  async listOrders(options: ListOrdersOptions = {}): Promise<OrderWithDetails[]> {
    const since = options.since ? Date.parse(options.since) : null;
    const limit = Math.min(Math.max(options.limit ?? 100, 1), 5000);
    const filtered = [...this.orders.values()]
      .filter((order) => {
        if (options.statuses && options.statuses.length > 0 && !options.statuses.includes(order.status)) return false;
        if (options.customerEmail && order.customerEmail !== options.customerEmail.toLowerCase()) return false;
        if (since !== null && Date.parse(order.createdAt) < since) return false;
        return true;
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.orderCode.localeCompare(a.orderCode))
      .slice(0, limit);
    return filtered.map((order) => this.details(order));
  }

  async markOrderQueued(orderId: string, now: string): Promise<void> {
    const order = this.orders.get(orderId);
    if (order && order.queueState === 'pending') {
      order.queueState = 'queued';
      order.updatedAt = now;
    }
  }

  async markOrderFailed(orderId: string, now: string): Promise<void> {
    const order = this.orders.get(orderId);
    if (order && order.queueState !== 'processed') {
      order.queueState = 'failed';
      order.updatedAt = now;
    }
  }

  async updateOrderStatus(args: UpdateOrderStatusArgs): Promise<OrderWithDetails | null> {
    const order = [...this.orders.values()].find((candidate) => candidate.orderCode === args.code);
    if (!order || order.status !== args.from) return null;
    order.status = args.to;
    order.updatedAt = args.now;
    if (args.to === 'preparing') order.preparingAt = args.now;
    if (args.to === 'ready') order.readyAt = args.now;
    if (args.to === 'completed') order.completedAt = args.now;
    if (args.to === 'cancelled') order.cancelledAt = args.now;
    this.pushEvent(order.id, {
      fromStatus: args.from,
      toStatus: args.to,
      actor: args.actor,
      note: args.note,
      createdAt: args.now,
    });
    return this.details(order);
  }

  async applyWorkerResult(args: ApplyWorkerResultArgs): Promise<OrderWithDetails | null> {
    const order = this.orders.get(args.orderId);
    if (!order) return null;
    if (order.queueState === 'processed') return this.details(order);
    order.queueState = 'processed';
    order.etaMinutes = args.etaMinutes;
    order.estimatedReadyAt = args.estimatedReadyAt;
    order.workerProcessedAt = args.now;
    order.updatedAt = args.now;
    this.pushEvent(order.id, {
      fromStatus: order.status,
      toStatus: order.status,
      actor: 'worker',
      note: args.note,
      createdAt: args.now,
    });
    return this.details(order);
  }

  async countActiveAhead(order: Pick<Order, 'id' | 'createdAt'>): Promise<number> {
    let count = 0;
    for (const candidate of this.orders.values()) {
      if (candidate.id === order.id) continue;
      if (candidate.status !== 'received' && candidate.status !== 'preparing') continue;
      if (Date.parse(candidate.createdAt) < Date.parse(order.createdAt)) count += 1;
    }
    return count;
  }

  async getActiveOrders(): Promise<Array<Pick<Order, 'id' | 'createdAt' | 'status'>>> {
    return [...this.orders.values()]
      .filter((order) => order.status === 'received' || order.status === 'preparing')
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
      .map((order) => ({ id: order.id, createdAt: order.createdAt, status: order.status }));
  }
}
