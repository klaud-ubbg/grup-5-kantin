// Shared domain types for the Kantin Online API.

export type OrderStatus = 'received' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export type OrderType = 'pickup' | 'dine_in';
export type QueueState = 'pending' | 'queued' | 'processed' | 'failed';
export type AuthMode = 'supabase' | 'dev';
export type UserRole = 'customer' | 'staff' | 'admin';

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
  price: number; // whole Indonesian Rupiah
  imageUrl: string; // '/menu/<slug>.png', '/uploads/<id>.png' or absolute URL
  badge: string | null;
  prepMinutes: number;
  isAvailable: boolean;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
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
  orderId: string;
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
  customerEmail: string | null;
  orderType: OrderType;
  note: string;
  status: OrderStatus;
  subtotal: number;
  total: number;
  etaMinutes: number | null;
  estimatedReadyAt: string | null;
  queueState: QueueState;
  workerProcessedAt: string | null;
  isFlagged: boolean;
  preparingAt: string | null;
  readyAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderWithDetails extends Order {
  items: OrderItem[];
  events: OrderEvent[];
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  mode: AuthMode;
}

export interface WorkerHeartbeat {
  worker: string;
  at: string;
  processed: number;
  failed: number;
  lastJobAt: string | null;
  uptimeSeconds: number;
}

export interface QueueStats {
  waiting: number;
  processedTotal: number;
  failedTotal: number;
  workerOnline: boolean;
  worker: WorkerHeartbeat | null;
}

export type OrderEventType = 'order.created' | 'order.updated' | 'order.eta' | 'order.flagged';

export interface OrderEventMessage {
  type: OrderEventType;
  orderCode: string;
  status?: OrderStatus;
  etaMinutes?: number | null;
  estimatedReadyAt?: string | null;
  at: string;
}

export interface OrderJob {
  orderId: string;
  orderCode: string;
  enqueuedAt: string;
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
