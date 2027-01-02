import { publicDesignEditionConfig, sendJson } from './_design-edition-stripe.js';

// Same-origin display quotes. This is separate from all payment and product data.
async function euroQuote(res) {
  const sources = [
    'https://api.frankfurter.app/latest?from=USD&to=EUR',
    'https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR'
  ];
  for (const source of sources) {
    try {
      const response = await fetch(source, {signal: AbortSignal.timeout(3200)});
      if (!response.ok) continue;
      const {base, date, rates} = await response.json();
      const rate = rates?.EUR;
      const age = Date.now() - Date.parse(date);
      if (base === 'USD' && Number.isFinite(rate) && rate > 0 &&
          /^\d{4}-\d{2}-\d{2}$/.test(date) && age >= -86400000 && age < 7 * 86400000) {
        res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=900');
        return sendJson(res, 200, {rate, date});
      }
    } catch { /* The same reference rate is available under the versioned URL. */ }
  }
  res.setHeader('Cache-Control', 'no-store');
  return sendJson(res, 200, {rate: null});
}

export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  if (req.query?.view === 'eur') return euroQuote(res);

  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
  return sendJson(res, 200, publicDesignEditionConfig());
}
