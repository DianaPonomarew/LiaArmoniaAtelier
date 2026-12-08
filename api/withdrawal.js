import { put, get } from '@vercel/blob';
import { createHash } from 'node:crypto';
import { readJsonBody, sendJson } from './_design-edition-stripe.js';

const STUDIO='atelier@liaarmonia.com';
export function validateWithdrawal(body) {
  if(!body || body.confirmed!==true || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(String(body.key||''))) return null;
  const field=(v,max)=>typeof v==='string' && v.trim().length>0 && v.trim().length<=max ? v.trim():null;
  const name=field(body.name,180), contract=field(body.contract,1200), email=field(body.email,254);
  if(!name||!contract||!email||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||/[\r\n]/.test(email)) return null;
  return {name,contract,email,key:body.key.toLowerCase()};
}
const digest=value=>createHash('sha256').update(value).digest('hex');
async function readPrivate(path,token){
  const result=await get(path,{access:'private',token,useCache:false});
  if(!result)return null;
  if(result.statusCode!==200||!result.stream)throw new Error('Storage read unavailable');
  return new Response(result.stream).json();
}
async function persist(path,record,token){
  try {await put(path,JSON.stringify(record),{access:'private',token,addRandomSuffix:false,allowOverwrite:false,contentType:'application/json'});return record;}
  catch(error){const existing=await readPrivate(path,token);if(existing)return existing;throw error;}
}
async function mail(to,subject,body,key){
  const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({from:process.env.RESEND_FROM||'Lia Armonia <atelier@liaarmonia.com>',to:[to],reply_to:STUDIO,subject,text:body})});
  if(!response.ok)throw new Error('Email delivery not accepted');
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST'){res.setHeader('Allow','POST');return sendJson(res,405,{error:'Method not allowed'});}
  if(!/^application\/json(?:;|$)/i.test(String(req.headers['content-type']||'')))return sendJson(res,415,{error:'Use the online declaration form.'});
  if(req.headers.origin && req.headers.origin!== 'https://www.liaarmonia.com' && req.headers.origin!== 'https://liaarmonia.com' && req.headers.origin!==('https://'+process.env.VERCEL_URL))return sendJson(res,403,{error:'Invalid request origin.'});
  const token=process.env.BLOB_READ_WRITE_TOKEN;
  if(!token||!process.env.RESEND_API_KEY)return sendJson(res,503,{error:'Online submission unavailable. Please send your withdrawal to atelier@liaarmonia.com.'});
  try{
    const body=await readJsonBody(req);
    const input=validateWithdrawal(body);
    if(!input)return sendJson(res,400,{error:'Please enter your name, contract details and valid email, then confirm.'});
    // The opaque request key and payload hash prevent a retry from overwriting another declaration.
    const hash=digest(JSON.stringify(input)),reference='WD-'+hash.slice(0,24);
    const path='legal/withdrawals/'+hash+'.json',receiptPath='legal/withdrawal-receipts/'+hash+'.json';
    let record=await readPrivate(path,token);
    if(!record)record=await persist(path,{reference,name:input.name,contract:input.contract,email:input.email,receivedAt:new Date().toISOString(),declaration:'I hereby withdraw from the identified contract / Hiermit widerrufe ich den bezeichneten Vertrag.',refundStatus:'review_required'},token);
    const receipt=await readPrivate(receiptPath,token);
    let emailAccepted=!!receipt;
    if(!emailAccepted){
      const summary='Reference / Aktenzeichen: '+record.reference+'\nReceived / Eingegangen (UTC): '+record.receivedAt+'\n'+record.declaration+'\nName: '+record.name+'\nContract / Vertrag: '+record.contract+'\nEmail: '+record.email+'\n\nThis confirms receipt, not the outcome of any refund assessment. / Dies bestätigt den Eingang, nicht die Entscheidung über eine Rückzahlung.';
      try {
        await mail(record.email,'LIA ARMONÍA — Withdrawal received / Widerruf eingegangen',summary,'withdrawal-client-'+hash);
        await mail(STUDIO,'Withdrawal received · '+reference,summary,'withdrawal-studio-'+hash);
        await persist(receiptPath,{reference,acceptedAt:new Date().toISOString()},token);
        emailAccepted=true;
      }catch{console.error('Withdrawal confirmation requires attention: '+reference);}
    }
    return sendJson(res,emailAccepted?200:202,{received:true,reference:record.reference,receivedAt:record.receivedAt,emailAccepted});
  }catch{console.error('Withdrawal storage or request failure');return sendJson(res,503,{error:'Submission could not be verified. Retry or email atelier@liaarmonia.com.'});}
}
