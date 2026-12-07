// Review-only validation module; not wired to live checkout. Not a statutory entitlement calculator.
export function validateConsent(input) {
 if (!input || input.termsVersion!=="2026-12-review" || input.termsAccepted!==true || input.privacyAcknowledged!==true) return {ok:false,reason:"version_or_acceptance"};
 if (typeof input.earlyStart!=="boolean" || typeof input.lossAcknowledged!=="boolean") return {ok:false,reason:"explicit_choice_required"};
 if (input.earlyStart!==input.lossAcknowledged) return {ok:false,reason:"inconsistent_early_start"};
 return {ok:true,route:input.earlyStart?"early_start_pending_confirmation":"delayed_start",requiresDurableConfirmation:true};
}

export function validateWithdrawal(input) {
 if(!input || typeof input.name!=="string" || typeof input.contract!=="string" || typeof input.email!=="string") return {ok:false};
 const name=input.name.trim(),contract=input.contract.trim(),email=input.email.trim();
 if(!name||name.length>180||!contract||contract.length>1200||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||input.confirmed!==true) return {ok:false};
 return {ok:true,declaration:{name,contract,email},next:"persist_then_send_receipt",refund:"review_required"};
}
