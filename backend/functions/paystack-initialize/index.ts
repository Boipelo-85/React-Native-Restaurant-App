import { admin, json, cors, paystack, userFromRequest } from '../_shared/paystack.ts';
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const user = await userFromRequest(req); if (!user) return json({ error: 'Please sign in' }, 401);
    const { order_id, payment_method_id, idempotency_key } = await req.json();
    const db = admin();
    const { data: order, error } = await db.from('orders').select('id,total,currency,payment_status,status,customer_id,customer_email').eq('id', order_id).eq('customer_id', user.id).single();
    if (error || !order) return json({ error: 'Order not found' }, 404);
    if (order.payment_status !== 'pending' || order.status !== 'pending') return json({ error: 'Order is not awaiting payment' }, 409);
    if (!Number.isFinite(Number(order.total)) || Number(order.total) <= 0) return json({ error: 'Invalid order total' }, 400);
    const existing = await db.from('payment_transactions').select('id,provider_reference,authorization_url,access_code').eq('order_id', order_id).maybeSingle();
    if (payment_method_id) {
      const { data: method } = await db.from('payment_methods').select('provider_token').eq('id', payment_method_id).eq('user_id', user.id).single();
      if (!method) return json({ error: 'Payment method not found' }, 404);
      const charge = await paystack('transaction/charge', { email: order.customer_email || user.email, amount: Math.round(Number(order.total) * 100), currency: order.currency, authorization_code: method.provider_token, reference: idempotency_key || crypto.randomUUID() });
      const { error: chargeUpdateError } = await db.from('payment_transactions').update({ provider_reference: charge.reference, idempotency_key: charge.reference, payment_method_id }).eq('order_id', order_id);
      if (chargeUpdateError) throw chargeUpdateError;
      return json({ status: charge.status, reference: charge.reference, message: charge.message });
    }
    if (existing.data?.authorization_url && existing.data.provider_reference) return json({ authorization_url: existing.data.authorization_url, access_code: existing.data.access_code, reference: existing.data.provider_reference });
    const ref = idempotency_key || crypto.randomUUID();
    const data = await paystack('transaction/initialize', { email: order.customer_email || user.email, amount: Math.round(Number(order.total) * 100), currency: order.currency, reference: ref, callback_url: Deno.env.get('PAYSTACK_CALLBACK_URL') });
    const { error: updateError } = await db.from('payment_transactions').update({ provider_reference: data.reference, authorization_url: data.authorization_url, access_code: data.access_code, idempotency_key: ref }).eq('order_id', order_id);
    if (updateError) throw updateError;
    return json({ authorization_url: data.authorization_url, access_code: data.access_code, reference: data.reference });
  } catch (e) { return json({ error: e instanceof Error ? e.message : 'Payment initialization failed' }, 400); }
});
