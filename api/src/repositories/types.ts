import type { Category, MenuItem, Order, OrderStatus, OrderType, OrderWithDetails } from '../types';

export interface CreateOrderItemRecord {
  id: string;
  menuItemId: string;
  name: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  note: string;
}

export interface CreateOrderRecord {
  id: string;
  orderCode: string;
  customerName: string;
  customerEmail: string | null;
  orderType: OrderType;
  note: string;
  subtotal: number;
  total: number;
  now: string;
  items: CreateOrderItemRecord[];
}

export interface NewMenuItemRecord {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  badge: string | null;
  prepMinutes: number;
  isAvailable: boolean;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MenuItemPatch {
  categoryId?: string;
  name?: string;
  description?: string;
  price?: number;
  imageUrl?: string;
  badge?: string | null;
  prepMinutes?: number;
  isAvailable?: boolean;
  isFeatured?: boolean;
  updatedAt: string;
}

export interface ListOrdersOptions {
  statuses?: OrderStatus[];
  customerEmail?: string;
  since?: string;
  limit?: number;
}

export interface UpdateOrderStatusArgs {
  code: string;
  from: OrderStatus;
  to: OrderStatus;
  actor: string;
  note: string;
  now: string;
}

export interface ApplyWorkerResultArgs {
  orderId: string;
  etaMinutes: number;
  estimatedReadyAt: string;
  note: string;
  now: string;
}

/**
 * Storage port. Two adapters implement it:
 *  - PostgresRepository  → Supabase Postgres (production)
 *  - MemoryRepository    → in-process demo & automated tests
 */
export interface Repository {
  ping(): Promise<void>;

  listCategories(): Promise<Category[]>;
  listMenuItems(): Promise<MenuItem[]>;
  getMenuItemsByIds(ids: string[]): Promise<MenuItem[]>;
  getMenuItem(id: string): Promise<MenuItem | null>;
  createMenuItem(input: NewMenuItemRecord): Promise<MenuItem>;
  updateMenuItem(id: string, patch: MenuItemPatch): Promise<MenuItem | null>;

  /** Inserts order + items + initial timeline event atomically. */
  createOrder(record: CreateOrderRecord): Promise<OrderWithDetails>;
  getOrderByCode(code: string): Promise<OrderWithDetails | null>;
  getOrderById(id: string): Promise<OrderWithDetails | null>;
  listOrders(options?: ListOrdersOptions): Promise<OrderWithDetails[]>;

  markOrderQueued(orderId: string, now: string): Promise<void>;
  markOrderFailed(orderId: string, now: string): Promise<void>;

  /** Compare-and-set on the current status. Returns null when the order changed underneath us. */
  updateOrderStatus(args: UpdateOrderStatusArgs): Promise<OrderWithDetails | null>;
  /** Worker acceptance: stores ETA and marks queue_state='processed'. Idempotent. */
  applyWorkerResult(args: ApplyWorkerResultArgs): Promise<OrderWithDetails | null>;

  /** Number of active (received/preparing) orders placed before this one. */
  countActiveAhead(order: Pick<Order, 'id' | 'createdAt'>): Promise<number>;
  getActiveOrders(): Promise<Array<Pick<Order, 'id' | 'createdAt' | 'status'>>>;

  close?(): Promise<void>;
}
