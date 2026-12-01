import { Order, OrderStatus } from '../types/dish';

const CLOSED_STATUSES = ['Delivered', 'Cancelled', 'Rejected'];

export function isOrderPaid(order: Pick<Order, 'isPaid' | 'paymentStatus'>): boolean {
  return Boolean(order.isPaid) || order.paymentStatus === 'Paid';
}

export function getPaymentStatusLabel(order: Pick<Order, 'isPaid' | 'paymentStatus'>): 'Paid' | 'Pending' {
  return isOrderPaid(order) ? 'Paid' : 'Pending';
}

export function isCardPayment(method?: string): boolean {
  return Boolean(method) && method !== 'Cash on Delivery';
}

export function getPaymentMethodLabel(method?: string): string {
  if (!method) return 'Cash on Delivery';
  if (method === 'Cash on Delivery') return 'Cash on Delivery';
  return 'Card Payment';
}

export function displayOrderStatus(status?: string): string {
  if (!status) return 'Confirmed';
  if (status === 'Delivered' || status === 'Cancelled' || status === 'Rejected') return status;
  return 'Confirmed';
}

export function isOrderActive(status?: string): boolean {
  if (!status) return false;
  return !CLOSED_STATUSES.includes(status);
}

export function getOrderPaymentBadge(order: Order): { label: string; paid: boolean; method: string } {
  return {
    paid: isOrderPaid(order),
    label: getPaymentStatusLabel(order),
    method: getPaymentMethodLabel(order.paymentMethod),
  };
}

export type SimplifiedOrderStatus = Extract<OrderStatus, 'Confirmed' | 'Delivered' | 'Cancelled' | 'Rejected'>;
