import assert from 'node:assert/strict';
import { test } from 'node:test';
import {registerHooks} from 'node:module';
globalThis.orders=new Map();
registerHooks({
 resolve(id,c,next){return id==='@vercel/blob'?{url:'mock:storage',shortCircuit:true}:next(id,c)},
 load(url,c,next){return url==='mock:storage'?{format:'module',shortCircuit:true,source:`
 export async function put(k,v){if(globalThis.orders.has(k))throw Error('exists');globalThis.orders.set(k,v)}
 export async function get(k){if(!globalThis.orders.has(k))return null;return {statusCode:200,stream:globalThis.orders.get(k)}}`}:next(url,c)}
});
process.env.BLOB_READ_WRITE_TOKEN=process.env.RESEND_API_KEY='mock';
const {default:handler}=await import('../api/design-edition-checkout.js');

const request = body => ({ method: 'POST', headers: { host: 'www.liaarmonia.com' }, body });
const response = () => ({ setHeader() {}, end(body) { this.body = JSON.parse(body); } });
const film = { product: 'cinematic_save_the_date', termsVersion:'2026-12-12-film-v4',earlyStart:false,privacyAcknowledged:true,design: 'yacht', names: 'Alex & Sam', date: '2027-08-18', title: 'Save the Date', email: 'review@example.com', phone: '+1 555 010 0100', accepted: true };

function mockCheckout(t) {
  // No Stripe request or payment is made by these regression checks.
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.stripe.com/v1/checkout/sessions');
    mockCheckout.params = new URLSearchParams(options.body);
    return { ok: true, json: async () => ({ id: 'cs_test_mock', url: 'https://checkout.stripe.com/mock' }) };
  });
  process.env.STRIPE_SECRET_KEY = 'sk_test_MockForLocalRegression';
}

test('collection checkout enforces the advertised amount and retains fulfillment metadata', async t => {
  mockCheckout(t);
  const res = response();
  await handler(request({ ...film, unit_amount: 1, price: 'old-price', quantity: 100 }), res);
  assert.equal(res.statusCode, 200);
  const p = mockCheckout.params;
  assert.equal(p.get('line_items[0][price_data][unit_amount]'), '14900');
  assert.equal(p.get('line_items[0][price_data][currency]'), 'usd');
  assert.equal(p.get('line_items[0][quantity]'), '1');
  assert.equal(p.get('metadata[product]'), 'cinematic_save_the_date');
  assert.equal(p.get('metadata[design]'), 'yacht');
  assert.equal(p.get('metadata[names]'), 'Alex & Sam');
  assert.match(p.get('success_url'), /cinematic-save-the-date-thank-you\.html\?session_id=/);
});

test('wedding planning checkout enforces $129 and returns to confirmation', async t => {
  mockCheckout(t);
  const res = response();
  await handler(request({ product: 'wedding_planning_consultation', name: 'Alex', email: 'review@example.com', accepted: true, termsVersion:'2026-12-07-v3',earlyStart:false,lossAcknowledged:false,privacyAcknowledged:true, unit_amount: 1 }), res);
  assert.equal(res.statusCode, 200);
  const p = mockCheckout.params;
  assert.equal(p.get('line_items[0][price_data][unit_amount]'), '12900');
  assert.equal(p.get('metadata[product]'), 'wedding_planning_consultation');
  assert.equal(p.get('success_url'), 'https://www.liaarmonia.com/consultation-confirmation.html');
  assert.match(p.get('cancel_url'), /\/consultation\.html$/);
});

test('missing consent and invalid film dates cannot open a checkout', async t => {
  const network = t.mock.method(globalThis, 'fetch', () => { throw Error('Unexpected network call'); });
  for (const body of [{ ...film, accepted: false }, { ...film, date: '2027-02-30' }, { product: 'wedding_planning_consultation', name: 'Alex', email: 'review@example.com', accepted: false }]) {
    const res = response();
    await handler(request(body), res);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(network.mock.callCount(), 0);
});

test('non-POST requests are rejected and the existing Design Edition route is preserved', async () => {
  const res = response();
  await handler({ method: 'GET' }, res);
  assert.equal(res.statusCode, 405);
  const editionRes = response();
  await handler(request({}), editionRes);
  assert.equal(editionRes.body.url, 'https://buy.stripe.com/28E5kFbcwbBZ9lB0fNgfu06');
});


test('general service consultations cannot create a paid checkout', async t => {
  const network = t.mock.method(globalThis, 'fetch', () => { throw Error('Unexpected network call'); });
  const res = response();
  await handler(request({ product: 'private_design_consultation', name: 'Alex', email: 'review@example.com', accepted: true }), res);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /complimentary/);
  assert.equal(network.mock.callCount(), 0);
});
test('retry binds identical film consent and rejects missing choice',async t=>{
 mockCheckout(t);
 const data={...film,requestId:crypto.randomUUID()};
 const run=async body=>{const r=response();await handler(request(body),r);return r.statusCode};
 assert.equal(await run({...data,earlyStart:null}),400);
 assert.equal(await run(data),200);
 const hash=mockCheckout.params.get('metadata[consent_hash]');
 assert.ok(hash);
 assert.equal(await run(data),200);
 assert.equal(hash,mockCheckout.params.get('metadata[consent_hash]'));
});
test('signature freshness and rotating keys',async()=>{
 const {verifyStripeSignature}=await import('../api/_design-edition-stripe.js');
 const {createHmac}=await import('node:crypto');
 for(const age of [0,600]){
  const t=Math.floor(Date.now()/1000)-age;
  const sig=createHmac('sha256','demo').update(t+'.{}').digest('hex');
  assert.equal(verifyStripeSignature(Buffer.from('{}'),'t='+t+',v1='+sig+',v1=old','demo'),!age);
 }
});
test('payment evidence requires verified studio identity and omits settlement credentials',async t=>{
 const id='cs_live_'+'x'.repeat(30);
 const req={method:'POST',query:{action:'evidence'},headers:{origin:'https://commission.liaarmonia.com'},body:{reference:id}};
 const run=async()=>{let res=response();await handler(req,res);return res};
 assert.equal((await run()).statusCode,401);
 req.headers.apikey='mock';req.headers.authorization='Bearer mock';
 let owner=false;
 t.mock.method(globalThis,'fetch',async url=>url.endsWith('/auth/v1/user')?Response.json({email_confirmed_at:'mock',email:owner?'atelier@liaarmonia.com':'other@example.test'}):Response.json({id,livemode:true,metadata:{lia_installment_id:'i',lia_settlement_token:'omitted'},payment_status:'paid'}));
 assert.equal((await run()).statusCode,403);
 owner=true;const r=await run();assert.equal(r.statusCode,200);assert.equal(r.body.status,'paid');assert.ok(!JSON.stringify(r.body).includes('omitted'));
});
test('digital consent and live-link confirmation on simulated payment only',async t=>{
 const {confirmLink}=await import('../api/_direct.js');
 const a={id:'cs_mock',payment_link:'plink_mock',payment_intent:'pi_mock',currency:'usd',amount_total:120000,customer_email:'nobody@example.test',metadata:{commitment_version:'2026-12-12-edition'},consent:{terms_of_service:'accepted'}};
 const evt={id:'evt_mock',created:1789000000};
 await assert.rejects(confirmLink(a,evt),/declarations/);
 a.custom_fields=['immediatesupply','lossofwithdrawal'].map(key=>({key,label:{custom:key},dropdown:{value:'yes',options:[{value:'yes',label:'yes'}]}}));
 let sent=0;
 t.mock.method(globalThis,'fetch',async url=>{if(url.includes('/payment_links/'))return Response.json({id:'plink_mock',metadata:a.metadata});sent++;return Response.json({id:'simulated'})});
 await confirmLink(a,evt);await confirmLink(a,evt);assert.equal(sent,1);
});
