import { admin, json, cors, markPayment, signatureValid, verifiedTransaction } from '../_shared/paystack.ts';
Deno.serve(async (req) => {
 if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
 if(req.method!=='POST') return json({error:'Method not allowed'},405);
 const raw=await req.text(); if(!await signatureValid(raw,req)) return json({error:'Invalid webhook signature'},401);
 try {
  const event=JSON.parse(raw); const ref=event?.data?.reference; const eventId=String(event?.data?.id ?? `${event?.event}:${ref}`);
  if(!ref||!event?.event) return json({error:'Invalid event payload'},400);
  const db=admin(); const {data:tx}=await db.from('payment_transactions').select('order_id,amount,currency').eq('provider_reference',ref).maybeSingle();
  if(!tx) return json({received:true,ignored:true});
  if(event.data.amount!==undefined && (Number(event.data.amount)!==Math.round(Number(tx.amount)*100)||event.data.currency!==tx.currency)) return json({error:'Webhook amount or currency does not match'},400);
  if(event.event==='charge.success' || event.event==='charge.failed') {
   const verified=await verifiedTransaction(ref);
   if(verified.reference!==ref) return json({error:'Paystack returned a different transaction reference'},400);
   if(Number(verified.amount)!==Math.round(Number(tx.amount)*100)||verified.currency!==tx.currency) return json({error:'Verified payment amount or currency does not match'},400);
   if(event.event==='charge.success' && verified.status==='success') await markPayment(tx.order_id,ref,Number(tx.amount),tx.currency,'succeeded');
   else if(event.event==='charge.failed' && ['failed','abandoned'].includes(verified.status)) await markPayment(tx.order_id,ref,Number(tx.amount),tx.currency,'failed');
   else return json({error:'Verified payment status does not match webhook event'},400);
  }
  const {error:insertError}=await db.from('payment_webhook_events').insert({event_id:eventId,event_type:event.event,provider_reference:ref});
  if(insertError?.code==='23505') return json({received:true,duplicate:true}); if(insertError) throw insertError;
  await db.from('payment_webhook_events').update({processed_at:new Date().toISOString()}).eq('event_id',eventId);
  return json({received:true});
 } catch(e){return json({error:e instanceof Error?e.message:'Webhook processing failed'},400);}
});
