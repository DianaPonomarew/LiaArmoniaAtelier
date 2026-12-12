import {evidence} from './_evidence.js';
import {FILM_VERSION,saveFilmConsent} from './_cinematic-legal.js';
import withdrawalHandler from './_withdrawal.js';
import { prepareConsultation } from './_consultation-order.js';
import { VERSION } from './_consultation-legal.js';
import { getSiteUrl, readJsonBody, sendJson, stripeRequest } from './_design-edition-stripe.js';

// Server-owned prices; clients cannot supply the amount or a Stripe price ID.
const COLLECTION_FILM_CENTS = 14900;
const CONSULTATION_CENTS = 12900;
const clean = (value, limit) => String(value || '').trim().slice(0, limit);
const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export async function cinematicCheckoutHandler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  try {
    const payload = await readJsonBody(req);
    const design = clean(payload.design, 30);
    const names = clean(payload.names, 90);
    const date = clean(payload.date, 10);
    const title = clean(payload.title, 50);
    const customText = clean(payload.customText, 180);
    const notes = clean(payload.notes, 850);
    const email = clean(payload.email, 200).toLowerCase();
    const phone = clean(payload.phone, 40);
    if (!['coastaldrive','yacht'].includes(design)) return sendJson(res, 400, {error:'Please choose a design.'});
    if (names.length < 3 || names.length > 90) return sendJson(res, 400, {error:'Please enter both names.'});
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date + 'T12:00:00Z')) || new Date(date + 'T12:00:00Z').toISOString().slice(0,10) !== date) return sendJson(res,400,{error:'Please enter a valid wedding date.'});
    if (!['Save the Date','We Are Getting Married','Wedding Announcement','Custom'].includes(title)) return sendJson(res,400,{error:'Please choose your film wording.'});
    if (title === 'Custom' && (customText.length < 2 || customText.length > 90)) return sendJson(res,400,{error:'Please enter your custom headline (up to 90 characters).'});
    if (!validEmail(email)) return sendJson(res,400,{error:'Please enter a valid email address.'});
    if (!/^\+?[0-9().\s-]{7,25}$/.test(phone)) return sendJson(res,400,{error:'Please enter a valid phone number including country code.'});
    if (payload.accepted !== true) return sendJson(res,400,{error:'Please accept the order and privacy terms.'});
    if (notes.length > 500) return sendJson(res,400,{error:'Please keep your additional notes under 500 characters.'});
    const order=await saveFilmConsent(payload,email);
    if(!order)return sendJson(res,400,{error:'Please accept the current film conditions and choose your production start.'});
    const site='https://www.liaarmonia.com';
    const headline = title === 'Custom' ? customText : title;
    const params = new URLSearchParams({
      mode: 'payment',
      'managed_payments[enabled]':'false',
      'line_items[0][price_data][currency]':'usd',
      'line_items[0][price_data][unit_amount]':String(COLLECTION_FILM_CENTS),
      'line_items[0][price_data][product_data][name]':'Personalised Collection Film — vertical MP4, one text correction',
      'custom_text[submit][message]': order.earlyStart?'USD 149. Early production requested. Delivery by email within 48 hours of the latest applicable starting point (3 January 2027, Berlin time, confirmed payment, complete details and contract confirmation, or expiry of the statutory withdrawal period if no early start is requested).':'USD 149. Standard start. Delivery by email within 48 hours of the latest applicable starting point (3 January 2027, Berlin time, confirmed payment, complete details and contract confirmation, or expiry of the statutory withdrawal period if no early start is requested).',
      'line_items[0][quantity]':'1',
      customer_email:email,
      success_url:`${site}/cinematic-save-the-date-thank-you.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:`${site}/cinematic-save-the-date.html#personalize`,
      'metadata[product]':'cinematic_save_the_date',
      'metadata[terms_version]':FILM_VERSION,
      'metadata[consent_id]':order.id,
      'metadata[consent_hash]':order.hash,
      'payment_intent_data[metadata][consent_id]':order.id,
      'payment_intent_data[metadata][terms_version]':FILM_VERSION,
      'metadata[design]':design,
      'metadata[names]':names,
      'metadata[date]':date,
      'metadata[title]':headline,
      'metadata[notes]':notes,
      'metadata[email]':email,
      'metadata[phone]':phone,
      'payment_intent_data[metadata][product]':'cinematic_save_the_date',
      'payment_intent_data[metadata][design]':design,
      'payment_intent_data[metadata][names]':names,
      'payment_intent_data[metadata][date]':date,
      'payment_intent_data[metadata][email]':email,
      'customer_creation':'always',
      'payment_method_types[0]':'card'
    });
    const session = await stripeRequest('/v1/checkout/sessions',{method:'POST',body:params,idempotencyKey:'lia-'+order.id});
    if (!session?.url || !session.id) throw new Error('Checkout could not be opened.');
    return sendJson(res,200,{url:session.url});
  } catch(error) {
    return sendJson(res,error.statusCode || 500,{error:error.statusCode===503 ? 'Payments are temporarily unavailable. Please contact the atelier.' : error.message || 'Checkout could not be opened.'});
  }
}

export async function consultationCheckoutHandler(req,res){
  try {
    const payload = await readJsonBody(req);
    const name = clean(payload.name,120);
    const email = clean(payload.email,200).toLowerCase();
    if (name.length < 2 || !validEmail(email) || payload.accepted !== true) return sendJson(res,400,{error:'Please enter your name and email and accept the consultation terms.'});
    const order=await prepareConsultation(payload,name,email);
    if(!order)return sendJson(res,400,{error:'Review the current booking conditions and choose whether you want an early start.'});
    const site='https://www.liaarmonia.com';
    const params = new URLSearchParams({
      mode:'payment',
      'managed_payments[enabled]':'false',
      'line_items[0][price_data][currency]':'usd',
      'line_items[0][price_data][unit_amount]':String(CONSULTATION_CENTS),
      'line_items[0][price_data][product_data][name]':'Private Wedding Consultation & Curated Introductions — 30 minutes + written summary',
      'custom_text[submit][message]':order.earlyStart?'New calls: 28–30 Dec 2026, then regular days from 2 Jan 2027, subject to availability. USD 129 one-time payment. Appointment arranged after confirmation. Early performance requested.':'New calls: 28–30 Dec 2026, then regular days from 2 Jan 2027, subject to availability. USD 129 one-time payment. Performance after the statutory withdrawal period; appointment arranged by email.',
      'line_items[0][quantity]':'1',
      customer_email:email,
      customer_creation:'always',
      success_url:site+'/consultation-confirmation.html',
      cancel_url:`${site}/consultation.html`,
      'metadata[product]':'wedding_planning_consultation',
      'metadata[name]':name,
      'metadata[terms_version]':VERSION,
      'metadata[consent_id]':order.id,
      'metadata[consent_hash]':order.hash,
      'payment_intent_data[metadata][consent_id]':order.id,
      'payment_intent_data[metadata][terms_version]':VERSION,
      'payment_intent_data[metadata][product]':'wedding_planning_consultation'
    });
    const session = await stripeRequest('/v1/checkout/sessions',{method:'POST',body:params,idempotencyKey:'lia-'+order.id});
    if(!session?.url || !session.id) throw Error('Checkout could not be opened.');
    return sendJson(res,200,{url:session.url});
  } catch(error) {
    return sendJson(res,error.statusCode || 500,{error:error.statusCode===503?'Payments are temporarily unavailable. Please contact the atelier.':error.message || 'Checkout could not be opened.'});
  }
}

export default async function handler(req,res){
  if (req.query?.action==='evidence')return evidence(req,res);
  if (req.query?.action==='withdrawal') return withdrawalHandler(req,res);
  if (req.method!=='POST') {res.setHeader('Allow','POST');return sendJson(res,405,{error:'Method not allowed.'})}
  if (req.body?.product==='cinematic_save_the_date') return cinematicCheckoutHandler(req,res);
  if (req.body?.product==='wedding_planning_consultation') return consultationCheckoutHandler(req,res);
  if (req.body?.product==='private_design_consultation') return sendJson(res,400,{error:'Design and digital service conversations are complimentary. Please use the service calendar on our Services page.'});
  return sendJson(res,200,{url:'https://buy.stripe.com/28E5kFbcwbBZ9lB0fNgfu06'});
}
