(() => {
  const form = document.getElementById('consultation-form');
  const button = document.getElementById('consult-submit');
  const status = document.getElementById('consult-status');
  const loss = form.elements.lossAcknowledged;
  const syncStart = () => {
    const early = form.elements.startChoice.value === 'early';
    loss.disabled = !early;
    loss.required = early;
    document.getElementById('loss-row').hidden = !early;
    if (!early) loss.checked = false;
  };
  const reset = () => {
    button.disabled = false;
    status.textContent = '';
    syncStart();
  };
  form.addEventListener('change', syncStart);
  window.addEventListener('pageshow', reset);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled || !form.reportValidity()) return;
    button.disabled = true;
    status.textContent = 'Opening secure checkout…';
    try {
      const data = Object.fromEntries(new FormData(form));
      data.accepted = form.elements.accepted.checked;
      data.privacyAcknowledged = form.elements.privacyAcknowledged.checked;
      data.requestId = (form.dataset.orderId ||= crypto.randomUUID());
      data.termsVersion = form.dataset.version;
      data.product = form.dataset.offer;
      data.earlyStart = form.elements.startChoice.value === 'early';
      data.lossAcknowledged = data.earlyStart && loss.checked;
      const response = await fetch('/api/design-edition-checkout', {
        method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data)
      });
      const result = await response.json();
      if (!response.ok || !result.url) throw new Error(result.error || 'Checkout could not be opened.');
      window.location.assign(result.url);
    } catch (error) {
      status.textContent = error.message || 'Please try again or email atelier@liaarmonia.com.';
      button.disabled = false;
    }
  });
  reset();
})();
