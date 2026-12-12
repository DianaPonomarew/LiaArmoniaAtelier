import {loadFilmConsent} from './_cinematic-legal.js';
import { put } from '@vercel/blob';

export const CINEMATIC_LINK_ID = 'plink_1URYBZQvMYgiBRBOa57FgAWP';
const studioEmail = 'atelier@liaarmonia.com';
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function notify(message, idempotencyKey) {
  if (!process.env.RESEND_API_KEY) throw new Error('Email service is not configured.');
  const response = await fetch('https://api.resend.com/emails', {
    method:'POST',
    headers:{
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type':'application/json',
      'Idempotency-Key':idempotencyKey
    },
    body:JSON.stringify(message)
  });
  if (!response.ok) throw new Error(`Save the Date email delivery failed: ${response.status}`);
}

export async function confirmCinematicSaveDateOrder(session) {
  if (session?.payment_status !== 'paid' || session.metadata?.product !== 'cinematic_save_the_date') return false;
  const isLegacyLink = session.payment_link === CINEMATIC_LINK_ID;
  if (session.payment_link && !isLegacyLink) return false;
  const details = isLegacyLink
    ? Object.fromEntries((session.custom_fields || []).map(item => [item.key, item.dropdown?.value || item.text?.value || '']))
    : { design:session.metadata.design, names:session.metadata.names, date:session.metadata.date, title:session.metadata.title, notes:session.metadata.notes, phone:session.metadata.phone, email:session.metadata.email };
  if (!['coastaldrive','yacht'].includes(details.design) || !details.names || !details.date) {
    throw new Error('Paid Save the Date order is missing personalization details.');
  }
  const consent=await loadFilmConsent(session);
  if(!consent&&!isLegacyLink)throw Error('Missing film consent');
  const delayed=consent?!consent.earlyStart:!!session.metadata.commitment_version;
  const timing=consent?.version==='2026-12-12-film-v4'? 'Delivery by email within 48 hours of the latest applicable starting point (3 January 2027, Berlin time, confirmed payment, complete details and contract confirmation, or expiry of the statutory withdrawal period if no early start is requested).':session.metadata.commitment_version?'Production follows the agreed start conditions, from 3 January 2027 at the earliest. Delivery within 48 hours after all required details and permissions are in place.':delayed?'Within 48 hours after the statutory withdrawal period expires and complete information is received. Do not begin production before that period expires.':'Within 48 hours of confirmed payment and complete information.';
  const legalHtml=consent?'<h2>Agreed booking conditions</h2><p style="white-space:pre-wrap">'+escapeHtml(['Version: '+consent.version,'Acceptance UTC: '+consent.acceptedAt,'Early production requested: '+(consent.earlyStart?'Yes':'No'),consent.earlyDeclaration,consent.terms].join('\n\n'))+'</p>':'';
  const client = session.customer_details?.email || session.customer_email || details.email || '';
  const record = {
    sessionId:session.id, paymentStatus:'paid', product:'cinematic_save_the_date',
    design:details.design, coupleNames:details.names, weddingDate:details.date,
    headline: details.title || 'Save the Date', additionalNotes: details.notes || '', customerPhone: details.phone || '',
    customerEmail:client, paymentIntent:session.payment_intent, paymentRecordedAt:new Date().toISOString(),
    fulfillment:delayed?'awaiting_withdrawal_period':'awaiting_manual_render',...(consent?{consentId:consent.id,termsVersion:consent.version,earlyStart:consent.earlyStart}:{})
  };
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error('Private order storage is not configured.');
  await put(`cinematic-save-the-date/orders/${session.id}.json`, JSON.stringify(record), {
    access:'private', addRandomSuffix:false, allowOverwrite:true,
    contentType:'application/json', token:process.env.BLOB_READ_WRITE_TOKEN
  });
  const from = process.env.RESEND_FROM || 'Lia Armonia <atelier@liaarmonia.com>';
  const filmName = details.design === 'yacht' ? 'The Yacht' : 'The Coastal Drive';
  const headline = details.title || 'Save the Date';
  const deliveryDueAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  const dueLabel = deliveryDueAt.toLocaleString('en-US', { timeZone: 'America/Los_Angeles', dateStyle: 'medium', timeStyle: 'short' }) + ' (Los Angeles)';
  const summary = `<table style="border-collapse:collapse;width:100%;font:14px/1.7 Arial,sans-serif">${[
    ['Selected design',filmName],
    ['Names — exact spelling',details.names],
    ['Wedding date',details.date],
    ['Requested wording',headline],
    ['Additional notes',details.notes || 'None'],
    ['Customer email',client],
    ['Mobile number',details.phone || 'Not supplied']
  ].map(([label,value])=>`<tr><td style="padding:8px 16px 8px 0;vertical-align:top;color:#765c55;border-bottom:1px solid #e8ded8">${escapeHtml(label)}</td><td style="padding:8px 0;vertical-align:top;border-bottom:1px solid #e8ded8;white-space:pre-wrap">${escapeHtml(value)}</td></tr>`).join('')}</table>`;
  await notify({
    from,to:[studioEmail], ...(client?{reply_to:client}:{}),
    subject:`NEW PAID ORDER · ${filmName} · ${details.names.slice(0,65)}`,
    html:`<div style="font:14px/1.7 Arial,sans-serif;max-width:640px;margin:auto;color:#2a1a16"><p style="letter-spacing:.2em">LIA ARMONÍA · DIGITAL ATELIER</p><h1 style="font:400 36px Georgia,serif">New paid Save the Date order</h1><p><b>Status:</b> Payment confirmed · ${delayed?'Awaiting withdrawal period':'Verify materials and permissions before production'}</p>${summary}<p><b>Delivery target:</b> ${escapeHtml(timing)}</p><p><b>Stripe session:</b> ${escapeHtml(session.id)}</p><p>Prepare one vertical 9:16 MP4 and deliver it to the customer's email. Phone number is provided for order-related questions.</p>${legalHtml}</div>`
  },`cinematic-owner-${session.id}`);
  if (client) await notify({
    from,to:[client],reply_to:studioEmail,
    subject:'Your Cinematic Save the Date — LIA ARMONÍA',
    html:`<div style="font:15px/1.7 Arial,sans-serif;max-width:620px;margin:auto"><p style="letter-spacing:.2em">LIA ARMONÍA</p><h1 style="font:400 42px Georgia,serif">Your film is with the atelier.</h1><p>Thank you for your order. ${delayed?'We will begin after the statutory withdrawal period expires.':'We have received your personalization details.'}</p>${summary}<p>Your vertical MP4 film will be delivered to this email. ${escapeHtml(timing)}</p><p>Noticed a spelling mistake? Reply to this email as soon as possible.</p><p>LIA ARMONÍA · Digital Atelier</p>${legalHtml}</div>`
  },`cinematic-client-${session.id}`);
  return true;
}
