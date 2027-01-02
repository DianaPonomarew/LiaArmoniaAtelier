import {get} from '@vercel/blob';
import {sendJson,stripeRequest} from './_design-edition-stripe.js';
const origin='https://commission.liaarmonia.com';
const auth='https://gcgorrqvorivxkvobmmg.supabase.co';
async function record(path){
 const r=await get(path+'.json',{access:'private',token:process.env.BLOB_READ_WRITE_TOKEN,useCache:false});
 if(!r)return null;
 if(!r.stream||r.statusCode!==200)throw Error('Record unavailable');
 return new Response(r.stream).json()
}
export async function evidence(req,res){
 res.setHeader('Cache-Control','private, no-store');
 res.setHeader('Vary','Origin');
 if(req.headers.origin!==origin)return sendJson(res,403,{error:'Studio only'});
 res.setHeader('Access-Control-Allow-Origin',origin);
 res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type, apikey');
 res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
 if(req.method==='OPTIONS'){res.statusCode=204;return res.end()}
 if(req.method!=='POST')return sendJson(res,405,{error:'Method unavailable'});
 const {authorization,apikey}=req.headers;
 if(!/^Bearer [A-Za-z0-9_.-]+$/.test(authorization||'')||!apikey)return sendJson(res,401,{error:'Studio sign-in required'});
 try{
  const user=await fetch(auth+'/auth/v1/user',{headers:{authorization,apikey},redirect:'error',cache:'no-store'});
  const identity=user.ok?await user.json():null;
  if(!identity?.email_confirmed_at||identity.email?.toLowerCase()!=='atelier@liaarmonia.com')return sendJson(res,403,{error:'Studio only'});
  const reference=String(req.body?.reference||'').trim();
  let id=reference;
  if(/^pi_[a-zA-Z0-9]{8,120}$/.test(reference)){
   const sessions=await stripeRequest('/v1/checkout/sessions?limit=2&payment_intent='+reference);
   if(sessions.data?.length!==1)return sendJson(res,404,{error:'No unique Checkout session for this payment.'});
   id=sessions.data[0].id;
  }
  if(!/^cs_live_[A-Za-z0-9]{8,200}$/.test(id))return sendJson(res,400,{error:'Use a Stripe payment or live Checkout session reference.'});
  const s=await stripeRequest('/v1/checkout/sessions/'+id);
  const m=s.metadata||{};
  if(s.id!==id||s.livemode!==true||(!m.lia_installment_id&&!m.commitment_version&&!['wedding_planning_consultation','private_design_consultation','cinematic_save_the_date','design_edition_01','wedding_venue_visualization'].includes(m.product)))return sendJson(res,404,{error:'No supported atelier order found.'});
  if(reference!==id&&s.payment_intent!==reference)return sendJson(res,409,{error:'Payment reference mismatch.'});
  const order={exportedAt:new Date().toISOString(),reference:id,payment:s.payment_intent,amountMinor:s.amount_total,
   currency:s.currency,status:s.payment_status,checkoutCreated:s.created,product:m.product,termsVersion:m.terms_version||m.commitment_version,
   stripeConsent:s.consent,project:m.lia_project_code,contract:m.lia_contract_id,installment:m.lia_installment_id};
  if(s.payment_link){
   order.paymentRecord=await record('legal/direct/'+id+'/payment');
   order.confirmation=await record('legal/direct/'+id+'/confirmation');
  }
  if(/^[a-f0-9-]{36}$/i.test(m.consent_id||'')){
   const type=m.product==='cinematic_save_the_date'?'film':'consultation';
   const snapshot=await record('legal/'+type+'-consents/'+m.consent_id);
   if(snapshot?.hash&&snapshot.hash===m.consent_hash)order.declarations=snapshot;
   if(type==='consultation')order.confirmation=await record('legal/consultation-confirmations/'+id);
  }
  if(m.product==='cinematic_save_the_date')order.personalization=await record('cinematic-save-the-date/orders/'+id);
  if(m.product==='wedding_venue_visualization'&&/^[a-z0-9_-]{12,180}$/i.test(m.brief_id||'')){
   const b=await record('venue-visualizations/'+m.brief_id+'/brief');
   if(b?.checkoutSessionId===id)order.brief={area:b.venue_area,date:b.wedding_date,guests:b.guest_count,design:b.atmosphere_colours,scope:b.include,
    terms:b.termsAcceptance,customerConfirmation:b.customerEmailSentAt,files:b.files?.map(x=>({name:x.name,kind:x.kind}))};
  }
  return sendJson(res,200,order)
 }catch{return sendJson(res,503,{error:'Could not retrieve the full record. Check your reference or try again later.'})}
}
