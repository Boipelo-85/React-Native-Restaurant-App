import { admin, json, cors, markPayment, userFromRequest, verifiedTransaction } from '../_shared/paystack.ts';
Deno.serve(async (req) => {
 if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
 try {
  const user=await userFromRequest(req); if(!user) return json({error:'Please sign in'},401);
  const {reference}=await req.json(); if(!reference) return json({error:'Reference is required'},400);
  const db=admin(); const {data:tx}=await db.from('payment_transactions').select('order_id,amount,currency,user_id,provider_reference').eq('provider_reference',reference).eq('user_id',user.id).maybeSingle();
  if(!tx) return json({error:'Transaction not found'},404);
  const verified=await verifiedTransaction(reference);
  if(verified.reference!==reference) return json({error:'Paystack returned a different transaction reference'},400);
  if(Number(verified.amount)!==Math.round(Number(tx.amount)*100)||verified.currency!==tx.currency) return json({error:'Payment amount or currency does not match'},400);
  if(verified.status==='success') await markPayment(tx.order_id,reference,Number(tx.amount),tx.currency,'succeeded');
  else if(['failed','abandoned'].includes(verified.status)) await markPayment(tx.order_id,reference,Number(tx.amount),tx.currency,'failed');
  return json({status:verified.status,reference});
 } catch(e){return json({error:e instanceof Error?e.message:'Verification failed'},400);}
});
