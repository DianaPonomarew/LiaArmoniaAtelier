// Existing orders keep their stored terms. New checkouts accept only the version for their product.
export const PLANNING = 'wedding_planning_consultation';
export const DESIGN = 'private_design_consultation';
export const VERSION = '2027-01-02-v4';
export const DESIGN_VERSION = '2027-01-02-design-v1';
export const DECLARATIONS = {"early":"I expressly request and consent to the agreed consultation services beginning before the statutory withdrawal period expires.","loss":"I acknowledge that my statutory withdrawal right expires upon full performance of the agreed service if the statutory requirements are met."};
const shared = ["Provider: Diana Ponomarew, trading as LIA ARMONÍA, Georg-Schmitt-Weg 8, 96106 Ebern, Germany; atelier@liaarmonia.com.", "Voluntary scheduling: Outside statutory rights, one complimentary rescheduling is offered with at least 24 hours' notice, subject to availability. For a late cancellation or missed appointment we assess any lawful remuneration or compensation, including saved expenses and replacement bookings; we explain the calculation and refund any balance required by law. No separate processing or administration fee is deducted from a statutory refund. If we cannot perform, we offer an agreed alternative or refund the unprovided service as required. Mandatory rights and remedies remain unaffected.", "Partner introductions: We may receive a commission from an independent provider when you engage that provider. Our paid consultation is a separate service. We disclose the commercial relationship and obtain appropriate permission before sharing identifiable details, including any legally required consent to dual activity. You remain free to choose providers. We do not guarantee third-party performance and remain responsible for our own agreed services.", "Right of withdrawal: If you are a consumer with a statutory right of withdrawal, you have the right to withdraw from this contract within 14 days without giving any reason. The withdrawal period expires 14 days from the day of conclusion of the contract. To exercise your right, inform Diana Ponomarew trading as LIA ARMONÍA at the postal or email address above of your decision by an unequivocal statement (e.g. a letter or email). You may also use the online withdrawal function at https://www.liaarmonia.com/withdrawal.html. You may use the model form below but it is not obligatory. To meet the deadline it is sufficient to send your communication before the withdrawal period expires.", "Effects of withdrawal: If you withdraw, we reimburse all payments received from you without undue delay and no later than 14 days from the day on which we are informed of your decision. We use the same means of payment unless you expressly agree otherwise; you incur no fee for reimbursement. If you requested performance during the withdrawal period, you shall pay an amount proportionate to what has been provided up to the time you informed us of withdrawal, in comparison with the full coverage of the contract, only where the statutory conditions for compensation are met. For a paid service, the right expires on full performance only if you expressly consented to the early start and acknowledged this consequence before performance and the statutory requirements are fulfilled.", "Model withdrawal form (complete and return only if you wish to withdraw): To Diana Ponomarew, LIA ARMONÍA, Georg-Schmitt-Weg 8, 96106 Ebern, Germany, atelier@liaarmonia.com: I/We hereby give notice that I/we withdraw from my/our contract for the provision of the following service: ____. Ordered on: ____. Name of consumer(s): ____. Address of consumer(s): ____. Signature (only if notified on paper): ____. Date: ____.", "German law applies without depriving consumers of mandatory protections of their habitual residence. No exclusive consumer forum is imposed. Statutory liability and mandatory consumer remedies remain unaffected. Earlier bookings retain their agreed conditions."];
const terms = (title, scope, introductions) => [
  title, shared[0], scope, shared[1], ...(introductions ? [shared[2]] : []), ...shared.slice(3)
].join('\n\n');

export const CONSULTATION_TERMS = terms("Private Wedding Consultation & Curated Introductions — version 2027-01-02-v4",
  "Service and price: USD 129 total, one-time payment by card, no subscription. A private 30-minute conversation, tailored assessment, written wedding summary and suitable local professional introductions where appropriate and available. The fee is fully credited toward a subsequent LIA ARMONÍA wedding design booking. Introductions are subject to suitability and availability; no booking or supplier price is guaranteed. A standalone Wedding Design Consultation is a separate paid service. Written inquiries are free. Conversations included in an existing commission remain included. The contract is concluded on successful payment. We confirm your order by email and arrange the appointment subject to availability. Without an express early-start request, we arrange performance after the statutory withdrawal period has expired.", true);
const DESIGN_TERMS = terms("Wedding Design Consultation — version 2027-01-02-design-v1",
  "Service and price: USD 39 total, one-time payment by card, no subscription. One private 30-minute call about your wedding design, including the layout, materials and atmosphere of your chosen setting. Written summaries, design files, visualisations and supplier introductions are not included. The contract is concluded on successful payment. We confirm your order by email and agree a time with you by email, subject to availability. Any preferred times you provide are requests only. Without an express early-start request, we arrange performance after the statutory withdrawal period has expired.", false);

export function consultation(product) {
  if (product === DESIGN) return {
    product, version: DESIGN_VERSION, amount: 3900, terms: DESIGN_TERMS,
    title: 'Wedding Design Consultation', page: 'design-consultation',
    description: 'Wedding Design Consultation — 30 minutes'
  };
  if (product === PLANNING) return {
    product, version: VERSION, amount: 12900, terms: CONSULTATION_TERMS,
    title: 'Private Wedding Consultation & Curated Introductions', page: 'consultation',
    description: 'Private Wedding Consultation & Curated Introductions — 30 minutes + written summary'
  };
  return null;
}

export function consent(input) {
  const offer = consultation(input?.product);
  if (!offer || input.termsVersion !== offer.version || input.accepted !== true ||
      input.privacyAcknowledged !== true || typeof input.earlyStart !== 'boolean' ||
      input.earlyStart !== input.lossAcknowledged) return null;
  return {version: offer.version, terms: offer.terms, earlyStart: input.earlyStart,
    lossAcknowledged: input.lossAcknowledged, declarations: DECLARATIONS, privacyAcknowledged: true};
}
