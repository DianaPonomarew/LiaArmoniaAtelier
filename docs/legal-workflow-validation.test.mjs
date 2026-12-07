import {validateConsent,validateWithdrawal} from './legal-workflow-validation.mjs';
import assert from 'node:assert/strict';
const cases = [
["consent valid early", ()=>validateConsent({termsVersion:"2026-12-review",termsAccepted:true,privacyAcknowledged:true,earlyStart:true,lossAcknowledged:true}).route==="early_start_pending_confirmation"],
["consent delayed option", ()=>validateConsent({termsVersion:"2026-12-review",termsAccepted:true,privacyAcknowledged:true,earlyStart:false,lossAcknowledged:false}).route==="delayed_start"],
["missing consent rejected", ()=>!validateConsent({termsVersion:"2026-12-review",termsAccepted:true,privacyAcknowledged:true}).ok],
["old version rejected", ()=>!validateConsent({termsVersion:"old",termsAccepted:true,privacyAcknowledged:true,earlyStart:true,lossAcknowledged:true}).ok],
["inconsistent declarations rejected", ()=>!validateConsent({termsVersion:"2026-12-review",termsAccepted:true,privacyAcknowledged:true,earlyStart:true,lossAcknowledged:false}).ok],
["no terms acceptance rejected", ()=>!validateConsent({termsVersion:"2026-12-review",termsAccepted:false,privacyAcknowledged:true,earlyStart:false,lossAcknowledged:false}).ok],
["withdrawal valid without order number", ()=>validateWithdrawal({name:"Test Client",contract:"Consultation purchased yesterday",email:"test@example.com",confirmed:true}).ok],
["withdrawal requires confirm", ()=>!validateWithdrawal({name:"Test Client",contract:"Consultation",email:"test@example.com",confirmed:false}).ok],
["withdrawal bad email rejected", ()=>!validateWithdrawal({name:"Test Client",contract:"Consultation",email:"invalid",confirmed:true}).ok],
["withdrawal missing identification rejected", ()=>!validateWithdrawal({name:"Test Client",contract:" ",email:"test@example.com",confirmed:true}).ok],
["withdrawal not automatic refund", ()=>validateWithdrawal({name:"Test Client",contract:"Consultation",email:"test@example.com",confirmed:true}).refund==="review_required"]
];
for (const [name,run] of cases) {assert.ok(run(),name);console.log('PASS',name)}
