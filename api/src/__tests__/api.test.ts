import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startDemo, type DemoInstance } from '../demo/server';
import { generateOrderCode, isValidOrderCode, normalizeOrderCode, ORDER_CODE_REGEX } from '../lib/orderCode';

const MENU = {
  mieAceh: 'a0000000-0000-4000-8000-000000000001',
  ayamTangkap: 'a0000000-0000-4000-8000-000000000002',
  martabakSoldOut: 'a0000000-0000-4000-8000-000000000011',
  kopiGayo: 'a0000000-0000-4000-8000-000000000012',
  esTeh: 'a0000000-0000-4000-8000-000000000014',
};
const MAINS_CATEGORY = 'c0000000-0000-4000-8000-000000000001';
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

let demo: DemoInstance;
let base: string;
let staffToken: string;
let kitchenToken: string;
let customerToken: string;

const authHeaders = (token: string = staffToken) => ({
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
});

async function api(path: string, init: RequestInit = {}) {
  const response = await fetch(`${base}${path}`, init);
  const text = await response.text();
  let body: any;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { response, body };
}

async function register(name: string, email: string, password: string, role: 'customer' | 'staff') {
  return api('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password, role }),
  });
}

async function waitFor<T>(probe: () => Promise<T | null | undefined>, timeoutMs = 4000): Promise<T> {
  const started = Date.now();
  let lastError: unknown;
  while (Date.now() - started < timeoutMs) {
    try {
      const value = await probe();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
  throw lastError ?? new Error('waitFor timed out');
}

async function placeOrder(overrides: Record<string, unknown> = {}, token?: string) {
  return api('/api/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      customerName: 'Test Student',
      orderType: 'pickup',
      note: '',
      items: [{ menuItemId: MENU.mieAceh, quantity: 2 }],
      ...overrides,
    }),
  });
}

beforeAll(async () => {
  process.env.ADMIN_EMAILS = 'admin@kantin.test';
  demo = await startDemo({ port: 0, logLevel: 'silent' });
  base = demo.url;
  const staff = await register('Kantin Staff', 'staff@kantin.test', 'staff-password-123', 'staff');
  kitchenToken = staff.body.token;
  // Existing management tests run as admin.
  staffToken = (await register('Kantin Admin', 'admin@kantin.test', 'admin-password-123', 'staff')).body.token;
  const customer = await register('Nadia Putri', 'nadia@student.test', 'customer-pass-123', 'customer');
  customerToken = customer.body.token;
});

afterAll(async () => {
  await demo.close();
});

describe('order codes', () => {
  it('generates readable K5-XXXX codes and normalizes user input', () => {
    for (let i = 0; i < 25; i += 1) {
      const code = generateOrderCode();
      expect(code).toMatch(ORDER_CODE_REGEX);
      expect(isValidOrderCode(code)).toBe(true);
    }
    expect(normalizeOrderCode('7q2m')).toBe('K5-7Q2M');
    expect(normalizeOrderCode(' k5 9xk4 ')).toBe('K5-9XK4');
    expect(normalizeOrderCode('K5-3HTR')).toBe('K5-3HTR');
  });
});

describe('health & public endpoints', () => {
  it('GET /health reports API, database and redis checks', async () => {
    const { response, body } = await api('/health');
    expect(response.status).toBe(200);
    expect(body.status).toBe('ok');
    expect(body.service).toBe('kantin-api');
    expect(body.checks.database.ok).toBe(true);
    expect(body.checks.redis.ok).toBe(true);
  });

  it('GET /api/menu returns 4 categories and photo-based menu items', async () => {
    const { response, body } = await api('/api/menu');
    expect(response.status).toBe(200);
    expect(body.categories).toHaveLength(4);
    expect(body.categories[0]).not.toHaveProperty('emoji');
    expect(body.items.length).toBeGreaterThanOrEqual(19);
    const martabak = body.items.find((item: any) => item.id === MENU.martabakSoldOut);
    expect(martabak.isAvailable).toBe(false);
    expect(martabak.name).toBe('Martabak Mini');
    for (const item of body.items) {
      expect(item.imageUrl).toMatch(/^\/menu\/[a-z-]+\.png$/);
      expect(item).not.toHaveProperty('emoji');
      expect(item).not.toHaveProperty('tone');
    }
  });

  it('GET /api/status exposes queue / kitchen overview', async () => {
    const { response, body } = await api('/api/status');
    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.workerOnline).toBe(true);
    // Two seeded orders are still in the kitchen: K5-7Q2M (received) and K5-9XK4 (preparing).
    expect(body.activeOrders).toBeGreaterThanOrEqual(2);
    expect(body.receivedOrders).toBeGreaterThanOrEqual(1);
  });
});

describe('admin vs kitchen staff', () => {
  it('keeps admin-only endpoints closed to kitchen staff', async () => {
    const res = await fetch(`${base}/api/admin/queue`, { headers: authHeaders(kitchenToken) });
    expect(res.status).toBe(403);
  });
});

describe('registration, login and roles', () => {
  it('registers a customer, rejects duplicate emails and logs in with a password', async () => {
    const created = await register('Budi Santoso', 'budi@student.test', 'budi-password-1', 'customer');
    expect(created.response.status).toBe(201);
    expect(created.body.user.role).toBe('customer');
    expect(created.body.user.email).toBe('budi@student.test');
    expect(created.body.token).toBeTruthy();

    const duplicate = await register('Budi Lagi', 'BUDI@student.test', 'budi-password-1', 'customer');
    expect(duplicate.response.status).toBe(409);
    expect(duplicate.body.error).toBe('email_taken');

    const wrong = await api('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'budi@student.test', password: 'wrong-password' }),
    });
    expect(wrong.response.status).toBe(401);
    expect(wrong.body.error).toBe('invalid_credentials');

    const login = await api('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'Budi@Student.test', password: 'budi-password-1' }),
    });
    expect(login.response.status).toBe(200);
    expect(login.body.user.name).toBe('Budi Santoso');

    const me = await api('/api/auth/me', { headers: { Authorization: `Bearer ${login.body.token}` } });
    expect(me.response.status).toBe(200);
    expect(me.body.user.role).toBe('customer');

    const invalid = await api('/api/auth/me', { headers: { Authorization: 'Bearer not-a-real-token' } });
    expect(invalid.response.status).toBe(401);
  });

  it('validates registration payloads', async () => {
    const badEmail = await register('Test', 'not-an-email', 'password-123', 'customer');
    expect(badEmail.response.status).toBe(400);
    const shortPassword = await register('Test', 'short@student.test', '123', 'customer');
    expect(shortPassword.response.status).toBe(400);
    const badRole = await api('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test User', email: 'role@student.test', password: 'password-123', role: 'admin' }),
    });
    expect(badRole.response.status).toBe(400);
  });

  it('protects admin endpoints: staff-only, customer gets 403, invalid token 401', async () => {
    const anonymous = await api('/api/admin/orders');
    expect(anonymous.response.status).toBe(401);

    const wrong = await api('/api/admin/orders', { headers: authHeaders('not-a-real-token') });
    expect(wrong.response.status).toBe(401);

    const customer = await api('/api/admin/orders', { headers: authHeaders(customerToken) });
    expect(customer.response.status).toBe(403);
    expect(customer.body.error).toBe('forbidden');

    const ok = await api('/api/admin/orders?status=active', { headers: authHeaders() });
    expect(ok.response.status).toBe(200);
    expect(Array.isArray(ok.body.orders)).toBe(true);
  });
});

describe('placing orders', () => {
  it('rejects an empty cart and malformed payloads with 400', async () => {
    const empty = await placeOrder({ items: [] });
    expect(empty.response.status).toBe(400);
    expect(empty.body.error).toBe('validation_error');

    const noName = await placeOrder({ customerName: 'A' });
    expect(noName.response.status).toBe(400);

    const tooMany = await placeOrder({ items: [{ menuItemId: MENU.mieAceh, quantity: 99 }] });
    expect(tooMany.response.status).toBe(400);
  });

  it('rejects an invalid bearer token on checkout', async () => {
    const res = await placeOrder({}, 'invalid-token-value');
    expect(res.response.status).toBe(401);
  });

  it('rejects unknown or sold-out menu items', async () => {
    const unknown = await placeOrder({ items: [{ menuItemId: 'a0000000-0000-4000-8000-000000000999', quantity: 1 }] });
    expect(unknown.response.status).toBe(400);
    expect(unknown.body.error).toBe('menu_item_missing');

    const soldOut = await placeOrder({ items: [{ menuItemId: MENU.martabakSoldOut, quantity: 1 }] });
    expect(soldOut.response.status).toBe(409);
    expect(soldOut.body.error).toBe('menu_item_sold_out');
  });

  it('creates an order, computes totals server-side and the worker assigns an ETA', async () => {
    const { response, body } = await placeOrder({
      customerName: 'Nadia Putri',
      note: 'No onions',
      items: [
        { menuItemId: MENU.mieAceh, quantity: 2 },
        { menuItemId: MENU.esTeh, quantity: 1 },
      ],
    });
    expect(response.status).toBe(201);
    expect(body.order.orderCode).toMatch(ORDER_CODE_REGEX);
    expect(body.order.status).toBe('received');
    expect(body.order.subtotal).toBe(2 * 18000 + 7000);
    expect(body.order.total).toBe(43000);
    expect(body.order.items).toHaveLength(2);
    expect(body.order.items[0].imageUrl).toMatch(/^\/menu\/.+\.png$/);
    expect(body.order).not.toHaveProperty('customerEmail');
    expect(body.order.queueState).toBe('queued');

    const code = body.order.orderCode;
    const processed = await waitFor(async () => {
      const fresh = await api(`/api/orders/${code.toLowerCase()}`);
      return fresh.body.order?.queueState === 'processed' ? fresh.body.order : null;
    });
    expect(processed.etaMinutes).toBeGreaterThanOrEqual(10);
    expect(processed.etaMinutes).toBeLessThanOrEqual(45);
    expect(processed.estimatedReadyAt).toBeTruthy();
    expect(processed.events.some((event: any) => event.actor === 'worker')).toBe(true);
    expect(processed.events[0].note).toBe('Order placed');
  });

  it('links signed-in orders to the account and lists them at /api/orders/mine', async () => {
    const anonymous = await placeOrder({ customerName: 'Guest Student', items: [{ menuItemId: MENU.esTeh, quantity: 1 }] });
    expect(anonymous.response.status).toBe(201);

    const mine = await placeOrder(
      { customerName: 'Nadia Putri', items: [{ menuItemId: MENU.kopiGayo, quantity: 1 }] },
      customerToken
    );
    expect(mine.response.status).toBe(201);
    const code = mine.body.order.orderCode;

    const list = await api('/api/orders/mine', { headers: { Authorization: `Bearer ${customerToken}` } });
    expect(list.response.status).toBe(200);
    expect(list.body.orders.some((order: any) => order.orderCode === code)).toBe(true);
    expect(list.body.orders.some((order: any) => order.orderCode === anonymous.body.order.orderCode)).toBe(false);

    const anonMine = await api('/api/orders/mine');
    expect(anonMine.response.status).toBe(401);
  });

  it('returns 404 for an unknown order code', async () => {
    const { response, body } = await api('/api/orders/K5-ZZZZ');
    expect(response.status).toBe(404);
    expect(body.error).toBe('order_not_found');
  });
});

describe('staff order workflow', () => {
  it('enforces Received → Preparing → Ready → Completed', async () => {
    const created = await placeOrder({ customerName: 'Budi Santoso', items: [{ menuItemId: MENU.kopiGayo, quantity: 1 }] });
    const code = created.body.order.orderCode;

    const skip = await api(`/api/admin/orders/${code}/status`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status: 'ready' }),
    });
    expect(skip.response.status).toBe(409);
    expect(skip.body.error).toBe('invalid_transition');

    const preparing = await api(`/api/admin/orders/${code}/status`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status: 'preparing' }),
    });
    expect(preparing.response.status).toBe(200);
    expect(preparing.body.order.status).toBe('preparing');
    expect(preparing.body.order.preparingAt).toBeTruthy();

    const ready = await api(`/api/admin/orders/${code}/status`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status: 'ready', note: 'Ready at counter A' }),
    });
    expect(ready.response.status).toBe(200);
    expect(ready.body.order.readyAt).toBeTruthy();
    expect(ready.body.order.events.at(-1).note).toBe('Ready at counter A');

    const completed = await api(`/api/admin/orders/${code}/status`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status: 'completed' }),
    });
    expect(completed.response.status).toBe(200);
    expect(completed.body.order.completedAt).toBeTruthy();

    const again = await api(`/api/admin/orders/${code}/status`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status: 'cancelled' }),
    });
    expect(again.response.status).toBe(409);
  });

  it('cancels a new order and refuses invalid status names', async () => {
    const created = await placeOrder({ customerName: 'Cancel Test', items: [{ menuItemId: MENU.esTeh, quantity: 1 }] });
    const code = created.body.order.orderCode;

    const invalid = await api(`/api/admin/orders/${code}/status`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status: 'eaten' }),
    });
    expect(invalid.response.status).toBe(400);

    const cancelled = await api(`/api/admin/orders/${code}/status`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status: 'cancelled', note: 'Customer left' }),
    });
    expect(cancelled.response.status).toBe(200);
    expect(cancelled.body.order.status).toBe('cancelled');
    expect(cancelled.body.order.cancelledAt).toBeTruthy();
  });
});

describe('menu management, PNG uploads, reports & live updates', () => {
  it('toggles menu availability and blocks sold-out items immediately', async () => {
    const off = await api(`/api/admin/menu/${MENU.kopiGayo}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ isAvailable: false }),
    });
    expect(off.response.status).toBe(200);
    expect(off.body.item.isAvailable).toBe(false);

    const blocked = await placeOrder({ items: [{ menuItemId: MENU.kopiGayo, quantity: 1 }] });
    expect(blocked.response.status).toBe(409);

    const on = await api(`/api/admin/menu/${MENU.kopiGayo}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ isAvailable: true, price: 12500 }),
    });
    expect(on.response.status).toBe(200);
    expect(on.body.item.price).toBe(12500);

    const restored = await api(`/api/admin/menu/${MENU.kopiGayo}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ price: 12000 }),
    });
    expect(restored.body.item.price).toBe(12000);
  });

  it('uploading a PNG requires staff and validates the image', async () => {
    const png = new Uint8Array(PNG_1X1);
    const anonymous = await fetch(`${base}/api/admin/uploads`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/png' },
      body: png,
    });
    expect(anonymous.status).toBe(401);

    const customer = await fetch(`${base}/api/admin/uploads`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/png', Authorization: `Bearer ${customerToken}` },
      body: png,
    });
    expect(customer.status).toBe(403);

    const fake = await fetch(`${base}/api/admin/uploads`, {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'image/png' },
      body: new TextEncoder().encode('this is not a png'),
    });
    expect(fake.status).toBe(400);
    expect((await fake.json()).error).toBe('invalid_image');

    const tooLarge = await fetch(`${base}/api/admin/uploads`, {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'image/png' },
      body: new Uint8Array(Buffer.concat([PNG_1X1, Buffer.alloc(5 * 1024 * 1024)])),
    });
    expect(tooLarge.status).toBe(413);
  });

  it('uploads a PNG, serves it, and creates a menu item using the uploaded image', async () => {
    const upload = await fetch(`${base}/api/admin/uploads`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/png', Authorization: `Bearer ${staffToken}` },
      body: new Uint8Array(PNG_1X1),
    });
    expect(upload.status).toBe(201);
    const uploaded = await upload.json();
    expect(uploaded.upload.url).toMatch(/^\/uploads\/[0-9a-f-]+\.png$/);
    expect(uploaded.upload.mimeType).toBe('image/png');
    expect(uploaded.upload.bytes).toBe(PNG_1X1.length);

    const served = await fetch(`${base}${uploaded.upload.url}`);
    expect(served.status).toBe(200);
    expect(served.headers.get('content-type')).toContain('image/png');

    const created = await api('/api/admin/menu', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        categoryId: MAINS_CATEGORY,
        name: 'Teh Manis Hangat',
        description: 'Comforting hot sweet tea.',
        price: 5000,
        imageUrl: uploaded.upload.url,
        badge: 'New',
        prepMinutes: 2,
      }),
    });
    expect(created.response.status).toBe(201);
    expect(created.body.item.name).toBe('Teh Manis Hangat');
    expect(created.body.item.imageUrl).toBe(uploaded.upload.url);
    expect(created.body.item).not.toHaveProperty('emoji');

    const menu = await api('/api/menu');
    expect(menu.body.items.some((item: any) => item.id === created.body.item.id)).toBe(true);

    const forbidden = await api('/api/admin/menu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Hacked', categoryId: MAINS_CATEGORY, price: 5000 }),
    });
    expect(forbidden.response.status).toBe(401);
  });

  it('returns today’s summary and queue / service status for staff', async () => {
    const summary = await api('/api/admin/summary', { headers: authHeaders() });
    expect(summary.response.status).toBe(200);
    expect(summary.body.summary.totalOrders).toBeGreaterThanOrEqual(8);
    expect(summary.body.summary.revenue).toBeGreaterThan(0);
    expect(summary.body.summary.statusCounts).toHaveProperty('completed');
    expect(summary.body.staff.role).toBe('admin');

    const queue = await waitFor(async () => {
      const fresh = await api('/api/admin/queue', { headers: authHeaders() });
      return fresh.body.queue.processedTotal >= 1 && fresh.body.queue.workerOnline ? fresh.body : null;
    });
    expect(queue.checks.database.ok).toBe(true);
    expect(queue.checks.redis.ok).toBe(true);
    expect(queue.queue.worker.worker).toBe('demo-worker');
  });

  it('exports orders as a CSV download (admin only)', async () => {
    const unauthorised = await api('/api/admin/orders/export.csv');
    expect(unauthorised.response.status).toBe(401);

    const response = await fetch(`${base}/api/admin/orders/export.csv?range=all`, { headers: authHeaders() });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/csv');
    expect(response.headers.get('content-disposition')).toContain('attachment; filename="kantin-orders-all-');
    const text = await response.text();
    expect(text).toContain('Order Code,Created (WIB),Status,Type,Customer,Items');
    expect(text).toContain('K5-7Q2M');
    expect(text).toContain('Nadia Putri');
  });

  it('streams live order updates over Server-Sent Events', async () => {
    const created = await placeOrder({ customerName: 'SSE Tester', items: [{ menuItemId: MENU.esTeh, quantity: 1 }] });
    const code = created.body.order.orderCode;
    const controller = new AbortController();
    try {
      const response = await fetch(`${base}/api/orders/${code}/stream`, { signal: controller.signal });
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain('text/event-stream');
      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      const readUntil = async (needle: string) => {
        const started = Date.now();
        while (!buffer.includes(needle)) {
          if (Date.now() - started > 4000) throw new Error(`Timed out waiting for "${needle}" in SSE stream`);
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
        }
      };
      await readUntil('event: snapshot');
      expect(buffer).toContain(code);

      await api(`/api/admin/orders/${code}/status`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ status: 'preparing' }),
      });
      await readUntil('event: order');
      expect(buffer).toContain('"status":"preparing"');
      await reader.cancel().catch(() => undefined);
    } finally {
      controller.abort();
    }
  });
});
