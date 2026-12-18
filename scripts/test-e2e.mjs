import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

// End-to-end check of the customer app <-> admin dashboard cross-links (section D),
// exercised through the same REST/RPC surface the apps use. Local Supabase only.
// Run: npm run test:e2e   (requires `npx supabase --workdir backend start` + .env.test.local)

const testEnv = resolve('.env.test.local');
if (existsSync(testEnv)) {
  for (const line of readFileSync(testEnv, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
  }
}
const base = process.env.SUPABASE_URL || 'http://127.0.0.1:54321';
const url = new URL(base);
if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname.replace(/^\[|\]$/g, ''))) throw new Error('Refusing to run e2e tests against a non-local Supabase URL.');
const anon = process.env.SUPABASE_ANON_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!anon || !service) throw new Error('Set local SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in .env.test.local from `supabase status -o env`.');

const pass = process.env.TEST_PASSWORD || 'LocalTest-only!42';
const ts = Date.now();
const results = [];
const createdUserIds = [];
const createdOrderIds = [];
let uploadedPath = null;
const snapshots = {};

const test = async (name, fn) => {
  try { await fn(); results.push([name, 'PASS', '']); }
  catch (e) { results.push([name, 'FAIL', String(e?.message || e)]); }
};
const headers = (key, token, extra = {}) => ({ apikey: key, Authorization: `Bearer ${token || key}`, 'Content-Type': 'application/json', ...extra });
async function request(path, { method = 'GET', token, key = anon, body, prefer, raw } = {}) {
  const response = await fetch(`${base}${path}`, { method, headers: headers(key, token, prefer ? { Prefer: prefer } : {}), ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) });
  const text = await response.text();
  let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!response.ok) { const e = new Error(data?.message || data?.error_description || data?.hint || data?.details || JSON.stringify(data) || response.statusText); e.status = response.status; e.data = data; throw e; }
  return { data, response };
}
const rest = (table, query = '', opts = {}) => request(`/rest/v1/${table}${query ? `?${query}` : ''}`, opts);
const rpc = (name, body, token, key = anon) => request(`/rest/v1/rpc/${name}`, { method: 'POST', token, key, body });
const expectReject = async (promise, pattern = /closed|unavailable|permission|denied|required|invalid/i) => {
  try { await promise; } catch (e) { if (pattern.test(e.message) || [401, 403, 404].includes(e.status)) return; throw e; }
  throw new Error('Expected request to be rejected, but it succeeded');
};

async function adminCreate(email, metadata) {
  const { data } = await request('/auth/v1/admin/users', { method: 'POST', key: service, body: { email, password: pass, email_confirm: true, user_metadata: metadata } });
  const user = data.user ?? data;
  createdUserIds.push(user.id);
  return user;
}
const signIn = async (email) => (await request('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: pass } })).data;

const customerMeta = { name: 'E2E', surname: 'Customer', contact_number: '+27110000099', address: '1 E2E Street' };
const adminMeta = { name: 'E2E', surname: 'Admin' };
const emails = { customer: `e2e-customer+${ts}@example.com`, admin: `e2e-admin+${ts}@example.com` };

let customerSession, adminSession, adminId, customerId;
let item, itemGroups, orderId, orderNumber;

try {
  const customerUser = await adminCreate(emails.customer, customerMeta);
  const adminUser = await adminCreate(emails.admin, adminMeta);
  customerId = customerUser.id; adminId = adminUser.id;
  customerSession = await signIn(emails.customer);
  adminSession = await signIn(emails.admin);
  await rest('profiles', `id=eq.${adminId}`, { method: 'PATCH', key: service, body: { role: 'admin' }, prefer: 'return=minimal' });

  // Snapshot mutable rows so every test restores them.
  const restInfo = (await rest('restaurant_info', 'select=*&limit=1', { key: service })).data[0];
  snapshots.restaurant = restInfo;
  snapshots.deliveryFee = Number(restInfo.delivery_fee);

  // Pick a real menu item and build a valid option selection for it.
  item = (await rest('food_items', 'select=id,name,price,is_available&is_available=eq.true&limit=1', { key: service })).data[0];
  if (!item) throw new Error('No available food item found — run the seed first.');
  itemGroups = (await rest('food_option_groups', `select=*&food_item_id=eq.${item.id}&order=sort_order.asc`, { key: service })).data;
  const allOptions = (await rest('food_options', `select=id,group_id,price,is_available&is_available=eq.true`, { key: service })).data;
  const chosenOptions = [];
  for (const group of itemGroups) {
    const needed = group.required ? Math.max(1, group.min_select) : group.min_select;
    const picks = allOptions.filter((o) => o.group_id === group.id).slice(0, needed).map((o) => o.id);
    if (picks.length < needed) throw new Error(`Item ${item.name} group "${group.name}" lacks enough options.`);
    chosenOptions.push(...picks);
  }
  const placeOrder = (key, fulfillment = 'pickup') => rpc('place_order', {
    p_items: [{ food_item_id: item.id, quantity: 1, options: chosenOptions }],
    p_idempotency_key: key,
    p_fulfillment_type: fulfillment,
    p_delivery_address: fulfillment === 'delivery' ? { address: '1 E2E Street' } : {},
    p_notes: '',
  }, customerSession.access_token);

  // D1 — admin edits a food item/price; customer sees it.
  await test('D1 admin price edit reaches customer menu', async () => {
    const newPrice = Number(item.price) + 7.5;
    await rest('food_items', `id=eq.${item.id}`, { method: 'PATCH', key: service, body: { price: newPrice }, prefer: 'return=minimal' });
    try {
      const { data } = await rest('food_items', `id=eq.${item.id}&select=price`, {});
      if (Number(data[0]?.price) !== newPrice) throw new Error(`Customer read price ${data[0]?.price}, expected ${newPrice}`);
    } finally {
      await rest('food_items', `id=eq.${item.id}`, { method: 'PATCH', key: service, body: { price: item.price }, prefer: 'return=minimal' });
    }
  });

  // D2 — admin marks unavailable; customer still sees it (sold-out) and order is rejected.
  await test('D2 unavailable item visible to customer but rejected by place_order', async () => {
    await rest('food_items', `id=eq.${item.id}`, { method: 'PATCH', key: service, body: { is_available: false }, prefer: 'return=minimal' });
    try {
      const { data } = await rest('food_items', `id=eq.${item.id}&select=is_available`, {});
      if (data.length !== 1 || data[0].is_available !== false) throw new Error('Customer cannot see the sold-out item');
      await expectReject(placeOrder(`e2e-unavail-${ts}`), /unavailable/i);
    } finally {
      await rest('food_items', `id=eq.${item.id}`, { method: 'PATCH', key: service, body: { is_available: true }, prefer: 'return=minimal' });
    }
  });

  // D3 — admin closes restaurant; customer still reads info (is_open=false) and order is rejected.
  await test('D3 closed restaurant readable but checkout rejected', async () => {
    await rest('restaurant_info', '', { method: 'PATCH', key: service, body: { is_open: false }, prefer: 'return=minimal' });
    try {
      const { data } = await rest('restaurant_info', 'select=is_open,delivery_fee&limit=1', {});
      if (!data.length || data[0].is_open !== false) throw new Error('Customer cannot read restaurant info while closed');
      await expectReject(placeOrder(`e2e-closed-${ts}`), /closed/i);
    } finally {
      await rest('restaurant_info', '', { method: 'PATCH', key: service, body: { is_open: snapshots.restaurant.is_open }, prefer: 'return=minimal' });
    }
  });

  // D4 — admin updates delivery fee; server-side total uses it.
  await test('D4 delivery fee change reflected in order total', async () => {
    const newFee = snapshots.deliveryFee + 5;
    await rest('restaurant_info', '', { method: 'PATCH', key: service, body: { delivery_fee: newFee }, prefer: 'return=minimal' });
    try {
      const { data } = await placeOrder(`e2e-fee-${ts}`, 'delivery');
      createdOrderIds.push(data.order_id);
      if (Number(data.delivery_fee) !== newFee) throw new Error(`delivery_fee ${data.delivery_fee}, expected ${newFee}`);
      const expected = Number(data.subtotal) + newFee;
      if (Number(data.total) !== expected) throw new Error(`total ${data.total}, expected ${expected}`);
    } finally {
      await rest('restaurant_info', '', { method: 'PATCH', key: service, body: { delivery_fee: snapshots.deliveryFee }, prefer: 'return=minimal' });
    }
  });

  // D5 — admin uploads an image to storage; customer reads it publicly.
  await test('D5 admin image upload visible to customer', async () => {
    // 1x1 transparent PNG
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    uploadedPath = `e2e-${ts}.png`;
    const upload = await fetch(`${base}/storage/v1/object/menu-images/${uploadedPath}`, {
      method: 'POST',
      headers: { apikey: service, Authorization: `Bearer ${adminSession.access_token}`, 'Content-Type': 'image/png', 'x-upsert': 'false' },
      body: png,
    });
    if (!upload.ok) throw new Error(`Upload failed (${upload.status}): ${await upload.text()}`);
    const publicUrl = `${base}/storage/v1/object/public/menu-images/${uploadedPath}`;
    const view = await fetch(publicUrl);
    if (!view.ok) throw new Error(`Public image read failed (${view.status})`);
  });

  // D6 — customer places order; admin sees snapshot, items, options, total, payment status.
  await test('D6 paid order appears correctly in admin order list', async () => {
    const { data: placed } = await placeOrder(`e2e-order-${ts}`);
    orderId = placed.order_id; orderNumber = placed.order_number;
    createdOrderIds.push(orderId);
    // Mark paid the way the payment edge function does (service role only).
    const tx = (await rest('payment_transactions', `order_id=eq.${orderId}&select=amount,currency`, { key: service })).data[0];
    await rpc('mark_order_payment', { p_order_id: orderId, p_provider_reference: `e2e-ref-${ts}`, p_status: 'succeeded', p_amount: Number(tx.amount), p_currency: tx.currency }, null, service);
    const { data: adminOrders } = await rest('orders', `id=eq.${orderId}&select=*,order_items(*),payment_status`, { token: adminSession.access_token });
    const order = adminOrders[0];
    if (!order) throw new Error('Admin cannot see the new order');
    if (order.customer_id !== customerId || !order.customer_name || !order.customer_email) throw new Error('Customer snapshot missing');
    if (!order.order_items?.length || !order.order_items[0].options_snapshot?.length) throw new Error('Items/options snapshot missing');
    if (Number(order.total) !== Number(placed.total)) throw new Error('Admin total mismatch');
    if (order.payment_status !== 'succeeded') throw new Error(`payment_status ${order.payment_status}, expected succeeded`);
  });

  // D7 — admin changes status; customer sees it in their orders.
  await test('D7 admin status change visible to customer', async () => {
    await rpc('admin_update_order_status', { p_order_id: orderId, p_status: 'preparing' }, adminSession.access_token);
    const { data } = await rest('orders', `id=eq.${orderId}&select=status,payment_status`, { token: customerSession.access_token });
    if (data[0]?.status !== 'preparing') throw new Error(`Customer sees status ${data[0]?.status}, expected preparing`);
  });

  // D8 — analytics include the new paid order.
  await test('D8 analytics include the new order', async () => {
    const { data } = await rpc('admin_analytics_summary', { p_days: 1 }, adminSession.access_token);
    const summary = Array.isArray(data) ? data[0] : data;
    if (!summary || Number(summary.paid_order_count) < 1) throw new Error('Analytics summary does not count the paid order');
    const { data: sales } = await rpc('admin_sales_per_day', { p_days: 1 }, adminSession.access_token);
    if (!sales?.some((row) => Number(row.revenue) > 0)) throw new Error('Daily revenue does not include the paid order');
  });
} finally {
  // Cleanup: restore nothing was left mutated (each test restored inline), remove created rows.
  for (const id of createdOrderIds) {
    await rest('orders', `id=eq.${id}`, { method: 'DELETE', key: service }).catch(() => {});
  }
  if (uploadedPath) {
    await request(`/storage/v1/object/menu-images/${uploadedPath}`, { method: 'DELETE', key: service }).catch(() => {});
  }
  for (const id of createdUserIds) {
    await request(`/auth/v1/admin/users/${id}`, { method: 'DELETE', key: service }).catch(() => {});
  }
  if (snapshots.restaurant) {
    await rest('restaurant_info', '', { method: 'PATCH', key: service, body: { is_open: snapshots.restaurant.is_open, delivery_fee: snapshots.deliveryFee }, prefer: 'return=minimal' }).catch(() => {});
  }
}

let failed = 0;
for (const [name, status, detail] of results) {
  console.log(`${status === 'PASS' ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (status !== 'PASS') failed += 1;
}
console.log(`\n${results.length - failed}/${results.length} e2e checks passed.`);
process.exit(failed ? 1 : 0);
