import {confirmLink} from './_direct.js';
import { DESIGN, PLANNING } from './_consultation-legal.js';
import { confirmConsultation } from './_consultation-order.js';
import { DESIGN_EDITION, readRawBody, sendJson, verifyStripeSignature } from './_design-edition-stripe.js';
import { put } from '@vercel/blob';
import { VENUE_VISUALIZATION } from './_venue-visualization.js';
import { confirmPaidVenueBrief } from './venue-visualization-brief.js';
import { confirmCinematicSaveDateOrder } from './_cinematic-save-date.js';

export const config = { api: { bodyParser: false } };

async function grantEditionAccess(session) {
  const record = {
    sessionId: session.id,
    paymentStatus: session.payment_status,
    paymentLink: session.payment_link,
    productSlug: DESIGN_EDITION.productSlug,
    editionNumber: DESIGN_EDITION.editionNumber,
    paidAt: new Date().toISOString()
  };
  await put(`design-editions/access/${session.id}.json`, JSON.stringify(record), {
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    token: process.env.BLOB_READ_WRITE_TOKEN
  });
  return record;
}

async function recordVenueVisualizationPayment(session) {
  await put(`venue-visualizations/${session.id}/payment.json`, JSON.stringify({
    sessionId: session.id,
    paymentStatus: session.payment_status,
    product: VENUE_VISUALIZATION.product,
    paidAt: new Date().toISOString()
  }), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', token: process.env.BLOB_READ_WRITE_TOKEN });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  try {
    const raw = await readRawBody(req);
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return sendJson(res, 503, { error: 'Stripe webhook is not configured.' });
    }
    if (!verifyStripeSignature(raw, req.headers['stripe-signature'], webhookSecret)) {
      return sendJson(res, 400, { error: 'Invalid Stripe signature.' });
    }

    const event = JSON.parse(raw.toString('utf8'));
    const paidCheckoutEvents = new Set([
      'checkout.session.completed',
      'checkout.session.async_payment_succeeded'
    ]);
    if (paidCheckoutEvents.has(event.type)) {
      const paid=event.data?.object;
      if(paid?.payment_status==='paid'){
        if(paid.payment_link)await confirmLink(paid,event);
        if(paid.metadata?.lia_installment_id && paid.metadata?.lia_settlement_token){
          const result=await fetch('https://commission.liaarmonia.com/api/stripe-webhook',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:event.id})});
          if(!result.ok||!(await result.json()).settled)throw Error('Settlement pending');
        }
      }
      const session = event.data?.object;
      if (session?.payment_status === 'paid' && [PLANNING, DESIGN].includes(session?.metadata?.product)) {
        await confirmConsultation(session);
      }
      const isPaidEdition = session?.payment_status === 'paid'
        && session?.payment_link === DESIGN_EDITION.paymentLinkId
        && session?.metadata?.product === 'design_edition_01'
        && session?.metadata?.edition === 'burgundy_chartreuse' && (!session.metadata.commitment_version || (session.amount_total===120000 && session.currency==='usd'));
      if (isPaidEdition) {
        await grantEditionAccess(session);
      }
      if (session?.payment_status === 'paid' && session?.metadata?.product === 'cinematic_save_the_date') {
        await confirmCinematicSaveDateOrder(session);
      }
      if (session?.payment_status === 'paid' && session?.metadata?.product === VENUE_VISUALIZATION.product) {
        await confirmPaidVenueBrief(session, req);
        await recordVenueVisualizationPayment(session);
      }
    }

    return sendJson(res, 200, { received: true });
  } catch (error) {
    return sendJson(res, 500, { error: 'Confirmation pending. Please retry.' });
  }
}
