import type { OrderStatus, OrderType } from './types';

export const ORDER_STEPS: OrderStatus[] = ['received', 'preparing', 'ready'];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  received: 'Order received',
  preparing: 'In the kitchen',
  ready: 'Ready for pickup',
  completed: 'Picked up',
  cancelled: 'Cancelled',
};

export const STATUS_SHORT: Record<OrderStatus, string> = {
  received: 'Received',
  preparing: 'Preparing',
  ready: 'Ready',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const STATUS_TITLE: Record<OrderStatus, string> = {
  received: 'Order received!',
  preparing: 'The kitchen is on it',
  ready: 'Ready for pickup!',
  completed: 'Enjoy your meal!',
  cancelled: 'Order cancelled',
};

export const STATUS_SUB: Record<OrderStatus, string> = {
  received: 'We sent your order to the kitchen. Keep this page open — your ETA appears right here in a moment.',
  preparing: 'Your food is being cooked fresh. This page updates itself the second your order is ready.',
  ready: 'Show your pickup code at the counter and grab your meal. No queue, no stress.',
  completed: 'Picked up and enjoyed. See you at the next lunch break!',
  cancelled: 'This order was cancelled by the kitchen. Please order again or ask the staff at the counter.',
};

export const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  pickup: 'Pickup',
  dine_in: 'Dine-in',
};

export function stepIndex(status: OrderStatus): number {
  if (status === 'completed') return 3;
  const index = ORDER_STEPS.indexOf(status);
  return index === -1 ? 0 : index;
}
