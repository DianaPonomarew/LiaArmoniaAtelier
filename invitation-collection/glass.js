const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const guest = "Alex & Morgan";
const intro = $("#intro");
const invitation = $("#website");
const opening = $("#opening");
const film = $("#film");
const enter = $("#enter");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let language = "en";
let phase = "opening";
let started = false;
let needsGesture = false;

const copy = {
  en: {
    open: "Open your invitation",
    resume: "Play film",
    next: "Continue to our story",
    finish: "Discover the celebration",
    guest: "A personal invitation for ",
    choices: ["Please choose", "Joyfully accepts", "Regretfully declines"],
    diet: ["No preference", "Vegetarian", "Vegan", "Gluten-free"],
    activities: ["Welcome aperitivo", "The wedding", "Farewell brunch"],
    yes: "Attending",
    no: "Unable to attend",
    thanks: (name) => "Thank you, " + name + ". Your preview reply is ready.",
    privacy: "This is a design preview. No reply has been sent or saved.",
  },
  it: {
    open: "Apri il tuo invito",
    resume: "Avvia il film",
    next: "Continua con la nostra storia",
    finish: "Scopri la celebrazione",
    guest: "Un invito personale per ",
    choices: ["Seleziona", "Accetto con gioia", "Purtroppo non potrò"],
    diet: ["Nessuna preferenza", "Vegetariano", "Vegano", "Senza glutine"],
    activities: ["Aperitivo di benvenuto", "Il matrimonio", "Brunch di saluto"],
    yes: "Parteciperò",
    no: "Non potrò partecipare",
    thanks: (name) => "Grazie, " + name + ". La tua anteprima è pronta.",
    privacy: "Nessuna risposta è stata inviata o salvata.",
  },
};
const events = ["welcome", "wedding", "brunch"];
$("#reply-guests").textContent = guest;

function updateEntryLabel() {
  const labels = copy[language];
  if (!started) enter.textContent = labels.open;
  else if (needsGesture) enter.textContent = labels.resume;
  else enter.textContent = phase === "opening" ? labels.next : labels.finish;
}

function showTab(name, moveFocus = false) {
  for (const page of $$(".page")) page.hidden = page.id !== "page-" + name;
  for (const button of $$("[data-tab]")) {
    if (button.dataset.tab === name)
      button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  window.scrollTo(0, 0);
  if (moveFocus)
    $("#page-" + name + " h1, #page-" + name + " h2").focus({
      preventScroll: true,
    });
}

function revealInvitation() {
  opening.pause();
  film.pause();
  intro.hidden = intro.inert = true;
  invitation.hidden = invitation.inert = false;
  document.body.classList.remove("glass-opening");
  showTab("home", true);
}

function activeVideo() {
  return phase === "opening" ? opening : film;
}

function advanceFilm() {
  if (phase === "opening") showFilm("film");
  else revealInvitation();
}

function playFilm() {
  const video = activeVideo();
  if (video.error) {
    advanceFilm();
    return;
  }
  needsGesture = false;
  updateEntryLabel();
  video.play().catch(() => {
    if (intro.hidden || video !== activeVideo()) return;
    if (video.error) advanceFilm();
    else {
      needsGesture = true;
      updateEntryLabel();
    }
  });
}

function showFilm(name) {
  phase = name;
  opening.pause();
  film.pause();
  opening.hidden = name !== "opening";
  film.hidden = name !== "film";
  intro.dataset.phase = name;
  const video = activeVideo();
  if (video.readyState > 0) video.currentTime = 0;
  playFilm();
}

function startInvitation(replay = false) {
  started = true;
  if (reducedMotion.matches && !replay) {
    revealInvitation();
    return;
  }
  invitation.hidden = invitation.inert = true;
  intro.hidden = intro.inert = false;
  document.body.classList.add("glass-opening");
  showFilm("opening");
  if (replay) enter.focus({ preventScroll: true });
}

enter.addEventListener("click", () => {
  if (!started) startInvitation();
  else if (needsGesture) playFilm();
  else advanceFilm();
});

$("#replay").addEventListener("click", () => {
  startInvitation(true);
});

for (const video of [opening, film]) {
  for (const event of ["ended", "error"]) {
    video.addEventListener(event, () => {
      if (!intro.hidden && started && video === activeVideo()) advanceFilm();
    });
  }
}

for (const button of $$("[data-tab], [data-go]")) {
  button.addEventListener("click", () =>
    showTab(
      button.dataset.tab || button.dataset.go,
      Boolean(button.dataset.go),
    ),
  );
}

function setLanguage(next) {
  language = next;
  document.documentElement.lang = language;
  for (const node of $$("[data-en][data-it]"))
    node.textContent = node.dataset[language];
  for (const button of $$("[data-lang]"))
    button.setAttribute(
      "aria-pressed",
      String(button.dataset.lang === language),
    );
  const labels = copy[language];
  $("#guest-dedication").textContent = labels.guest + guest;
  for (const name of events) {
    $$("select[name=" + name + "] option").forEach(
      (option, index) => (option.textContent = labels.choices[index]),
    );
  }
  $$("select[name=diet] option").forEach(
    (option, index) => (option.textContent = labels.diet[index]),
  );
  $("#reply-status").replaceChildren();
  updateEntryLabel();
}

for (const button of $$("[data-lang]"))
  button.addEventListener("click", () => setLanguage(button.dataset.lang));

$("#reply-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const values = new FormData(event.currentTarget);
  const labels = copy[language];
  const summary = document.createElement("p");
  summary.textContent = labels.thanks(guest);
  const list = document.createElement("ul");
  events.forEach((name, index) => {
    const item = document.createElement("li");
    item.textContent =
      labels.activities[index] + ": " + labels[values.get(name)];
    list.append(item);
  });
  const note = document.createElement("p");
  note.textContent = labels.privacy;
  $("#reply-status").replaceChildren(summary, list, note);
});

setLanguage("en");
document.body.classList.add("glass-opening");
