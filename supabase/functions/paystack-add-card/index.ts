import { admin, json, cors, userFromRequest, verifiedTransaction } from '../_shared/paystack.ts';
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
 try{
  const user=await userFromRequest(req); if(!user) return json({error:'Please sign in'},401);
  const {reference,set_default=true}=await req.json(); if(!reference) return json({error:'Verified payment reference is required'},400);
  const db=admin();
  const {data:tx}=await db.from('payment_transactions').select('order_id,user_id,status,amount,currency').eq('provider_reference',reference).eq('user_id',user.id).maybeSingle();
  if(!tx||tx.status!=='succeeded') return json({error:'A successful payment owned by your account is required'},403);
  const payment=await verifiedTransaction(reference); const authorization=payment.authorization as Record<string,unknown>|undefined;
  if(payment.status!=='success'||payment.reference!==reference||Number(payment.amount)!==Math.round(Number(tx.amount)*100)||payment.currency!==tx.currency||!authorization?.authorization_code||!authorization?.last4) return json({error:'Paystack did not return a matching successful reusable card authorization'},400);
  const {data:row,error}=await db.from('payment_methods').insert({user_id:user.id,provider_token:authorization.authorization_code,brand:String(authorization.brand??authorization.card_type??'Card'),last4:String(authorization.last4),expiry_month:Number(authorization.exp_month),expiry_year:Number(authorization.exp_year),is_default:false}).select('id,brand,last4,expiry_month,expiry_year,is_default').single();
  if(error) throw error;
  if(set_default){const {error:defaultError}=await db.rpc('set_default_payment_method',{p_payment_method_id:row.id});if(defaultError) throw defaultError;row.is_default=true;}
  return json({payment_method:row},201);
 }catch(e){return json({error:e instanceof Error?e.message:'Could not save card'},400);}
});
