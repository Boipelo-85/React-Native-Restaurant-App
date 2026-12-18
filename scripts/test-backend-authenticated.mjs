import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { provisionAdmin } from './create-admin.mjs';

// Only load this deliberately named local test file. Never load .env or production keys here.
const testEnv = resolve('.env.test.local');
if (existsSync(testEnv)) {
  for (const line of readFileSync(testEnv, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
  }
}
const base = process.env.SUPABASE_URL || 'http://127.0.0.1:54321';
const url = new URL(base);
if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname.replace(/^\[|\]$/g, ''))) throw new Error('Refusing to run backend tests against a non-local Supabase URL.');
const anon = process.env.SUPABASE_ANON_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!anon || !service) throw new Error('Set local SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in .env.test.local from `supabase status -o env`.');
const pass = process.env.TEST_PASSWORD || 'LocalTest-only!42';
const ts = Date.now();
const results = [];
const created = [];
const test = async (name, fn) => {
  try { await fn(); results.push([name, 'PASS', '']); }
  catch (e) { results.push([name, 'FAIL', String(e?.message || e)]); }
};
const authHeaders = (key, token) => ({ apikey: key, Authorization: `Bearer ${token || key}`, 'Content-Type': 'application/json' });
async function request(path, { method = 'GET', token, key = anon, body, prefer } = {}) {
  const response = await fetch(`${base}${path}`, { method, headers: { ...authHeaders(key, token), ...(prefer ? { Prefer: prefer } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const text = await response.text(); let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!response.ok) { const e = new Error(data?.message || data?.error_description || data?.hint || data?.details || JSON.stringify(data) || response.statusText); e.status = response.status; e.data = data; throw e; }
  return { data, response };
}
async function adminCreate(email, metadata = {}) {
  const { data } = await request('/auth/v1/admin/users', { method: 'POST', key: service, body: { email, password: pass, email_confirm: true, user_metadata: metadata } });
  const user=data.user??data; if(!user?.id)throw new Error('Local Auth Admin API did not return a user ID'); created.push(user.id); return user;
}
async function signup(email, metadata, { bodyRole = false, queryRole = false } = {}) {
  const body = { email, password: pass, data: metadata };
  if (bodyRole) body.role = 'admin';
  const { data } = await request(`/auth/v1/signup${queryRole ? '?role=admin' : ''}`, { method: 'POST', body });
  if (data.user?.id) created.push(data.user.id);
  return data;
}
async function signIn(email) { const { data } = await request('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: pass } }); return data; }
const rest = (table, query = '', opts = {}) => request(`/rest/v1/${table}${query ? `?${query}` : ''}`, opts);
const rpc = (name, body, token, key = anon) => request(`/rest/v1/rpc/${name}`, { method: 'POST', token, key, body });
const expectReject = async (promise, pattern = /permission|denied|not found|invalid|must|unavailable|closed|cancel|match|sign in|required|order/i) => {
  try { await promise; } catch (e) { if (pattern.test(e.message) || [401, 403, 404].includes(e.status)) return; throw e; }
  throw new Error('Expected request to be rejected or make no change, but it succeeded');
};
const metaA = { name: 'Test', surname: 'CustomerA', contact_number: '+27110000001', address: '1 Local Test Street' };
const metaB = { name: 'Test', surname: 'CustomerB', contact_number: '+27110000002', address: '2 Local Test Street' };
const emails = { a: `test-a+${ts}@example.com`, b: `test-b+${ts}@example.com`, admin: `test-admin+${ts}@example.com` };
let a, b, adminSession, orderA, orderB, cardB, restaurantSnapshot;

try {
  const userA = await adminCreate(emails.a, metaA); const userB = await adminCreate(emails.b, metaB);
  const adminClient = createClient(base, service, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
  });
  const provisionedAdmin = await provisionAdmin(adminClient, {
    email: emails.admin,
    password: pass,
    name: 'Test',
    surname: 'Admin',
  });
  const repeatedProvision = await provisionAdmin(adminClient, {
    email: emails.admin,
    name: 'Test',
    surname: 'Admin',
  });
  const userAdmin = { id: provisionedAdmin.userId };
  if (!created.includes(userAdmin.id)) created.push(userAdmin.id);
  await test('Admin provisioner creates an account and is idempotent', async () => {
    if (!provisionedAdmin.created || repeatedProvision.created || repeatedProvision.userId !== userAdmin.id) {
      throw new Error('Second provisioning run did not reuse the existing Auth account');
    }
  });
  a = await signIn(emails.a); b = await signIn(emails.b);
  adminSession = await signIn(emails.admin);
  await test('Provisioned account is recognized as admin after sign-in', async () => {
    const { data } = await rest('profiles', `id=eq.${userAdmin.id}&select=role`, { token: adminSession.access_token });
    if (data[0]?.role !== 'admin') throw new Error('Provisioned account did not resolve the admin role');
  });
  restaurantSnapshot=(await rest('restaurant_info','select=id,name,description,is_open',{key:service})).data[0];

  await test('1 Signup metadata creates profile fields', async () => {
    const signupResult = await signup(`signup-profile+${ts}@example.com`, metaA); const u=signupResult.user; const { data } = await rest('profiles', `id=eq.${u.id}&select=name,surname,contact_number,address`, { token: signupResult.session.access_token });
    const p = data[0]; if (!p || p.name !== metaA.name || p.surname !== metaA.surname || p.contact_number !== metaA.contact_number || p.address !== metaA.address) throw new Error('Profile trigger did not copy all four metadata values');
  });
  await test('2 Signup cannot assign admin role from metadata', async () => {
    const signupResult = await signup(`signup-role+${ts}@example.com`, { ...metaA, role: 'admin' }); const { data } = await rest('profiles', `id=eq.${signupResult.user.id}&select=role`, { token: signupResult.session.access_token }); if (data[0]?.role !== 'customer') throw new Error(`Expected customer, got ${data[0]?.role}`);
  });
  await test('Signup request body and URL role fields cannot grant admin', async () => {
    for (const [index, options] of [{ bodyRole: true }, { queryRole: true }].entries()) {
      try {
        const signupResult = await signup(`signup-untrusted-role-${index}+${ts}@example.com`, metaA, options);
        const { data } = await rest('profiles', `id=eq.${signupResult.user.id}&select=role`, { token: signupResult.session.access_token });
        if (data[0]?.role !== 'customer') throw new Error(`Signup input ${index} assigned ${data[0]?.role}`);
      } catch (error) {
        if (![400, 422].includes(error.status)) throw error;
      }
    }
  });
  await test('3 User updates own profile fields', async () => {
    const patch = { name: 'A Updated', surname: 'Surname', contact_number: '+27119990000', address: 'Updated address' };
    await rest('profiles', `id=eq.${userA.id}`, { method: 'PATCH', token: a.access_token, body: patch, prefer: 'return=minimal' });
    const { data } = await rest('profiles', `id=eq.${userA.id}&select=name,surname,contact_number,address`, { token: a.access_token }); if (data[0]?.name !== patch.name || data[0]?.surname !== patch.surname || data[0]?.contact_number !== patch.contact_number || data[0]?.address !== patch.address) throw new Error('Not all four profile fields were updated');
  });
  await test('4 User cannot change own role', async () => { await expectReject(rest('profiles', `id=eq.${userA.id}`, { method: 'PATCH', token: a.access_token, body: { role: 'admin' }, prefer: 'return=representation' })); const { data } = await rest('profiles', `id=eq.${userA.id}&select=role`, { token: a.access_token }); if (data[0].role !== 'customer') throw new Error('Role changed'); });
  await test('5 User cannot read or update another profile', async () => { const r = await rest('profiles', `id=eq.${userB.id}&select=id`, { token: a.access_token }); if (r.data.length) throw new Error('Other profile was visible'); await rest('profiles', `id=eq.${userB.id}`, { method: 'PATCH', token: a.access_token, body: { address: 'Tampered' }, prefer: 'return=representation' }); const bProfile = await rest('profiles', `id=eq.${userB.id}&select=address`, { key: service }); if (bProfile.data[0].address !== metaB.address) throw new Error('Other profile was updated'); });

  let cardA1, cardA2;
  await test('6 Card storage is token-only and masked', async () => { const { data } = await rest('payment_methods', '', { method: 'POST', key: service, body: { user_id: userA.id, brand: 'visa', last4: '4242', expiry_month: 12, expiry_year: 2030, provider_token: 'local_fake_authorization', is_default: true }, prefer: 'return=representation' }); cardA1 = data[0]; const visible = await rest('payment_methods', `id=eq.${cardA1.id}&select=*`, { token: a.access_token }); if (!visible.data[0] || /number|cvv|cvc|pan/i.test(Object.keys(visible.data[0]).join(','))) throw new Error('Card full number/CVV column is exposed'); await expectReject(rest('payment_methods', `id=eq.${cardA1.id}&select=provider_token`, { token: a.access_token })); await expectReject(rest('payment_methods','',{method:'POST',token:a.access_token,body:{user_id:userA.id,brand:'visa',last4:'9999',expiry_month:1,expiry_year:2033,provider_token:'client-forged-token'},prefer:'return=minimal'})); });
  await test('7 Only one default card per user', async () => { const { data } = await rest('payment_methods', '', { method: 'POST', key: service, body: { user_id: userA.id, brand: 'mastercard', last4: '4444', expiry_month: 1, expiry_year: 2031, provider_token: 'local_fake_authorization_2', is_default: false }, prefer: 'return=representation' }); cardA2 = data[0]; await rpc('set_default_payment_method', { p_payment_method_id: cardA2.id }, a.access_token); const cards = await rest('payment_methods', `user_id=eq.${userA.id}&select=id,is_default`, { token: a.access_token }); if (cards.data.filter(x => x.is_default).length !== 1 || !cards.data.find(x => x.id === cardA2.id)?.is_default) throw new Error('Default card invariant failed'); });
  await test('8 User cannot read, update or delete another user card', async () => { const { data } = await rest('payment_methods', '', { method: 'POST', key: service, body: { user_id: userB.id, brand: 'visa', last4: '1111', expiry_month: 5, expiry_year: 2032, provider_token: 'fake_b_token' }, prefer: 'return=representation' }); cardB = data[0]; const r = await rest('payment_methods', `id=eq.${cardB.id}&select=id`, { token: a.access_token }); if (r.data.length) throw new Error('Other card visible'); await rest('payment_methods', `id=eq.${cardB.id}`, { method: 'PATCH', token: a.access_token, body: { is_default: true }, prefer: 'return=representation' }); await rest('payment_methods', `id=eq.${cardB.id}`, { method: 'DELETE', token: a.access_token }); const verify = await rest('payment_methods', `id=eq.${cardB.id}&select=id`, { key: service }); if (!verify.data.length) throw new Error('Other card was changed/deleted'); });
  await test('8b User can delete their own saved card', async () => { await rest('payment_methods',`id=eq.${cardA1.id}`,{method:'DELETE',token:a.access_token});const check=await rest('payment_methods',`id=eq.${cardA1.id}&select=id`,{key:service});if(check.data.length)throw new Error('Own card was not deleted'); });

  const itemBurger = '20000000-0000-4000-8000-000000000001', cheese = '40000000-0000-4000-8000-000000000004', chips = '40000000-0000-4000-8000-000000000001';
  const place = (token, key, items = [{ food_item_id: itemBurger, quantity: 1, options: [cheese] }], fulfillment = 'pickup') => rpc('place_order', { p_items: items, p_idempotency_key: key, p_fulfillment_type: fulfillment, p_delivery_address: { address: 'Local test address' }, p_notes: '' }, token);
  await test('9 Trusted checkout snapshots authenticated customer identity', async () => { const { data } = await place(a.access_token, `key-${ts}-a`); orderA = data.order_id; const q = await rest('orders', `id=eq.${orderA}&select=customer_id,customer_name,surname_snapshot,customer_phone`, { key: service }); const row = q.data[0]; if (row.customer_id !== userA.id || row.customer_name !== 'A Updated' || row.surname_snapshot !== 'Surname' || row.customer_phone !== '+27119990000') throw new Error('Checkout customer snapshot did not match User A'); });
  await test('9b Guest checkout is rejected with sign-in message', async () => expectReject(rpc('place_order',{p_items:[{food_item_id:itemBurger,quantity:1,options:[]}],p_idempotency_key:`guest-${ts}`},null),/please sign in/i));
  await test('10 Idempotency key returns same order', async () => { const key = `same-${ts}`; const first = await place(a.access_token, key); const second = await place(a.access_token, key); if (first.data.order_id !== second.data.order_id || second.data.duplicate !== true) throw new Error('Same key did not return existing order'); const rows = await rest('orders', `id=eq.${first.data.order_id}&select=id`, { token: a.access_token }); if (rows.data.length !== 1) throw new Error('Duplicate order created'); });
  await test('11a Checkout rejects more than two sides', async () => expectReject(place(a.access_token, `too-many-${ts}`, [{ food_item_id: itemBurger, quantity: 1, options: [chips, '40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003'] }])));
  await test('11b Checkout rejects a missing required option', async () => expectReject(place(a.access_token, `missing-${ts}`, [{ food_item_id: '20000000-0000-4000-8000-000000000004', quantity: 1, options: [] }])));
  await test('11c Checkout rejects unavailable item', async () => { const id='20000000-0000-4000-8000-000000000015'; await rest('food_items', `id=eq.${id}`, { method:'PATCH',key:service,body:{is_available:false},prefer:'return=minimal' }); try { await expectReject(place(a.access_token,`unavail-${ts}`,[{food_item_id:id,quantity:1,options:[]} ])); } finally { await rest('food_items',`id=eq.${id}`,{method:'PATCH',key:service,body:{is_available:true},prefer:'return=minimal'}); } });
  await test('11d Checkout rejects quantity zero or excessive', async () => { await expectReject(place(a.access_token, `zero-${ts}`, [{ food_item_id: itemBurger, quantity: 0, options: [] }])); await expectReject(place(a.access_token, `99-${ts}`, [{ food_item_id: itemBurger, quantity: 99, options: [] }])); });
  await test('11e Checkout rejects option belonging to another item', async () => expectReject(place(a.access_token, `cross-option-${ts}`, [{ food_item_id: itemBurger, quantity: 1, options: ['40000000-0000-4000-8000-000000000006'] }])));
  await test('12 Server calculates item, option and delivery prices', async () => { const { data } = await place(a.access_token, `calc-${ts}`, [{ food_item_id: itemBurger, quantity: 1, options: [cheese] }], 'delivery'); if (Number(data.subtotal)!==101 || Number(data.delivery_fee)!==25 || Number(data.total)!==126 || data.currency!=='ZAR') throw new Error(`Expected R101 + R25 = R126 ZAR, got ${JSON.stringify(data)}`); });
  await test('13 Closed restaurant rejects checkout and is restored', async () => { await rest('restaurant_info', '', { method:'PATCH',key:service,body:{is_open:false},prefer:'return=minimal' }); try { await expectReject(place(a.access_token,`closed-${ts}`),/closed/i); } finally { await rest('restaurant_info','',{method:'PATCH',key:service,body:{is_open:restaurantSnapshot.is_open},prefer:'return=minimal'}); } });
  await test('14 Customers cannot read another user orders or items', async () => { const { data } = await place(b.access_token, `user-b-${ts}`); orderB=data.order_id; const r=await rest('orders',`id=eq.${orderB}&select=id`,{token:a.access_token}); if(r.data.length) throw new Error('Other order visible'); const oi=await rest('order_items',`order_id=eq.${orderB}&select=id`,{token:a.access_token});if(oi.data.length)throw new Error('Other order items visible'); });
  await test('15 Customer cannot insert order/items or update own status/payment', async () => { await expectReject(rest('orders','',{method:'POST',token:a.access_token,body:{customer_id:userA.id,total:1,subtotal:1},prefer:'return=minimal'})); await expectReject(rest('order_items','',{method:'POST',token:a.access_token,body:{order_id:orderA,item_name:'tamper',quantity:1,unit_price:1},prefer:'return=minimal'})); await expectReject(rest('orders',`id=eq.${orderA}`,{method:'PATCH',token:a.access_token,body:{status:'cancelled',payment_status:'succeeded'},prefer:'return=minimal'})); });
  await test('16 Customer cannot call admin order status RPC', async () => expectReject(rpc('admin_update_order_status',{p_order_id:orderA,p_status:'preparing'},a.access_token)));
  await test('17 Customer cannot call payment marking RPC', async () => expectReject(rpc('mark_order_payment',{p_order_id:orderA,p_provider_reference:'fake',p_status:'succeeded',p_amount:1,p_currency:'ZAR'},a.access_token)));
  await test('17 Normal user cannot write catalog or restaurant details', async () => { await expectReject(rest('food_items','',{method:'POST',token:a.access_token,body:{name:'Nope',price:1},prefer:'return=minimal'})); await expectReject(rest('categories','',{method:'POST',token:a.access_token,body:{name:`Nope-${ts}`},prefer:'return=minimal'})); await rest('restaurant_info',`id=eq.${restaurantSnapshot.id}`,{method:'PATCH',token:a.access_token,body:{name:'Tampered'},prefer:'return=minimal'}); const verify=await rest('restaurant_info',`id=eq.${restaurantSnapshot.id}&select=name`,{key:service});if(verify.data[0]?.name!==restaurantSnapshot.name)throw new Error('Normal user changed restaurant details'); });
  await test('18 Admin can CRUD food item and update restaurant details', async () => { const {data}=await rest('food_items','',{method:'POST',token:adminSession.access_token,body:{name:`Admin Test ${ts}`,price:10},prefer:'return=representation'}); const id=data[0].id; await rest('food_items',`id=eq.${id}`,{method:'PATCH',token:adminSession.access_token,body:{price:12},prefer:'return=minimal'}); await rest('food_items',`id=eq.${id}`,{method:'DELETE',token:adminSession.access_token}); await rest('restaurant_info','',{method:'PATCH',token:adminSession.access_token,body:{description:`Updated ${ts}`},prefer:'return=minimal'}); });
  await test('19 Admin reads all orders and safely advances order status', async () => { const all=await rest('orders',`id=eq.${orderA}&select=id`,{token:adminSession.access_token}); if(!all.data.length)throw new Error('Admin cannot read order'); await rpc('admin_update_order_status',{p_order_id:orderA,p_status:'preparing'},adminSession.access_token); });
  await test('20 Admin cannot change order total or items directly', async () => { await expectReject(rest('orders',`id=eq.${orderA}`,{method:'PATCH',token:adminSession.access_token,body:{total:0},prefer:'return=minimal'})); await expectReject(rest('order_items',`order_id=eq.${orderA}`,{method:'PATCH',token:adminSession.access_token,body:{quantity:99},prefer:'return=minimal'})); });
  await test('21a All analytics return rows to admin', async () => { const tx=(await rest('payment_transactions',`order_id=eq.${orderB}&select=amount,currency`,{key:service})).data[0];await rpc('mark_order_payment',{p_order_id:orderB,p_provider_reference:`fixture-paid-${ts}`,p_status:'succeeded',p_amount:Number(tx.amount),p_currency:tx.currency},service,service);const calls=[['admin_sales_per_day',{p_days:7}],['admin_orders_per_day',{p_days:7}],['admin_best_selling_items',{p_days:30,p_limit:10}],['admin_revenue_by_category',{p_days:30}],['admin_orders_by_status',{}]];for(const [name,args]of calls){const {data}=await rpc(name,args,adminSession.access_token);if(!Array.isArray(data)||!data.length)throw new Error(`${name} returned no rows for admin`);} });
  await test('21b All analytics return no rows to a customer', async () => { const calls=[['admin_sales_per_day',{p_days:7}],['admin_orders_per_day',{p_days:7}],['admin_best_selling_items',{p_days:30,p_limit:10}],['admin_revenue_by_category',{p_days:30}],['admin_orders_by_status',{}]];for(const [name,args]of calls){const {data}=await rpc(name,args,a.access_token);if(!Array.isArray(data)||data.length)throw new Error(`${name} leaked analytics rows`);} });
  await test('Extra: allowed order flow and invalid transition rejected', async () => { const next=await rpc('admin_update_order_status',{p_order_id:orderA,p_status:'out_for_delivery'},adminSession.access_token); await rpc('admin_update_order_status',{p_order_id:orderA,p_status:'completed'},adminSession.access_token); await expectReject(rpc('admin_update_order_status',{p_order_id:orderA,p_status:'preparing'},adminSession.access_token)); void next; });
  await test('Extra: customer can cancel own pending unpaid order only', async () => { const {data}=await place(b.access_token,`cancel-${ts}`); await rpc('cancel_my_order',{p_order_id:data.order_id},b.access_token); const row=await rest('orders',`id=eq.${data.order_id}&select=status`,{key:service}); if(row.data[0]?.status!=='cancelled')throw new Error('Pending order not cancelled'); await expectReject(rpc('cancel_my_order',{p_order_id:data.order_id},b.access_token)); });
  await test('Extra: signed webhook rejects bad signature', async () => { const r=await fetch(`${base}/functions/v1/paystack-webhook`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'charge.success',data:{reference:'fake'}})});if(r.status!==401)throw new Error(`Expected 401, got ${r.status}`); });
  await test('Extra: wrong webhook amount cannot mark order paid', async () => { const secret=process.env.PAYSTACK_WEBHOOK_SECRET;if(!secret)throw new Error('Set a fake local PAYSTACK_WEBHOOK_SECRET in .env.test.local');const ref=`wrong-amount-${ts}`;await rest('payment_transactions',`order_id=eq.${orderA}`,{method:'PATCH',key:service,body:{provider_reference:ref},prefer:'return=minimal'});const raw=JSON.stringify({event:'charge.success',data:{id:`wrong-${ts}`,reference:ref,amount:1,currency:'ZAR'}});const time=Math.floor(Date.now()/1000);const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-512'},false,['sign']);const sig=[...new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`${time}.${raw}`)))].map(x=>x.toString(16).padStart(2,'0')).join('');const res=await fetch(`${base}/functions/v1/paystack-webhook`,{method:'POST',headers:{'Content-Type':'application/json','Paystack-Signature':`t=${time},v1=whk_local:${sig}`},body:raw});if(res.status!==400)throw new Error(`Expected amount mismatch 400, got ${res.status}`);const order=await rest('orders',`id=eq.${orderA}&select=payment_status`,{key:service});if(order.data[0]?.payment_status!=='pending')throw new Error('Wrong amount changed payment status'); });
  await test('Extra: payment marking rejects mismatched database amount', async () => expectReject(rpc('mark_order_payment',{p_order_id:orderA,p_provider_reference:'wrong-amount',p_status:'succeeded',p_amount:0.01,p_currency:'ZAR'},service,service),/match|payment|amount/i));
  await test('Extra: demoted admin loses role and admin endpoint access', async () => {
    await rest('profiles', `id=eq.${userAdmin.id}`, { method: 'PATCH', key: service, body: { role: 'customer' }, prefer: 'return=minimal' });
    const { data } = await rest('profiles', `id=eq.${userAdmin.id}&select=role`, { token: adminSession.access_token });
    if (data[0]?.role !== 'customer') throw new Error('Demoted role was not visible on the next role read');
    await expectReject(rpc('admin_update_order_status', { p_order_id: orderA, p_status: 'ready' }, adminSession.access_token));
  });
  await test('Extra: duplicate signed webhook is idempotent', async () => { const secret=process.env.PAYSTACK_WEBHOOK_SECRET; if(!secret)throw new Error('Set a fake local PAYSTACK_WEBHOOK_SECRET in .env.test.local to test signed event replay'); const ref=`event-${ts}`; await rest('payment_transactions',`order_id=eq.${orderB}`,{method:'PATCH',key:service,body:{provider_reference:ref},prefer:'return=minimal'}); const raw=JSON.stringify({event:'subscription.create',data:{id:`evt-${ts}`,reference:ref}}); const time=Math.floor(Date.now()/1000); const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-512'},false,['sign']); const sig=[...new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`${time}.${raw}`)))].map(x=>x.toString(16).padStart(2,'0')).join(''); const call=()=>fetch(`${base}/functions/v1/paystack-webhook`,{method:'POST',headers:{'Content-Type':'application/json','Paystack-Signature':`t=${time},v1=whk_local:${sig}`},body:raw}); const first=await call();if(!first.ok)throw new Error(`First webhook returned ${first.status}`);const second=await call();const result=await second.json();if(!second.ok||!result.duplicate)throw new Error('Duplicate webhook was not acknowledged as duplicate'); });
  await test('Extra: cannot initialize payment using another user card', async () => { if(!cardB)throw new Error('Prerequisite card not available');const fresh=await place(a.access_token,`foreign-card-${ts}`);const r=await fetch(`${base}/functions/v1/paystack-initialize`,{method:'POST',headers:{...authHeaders(anon,a.access_token)},body:JSON.stringify({order_id:fresh.data.order_id,payment_method_id:cardB.id})});if(r.status!==404)throw new Error(`Expected foreign card rejection 404, got ${r.status}`); });
  await test('22 Signed-out client has no access and cannot checkout', async () => { await request('/auth/v1/logout',{method:'POST',token:a.access_token}); for(const table of ['profiles','payment_methods','orders']) await expectReject(rest(table,'select=*',{token:null})); await expectReject(place(null,`signedout-${ts}`),/please sign in/i); });
} catch (e) {
  results.push(['Suite setup', 'FAIL', String(e?.message || e)]);
} finally {
  if(restaurantSnapshot){try{await rest('restaurant_info',`id=eq.${restaurantSnapshot.id}`,{method:'PATCH',key:service,body:{name:restaurantSnapshot.name,description:restaurantSnapshot.description,is_open:restaurantSnapshot.is_open},prefer:'return=minimal'});}catch{}}
  // Remove dependent rows first; account deletion itself preserves order snapshots via ON DELETE SET NULL.
  for (const id of created) {
    try { await request(`/rest/v1/payment_methods?user_id=eq.${id}`, { method:'DELETE', key:service }); } catch {}
    try { await request(`/rest/v1/orders?customer_id=eq.${id}`, { method:'DELETE', key:service }); } catch {}
    try { await request(`/auth/v1/admin/users/${id}`, { method:'DELETE', key:service }); } catch {}
  }
}
console.log('\n| Test | Result | Reason |\n|---|---|---|');
for (const [name, status, reason] of results) console.log(`| ${name} | ${status} | ${reason.replaceAll('|','\\|')} |`);
const passed=results.filter(x=>x[1]==='PASS').length, failed=results.filter(x=>x[1]==='FAIL').length;
console.log(`\nSummary: ${passed} PASS, ${failed} FAIL.`);
if (failed) process.exitCode=1;
