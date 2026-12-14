import { admin, json, cors, userFromRequest } from '../_shared/paystack.ts';
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
 try{
  const user=await userFromRequest(req); if(!user) return json({error:'Please sign in'},401);
  const db=admin();
  // The migration sets orders.customer_id to ON DELETE SET NULL; immutable customer snapshots remain.
  const {error}=await db.auth.admin.deleteUser(user.id); if(error) throw error;
  return json({deleted:true});
 }catch(e){return json({error:e instanceof Error?e.message:'Account deletion failed'},400);}
});
