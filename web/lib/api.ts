import type {
  AdminQueueResponse,
  AdminSummary,
  ApiHealth,
  AuthUser,
  CreateMenuItemPayload,
  CreateOrderPayload,
  LoginPayload,
  MenuResponse,
  Order,
  OrderStatus,
  PublicStatus,
  RegisterPayload,
  UploadResponse,
} from './types';

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080').replace(/\/+$/, '');
export const AUTH_MODE: 'dev' | 'supabase' = process.env.NEXT_PUBLIC_AUTH_MODE === 'dev' ? 'dev' : 'supabase';
export const WORKER_URL = (process.env.NEXT_PUBLIC_WORKER_URL || '').replace(/\/+$/, '');

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

interface FetchOptions {
  method?: string;
  body?: unknown;
  token?: string | null;
  signal?: AbortSignal;
}

export async function apiFetch<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
      cache: 'no-store',
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ApiRequestError(0, 'We could not reach the kitchen server. Please try again in a moment.', 'network_error');
  }

  const text = await response.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    throw new ApiRequestError(response.status, data?.message || `Request failed (${response.status})`, data?.error);
  }
  return data as T;
}

// ------------------------------------------------------------------- auth ---
export interface AuthSession {
  token: string;
  user: AuthUser;
}

export function registerAccount(payload: RegisterPayload): Promise<AuthSession> {
  return apiFetch<AuthSession>('/api/auth/register', { method: 'POST', body: payload });
}

export function loginAccount(payload: LoginPayload): Promise<AuthSession> {
  return apiFetch<AuthSession>('/api/auth/login', { method: 'POST', body: payload });
}

export function fetchMe(token: string): Promise<AuthUser> {
  return apiFetch<{ user: AuthUser }>('/api/auth/me', { token }).then((data) => data.user);
}

export function fetchMyOrders(token: string, signal?: AbortSignal): Promise<Order[]> {
  return apiFetch<{ orders: Order[] }>('/api/orders/mine', { token, signal }).then((data) => data.orders);
}

// ------------------------------------------------------------------ public ---
export function fetchHealth(signal?: AbortSignal): Promise<ApiHealth> {
  return apiFetch<ApiHealth>('/health', { signal });
}

export function fetchMenu(signal?: AbortSignal): Promise<MenuResponse> {
  return apiFetch<MenuResponse>('/api/menu', { signal });
}

export function fetchPublicStatus(signal?: AbortSignal): Promise<PublicStatus> {
  return apiFetch<PublicStatus>('/api/status', { signal });
}

export async function createOrder(payload: CreateOrderPayload, token?: string | null): Promise<Order> {
  const data = await apiFetch<{ order: Order }>('/api/orders', { method: 'POST', body: payload, token });
  return data.order;
}

export async function fetchOrder(code: string, signal?: AbortSignal): Promise<Order> {
  const data = await apiFetch<{ order: Order }>(`/api/orders/${encodeURIComponent(code)}`, { signal });
  return data.order;
}

// ------------------------------------------------------------------- admin ---
function adminOptions(token: string, extra: Partial<FetchOptions> = {}): FetchOptions {
  return { ...extra, token };
}

export async function fetchAdminSummary(token: string, signal?: AbortSignal): Promise<AdminSummary> {
  const data = await apiFetch<{ summary: AdminSummary }>('/api/admin/summary', adminOptions(token, { signal }));
  return data.summary;
}

export async function fetchAdminOrders(token: string, status: 'active' | 'history' | 'all' = 'all', signal?: AbortSignal): Promise<Order[]> {
  const data = await apiFetch<{ orders: Order[] }>(`/api/admin/orders?status=${status}&limit=200`, adminOptions(token, { signal }));
  return data.orders;
}

export async function updateOrderStatus(
  token: string,
  code: string,
  status: Exclude<OrderStatus, 'received'>,
  note?: string
): Promise<Order> {
  const data = await apiFetch<{ order: Order }>(`/api/admin/orders/${encodeURIComponent(code)}/status`, {
    method: 'PATCH',
    token,
    body: { status, note },
  });
  return data.order;
}

export async function fetchAdminQueue(token: string, signal?: AbortSignal): Promise<AdminQueueResponse> {
  return apiFetch<AdminQueueResponse>('/api/admin/queue', adminOptions(token, { signal }));
}

export async function fetchAdminMenu(token: string, signal?: AbortSignal): Promise<MenuResponse> {
  return apiFetch<MenuResponse>('/api/admin/menu', adminOptions(token, { signal }));
}

export async function createMenuItem(token: string, payload: CreateMenuItemPayload): Promise<void> {
  await apiFetch('/api/admin/menu', { method: 'POST', token, body: payload });
}

export async function updateMenuItem(
  token: string,
  id: string,
  patch: Partial<Omit<CreateMenuItemPayload, 'categoryId'>> & { categoryId?: string }
): Promise<void> {
  await apiFetch(`/api/admin/menu/${encodeURIComponent(id)}`, { method: 'PATCH', token, body: patch });
}

/** Uploads a PNG (max 4 MB) and returns its public URL for use as a menu item image. */
export async function uploadMenuImage(token: string, file: Blob): Promise<UploadResponse['upload']> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/admin/uploads`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/png', Accept: 'application/json' },
      body: file,
      cache: 'no-store',
    });
  } catch {
    throw new ApiRequestError(0, 'We could not reach the kitchen server. Please try again in a moment.', 'network_error');
  }
  let data: any = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    throw new ApiRequestError(response.status, data?.message || `Upload failed (${response.status})`, data?.error);
  }
  return (data as UploadResponse).upload;
}

export async function downloadOrdersCsv(token: string, range: 'today' | '7d' | 'all'): Promise<{ blob: Blob; filename: string }> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/admin/orders/export.csv?range=${range}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
  } catch {
    throw new ApiRequestError(0, 'We could not reach the kitchen server. Please try again in a moment.', 'network_error');
  }
  if (!response.ok) {
    let message = `Export failed (${response.status})`;
    let code: string | undefined;
    try {
      const data = await response.json();
      message = data?.message || message;
      code = data?.error;
    } catch {
      /* ignore */
    }
    throw new ApiRequestError(response.status, message, code);
  }
  const disposition = response.headers.get('content-disposition') ?? '';
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  return { blob: await response.blob(), filename: match?.[1] ?? `kantin-orders-${range}.csv` };
}
