export type OrderStatus = 'received' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export type OrderType = 'pickup' | 'dine_in';
export type QueueState = 'pending' | 'queued' | 'processed' | 'failed';
export type UserRole = 'customer' | 'staff' | 'admin';
export type AuthMode = 'dev' | 'supabase';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  mode: AuthMode;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  sortOrder: number;
}

export interface MenuItem {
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

export interface OrderItem {
  id: string;
  menuItemId: string | null;
  name: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  note: string;
}

export interface OrderEvent {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  actor: string;
  note: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderCode: string;
  customerName: string;
  orderType: OrderType;
  note: string;
  status: OrderStatus;
  subtotal: number;
  total: number;
  etaMinutes: number | null;
  estimatedReadyAt: string | null;
  queueState: QueueState;
  isFlagged: boolean;
  aheadCount: number;
  preparingAt: string | null;
  readyAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  events: OrderEvent[];
}

export interface MenuResponse {
  categories: Category[];
  items: MenuItem[];
  updatedAt?: string;
}

export interface PublicStatus {
  ok: boolean;
  kitchen: 'open';
  activeOrders: number;
  receivedOrders: number;
  workerOnline: boolean;
  etaHintMinutes: number;
  updatedAt: string;
}

export interface AdminSummary {
  windowStart: string;
  totalOrders: number;
  activeOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  revenue: number;
  avgPrepSeconds: number | null;
  statusCounts: Record<OrderStatus, number>;
}

export interface WorkerHeartbeat {
  worker: string;
  at: string;
  processed: number;
  failed: number;
  lastJobAt: string | null;
  uptimeSeconds: number;
}

export interface HealthCheck {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

export interface AdminQueueResponse {
  api: { version: string; uptimeSeconds: number; now: string };
  checks: { database: HealthCheck; redis: HealthCheck };
  queue: {
    waiting: number;
    processedTotal: number;
    failedTotal: number;
    workerOnline: boolean;
    worker: WorkerHeartbeat | null;
  };
}

export interface ApiHealth {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
  checks: { database: HealthCheck; redis: HealthCheck };
}

export interface CreateOrderPayload {
  customerName: string;
  orderType: OrderType;
  note?: string;
  items: Array<{ menuItemId: string; quantity: number }>;
}

export interface CreateMenuItemPayload {
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  badge: string | null;
  prepMinutes: number;
  isAvailable: boolean;
  isFeatured: boolean;
}

export interface UploadResponse {
  upload: { url: string; bytes: number; mimeType: string };
}
