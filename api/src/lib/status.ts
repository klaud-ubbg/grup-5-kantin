import type { OrderStatus, OrderType } from '../types';

export const ORDER_STATUSES: OrderStatus[] = ['received', 'preparing', 'ready', 'completed', 'cancelled'];

/**
 * The kitchen state machine:
 *   received → preparing → ready → completed
 *   received / preparing → cancelled
 * Every other jump is rejected with HTTP 409.
 */
export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  received: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['completed'],
  completed: [],
  cancelled: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export const STATUS_NOTES: Record<OrderStatus, string> = {
  received: 'Order received by the kitchen',
  preparing: 'The kitchen started preparing your order',
  ready: 'Your order is ready — please pick it up at the counter',
  completed: 'Order picked up — enjoy your meal!',
  cancelled: 'Order cancelled by the kitchen',
};

export const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  pickup: 'Pickup',
  dine_in: 'Dine-in',
};

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && (ORDER_STATUSES as string[]).includes(value);
}
