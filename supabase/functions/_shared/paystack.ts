import { createClient } from 'npm:@supabase/supabase-js@2';

export const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
export const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
export const admin = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
export const paystack = async (path: string, body?: unknown) => {
  const key = Deno.env.get('PAYSTACK_SECRET_KEY');
  if (!key) throw new Error('Paystack is not configured');
  const response = await fetch(`https://api.paystack.co/${path}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const payload = await response.json();
  if (!response.ok || payload.status !== true) throw new Error(payload.message || 'Paystack request failed');
  return payload.data;
};
export const userFromRequest = async (req: Request) => {
  const auth = req.headers.get('Authorization');
  if (!auth) return null;
  const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data } = await client.auth.getUser();
  return data.user ?? null;
};
export async function markPayment(orderId: string, reference: string, amount: number, currency: string, status: 'succeeded' | 'failed') {
  const db = admin();
  const { error } = await db.rpc('mark_order_payment', { p_order_id: orderId, p_provider_reference: reference, p_status: status, p_amount: amount, p_currency: currency });
  if (error) throw error;
}
export async function verifiedTransaction(reference: string) {
  const data = await paystack(`transaction/verify/${encodeURIComponent(reference)}`);
  return data as { reference: string; status: string; amount: number; currency: string; customer?: { email?: string }; authorization?: Record<string, unknown> };
}
export async function signatureValid(raw: string, req: Request) {
  const whsec = Deno.env.get('PAYSTACK_WEBHOOK_SECRET');
  const modern = req.headers.get('paystack-signature');
  const legacy = req.headers.get('x-paystack-signature');
  const encoder = new TextEncoder();
  const arrayBuffer = (value: Uint8Array) => {
    const copy = new ArrayBuffer(value.byteLength);
    new Uint8Array(copy).set(value);
    return copy;
  };
  const digest = async (secret: string, message: Uint8Array) => {
    const key = await crypto.subtle.importKey('raw', arrayBuffer(encoder.encode(secret)), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC', key, arrayBuffer(message)));
  };
  const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  const equal = (a: string, b: string) => {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  };
  if (whsec && modern) {
    const parts = modern.split(',').map((v) => v.trim());
    const time = parts.find((v) => v.startsWith('t='))?.slice(2);
    const stamp = Number(time);
    if (!Number.isFinite(stamp) || Math.abs(Date.now() / 1000 - stamp) > 300) return false;
    const body = encoder.encode(`${time}.${raw}`);
    const expected = hex(await digest(whsec, body));
    return parts.filter((v) => v.startsWith('v1=')).some((v) => {
      const sig = v.slice(3).split(':').at(-1) ?? '';
      if (!/^[0-9a-f]{128}$/.test(sig)) return false;
      return equal(expected, sig);
    });
  }
  const secret = Deno.env.get('PAYSTACK_SECRET_KEY');
  if (!secret || !legacy) return false;
  return equal(hex(await digest(secret, encoder.encode(raw))), legacy);
}

