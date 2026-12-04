const params = new URLSearchParams(location.search);
const inquiry = document.getElementById("invitation-request");
const toggle = document.querySelector(".inv-inquiry-toggle");
const form = document.getElementById("invitation-request-form");
const submit = document.getElementById("inv-submit");
const status = document.getElementById("inv-status");
const editions = [...document.querySelectorAll("[data-edition]")];
const services = {
  signature: "Signature Website",
  bespokeWebsite: "Bespoke Website",
  weekend: "Wedding Weekend / Guest Portal",
  suite: "Digital Wedding Suite",
  bespokeFilm: "Bespoke Film",
  coutureFilm: "Couture Film",
  venueVisualisation: "Venue Visualisation",
};
const service = params.get("service");
const requestedEdition = params.get("edition");

function showInquiry(show = true) {
  inquiry.hidden = !show;
  toggle.setAttribute("aria-expanded", String(show));
}

let editionDraft = "";

function selectEdition(edition) {
  const message = form.elements.message;
  form.elements.invitationFormat.value = "Signature Website";
  if (!message.value.trim() || message.value === editionDraft) {
    editionDraft = "I am interested in " + edition + ". ";
    message.value = editionDraft;
  }
}

if (Object.hasOwn(services, service)) {
  form.elements.invitationFormat.value = services[service];
  document.title = "Request a Private Quote — LIA ARMONÍA";
  for (const section of document.querySelectorAll(
    ".inv-collection, .inv-experience",
  ))
    section.hidden = true;
}
if (
  requestedEdition === "The Ivory Edition" ||
  editions.some((link) => link.dataset.edition === requestedEdition)
) {
  selectEdition(requestedEdition);
}

showInquiry(
  location.hash === "#invitation-request" ||
    Object.hasOwn(services, service) ||
    Boolean(requestedEdition),
);
toggle.addEventListener("click", () => {
  showInquiry(inquiry.hidden);
  if (!inquiry.hidden) {
    inquiry.scrollIntoView({ block: "start" });
    form.elements.name.focus({ preventScroll: true });
  }
});
for (const link of editions) {
  link.addEventListener("click", () => {
    selectEdition(link.dataset.edition);
    showInquiry();
    form.elements.name.focus({ preventScroll: true });
  });
}
window.addEventListener("hashchange", () => {
  if (location.hash === "#invitation-request") showInquiry();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const details = Object.fromEntries(new FormData(form).entries());
  if (details.website || !details.consent) return;
  details.subject = "PRIVATE COMMISSION REQUEST · LIA ARMONÍA";
  details.formType = "custom_invitation_proposal";
  submit.disabled = true;
  status.textContent = "Sending your design request…";
  try {
    const response = await fetch("/api/atelier-inquiry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(details),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok)
      throw new Error("The request could not be sent.");
    status.textContent =
      "Thank you for sharing your story. We will reply personally with the next steps.";
    form.reset();
  } catch {
    status.textContent =
      "Delivery could not be confirmed. Please email atelier@liaarmonia.com directly.";
  } finally {
    submit.disabled = false;
  }
});
