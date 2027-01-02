import {get,put} from '@vercel/blob';
import {randomUUID,createHash} from 'node:crypto';
import {consultation,consent,PLANNING,DESIGN} from './_consultation-legal.js';
const studio='atelier@liaarmonia.com';
const token=()=>{if(!process.env.BLOB_READ_WRITE_TOKEN||!process.env.RESEND_API_KEY)throw Error('Order confirmation unavailable');return process.env.BLOB_READ_WRITE_TOKEN};
async function read(path){const r=await get(path,{access:'private',token:token(),useCache:false});if(!r)return null;if(r.statusCode!==200||!r.stream)throw Error('Order storage unavailable');return new Response(r.stream).json()}
async function save(path,record){try{await put(path,JSON.stringify(record),{access:'private',token:token(),addRandomSuffix:false,allowOverwrite:false,contentType:'application/json'});return record}catch(error){const old=await read(path);if(old)return old;throw error}}
async function mail(to,subject,text,key){const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({from:process.env.RESEND_FROM||'Lia Armonia <atelier@liaarmonia.com>',to:[to],reply_to:studio,subject,text})});if(!r.ok)throw Error('Order confirmation delivery not accepted')}
export async function prepareConsultation(payload,name,email){
 const snapshot=consent(payload);if(!snapshot)return null;
 const id=orderId(payload),acceptedAt=new Date().toISOString();
 const offer=consultation(payload.product);
 const preference=payload.product===DESIGN ? String(payload.preference||'').trim().replace(/[\r\n]+/g,' ') : '';
 if(preference.length>180)return null;
 const record={id,product:offer.product,amount:offer.amount,preference,currency:'usd',name,email,acceptedAt,...snapshot,hash:createHash('sha256').update(JSON.stringify(snapshot)).digest('hex')};
 return await save('legal/consultation-consents/'+id+'.json',record);
}
export async function confirmConsultation(session){
 const offer=consultation(session?.metadata?.product);
 if(!offer)return false;
 const version=session.metadata.terms_version;
 // Complete in-flight sessions against their own immutable consent records.
 const legacy=(offer.product===PLANNING && ['2026-12-07-v3','2027-01-02-v4'].includes(version)) ||
   (offer.product===DESIGN && version==='2027-01-02-design-v1');
 if(!legacy && version!==offer.version)throw Error('Consultation version mismatch');
 if(session.payment_status!=='paid'||session.amount_total!==offer.amount||session.currency!=='usd')throw Error('Consultation payment mismatch');
 const id=session.metadata.consent_id;if(!/^[a-f0-9-]{36}$/i.test(id||''))throw Error('Missing consent identifier');
 const order=await read('legal/consultation-consents/'+id+'.json');
 if(!order||order.id!==id||order.product!==offer.product||order.amount!==offer.amount||order.currency!==session.currency||order.version!==version||order.hash!==session.metadata.consent_hash||order.email!==String(session.customer_email||session.customer_details?.email||'').toLowerCase())throw Error('Consent record mismatch');
 const paid=await save('legal/consultation-payments/'+session.id+'.json',{orderId:id,sessionId:session.id,paymentIntent:session.payment_intent,amount:offer.amount,currency:'usd',recordedAt:new Date().toISOString()});
 const receiptPath='legal/consultation-confirmations/'+session.id+'.json';
 if(await read(receiptPath))return true;
 const start=order.earlyStart?'Early start requested. Arrange an appointment only after this confirmation has been provided.':'No early start requested. Arrange performance only after the applicable statutory withdrawal period has expired.';
 const preference=order.preference?'Preferred times (not reserved): '+order.preference+'\n':'';
 const detail=offer.title+' · 30 minutes\n'+preference+'Order reference: '+id+'\nPayment: USD '+(offer.amount/100)+' confirmed\nAcceptance (UTC): '+order.acceptedAt+'\nTerms version: '+order.version+'\nEarly start requested: '+(order.earlyStart?'Yes':'No')+'\nAcknowledgment of loss on full performance: '+(order.lossAcknowledged?'Yes':'No')+'\n'+(order.earlyStart?order.declarations.early+'\n'+order.declarations.loss:'No early performance requested.')+'\n\n'+start+'\n\n'+order.terms+'\n\nWe will contact you to arrange your appointment. No further consultation payment is required.';
 await mail(order.email,offer.title+' — LIA ARMONÍA',detail,'consultation-client-'+session.id);
 await mail(studio,'Paid · '+offer.title+' · '+id,order.name+'\n'+order.email+'\n'+detail,'consultation-studio-'+session.id);
 await save(receiptPath,{orderId:id,sessionId:session.id,acceptedAt:new Date().toISOString(),recordedAt:paid.recordedAt});
 return true;
}

function orderId(payload){
 if(!/^[a-f0-9-]{36}$/.test(payload.requestId||''))return randomUUID();
 const h=createHash('sha256').update(JSON.stringify(payload)).digest('hex');
 return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20,32)].join('-');
}
