const editions = {
  complete: {
    edition: "The Complete Wedding Website",
    first: "Amelia",
    second: "Oliver",
    setting: "Casa delle Querce · Val d’Orcia, Italy",
    program: "Wedding weekend",
    seal: "Tuscany",
    description:
      "Three days in the Tuscan hills, from the first aperitif to Sunday brunch.",
    dress: "Elegant formal attire in soft, natural tones.",
    colors: ["#e8ddcc", "#c3b29c", "#a89a88", "#5c5146"],
  },
  ivory: {
    edition: "The Ivory Edition",
    first: "Clara",
    second: "Julian",
    setting: "The Orangerie · Provence, France",
    program: "The celebration",
    seal: "Provence",
    description:
      "An elegant gathering in the garden and dinner under the trees.",
    dress: "Elegant formal attire in soft neutrals and refined textures.",
    colors: ["#e8ddcc", "#c3b29c", "#a89a88", "#5c5146"],
  },
  nocturne: {
    edition: "The Nocturne Edition",
    first: "Isabel",
    second: "Theodore",
    setting: "The Aster House · Edinburgh, Scotland",
    program: "The evening",
    seal: "After dark",
    description:
      "Vows at dusk, followed by candlelit dinner and dancing into the night.",
    dress: "Evening formal attire in deep tones and classic silhouettes.",
    colors: ["#37262d", "#6a384b", "#9f8c85", "#d9c9b8"],
  },
};
const requested = new URLSearchParams(location.search).get("edition");
const key = Object.hasOwn(editions, requested) ? requested : "ivory";
const edition = editions[key];
const copy = {
  ...edition,
  initials: edition.first[0] + " / " + edition.second[0],
  couple: edition.first + " & " + edition.second,
};

document.body.classList.add(key, "portfolio-demo");
document.title = copy.edition + " · " + copy.couple + " | LIA ARMONÍA";
for (const el of document.querySelectorAll("[data-bind]")) {
  el.textContent = copy[el.dataset.bind];
}
for (const el of document.querySelectorAll(".demo-extra")) {
  el.hidden = key !== "complete";
}

const swatches = document.getElementById("swatches");
for (const color of edition.colors) {
  const swatch = document.createElement("span");
  swatch.style.backgroundColor = color;
  swatch.setAttribute("aria-hidden", "true");
  swatches.append(swatch);
}

if (key === "nocturne") {
  const programme = [
    ["18:30", "Arrival", "A glass of champagne in the drawing room."],
    ["19:00", "Vows at dusk", "Join us in the candlelit gallery."],
    ["20:00", "Dinner by candlelight", "Supper together in the long room."],
    ["22:00", "After dark", "Music and dancing until midnight."],
  ];
  for (const [index, item] of [
    ...document.querySelectorAll(".program li"),
  ].entries()) {
    const [time, title, description] = programme[index];
    item.querySelector("time").textContent = time;
    item.querySelector("strong").textContent = title;
    item.querySelector("p").textContent = description;
  }
}

const opening = document.getElementById("opening");
const site = document.getElementById("site");
const open = document.getElementById("open");
const heading = document.getElementById("invitation-heading");

function showInvitation(show, focus = true) {
  opening.hidden = opening.inert = show;
  site.hidden = site.inert = !show;
  if (focus) {
    window.scrollTo(0, 0);
    (show ? heading : open).focus({ preventScroll: true });
  }
}

open.addEventListener("click", () => {
  history.pushState(null, "", "#invitation");
  showInvitation(true);
});
document.getElementById("replay").addEventListener("click", () => {
  history.pushState(null, "", location.pathname + location.search);
  showInvitation(false);
});
window.addEventListener("popstate", () =>
  showInvitation(Boolean(location.hash), false),
);
showInvitation(Boolean(location.hash), false);

const form = document.getElementById("reply");
const name = form.elements.name;
const additionalEvents = document.getElementById("additional-events");
const status = document.getElementById("reply-status");
form.addEventListener("change", () => {
  additionalEvents.disabled = form.elements.attending.value === "no";
});
name.addEventListener("input", () => name.setCustomValidity(""));
form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!name.value.trim()) {
    name.setCustomValidity("Enter a fictional name.");
    name.reportValidity();
    return;
  }
  const reply =
    form.elements.attending.value === "yes"
      ? "Accepts with pleasure."
      : "Declines with regret.";
  status.textContent = reply + " No response was sent or stored.";
  form.reset();
  additionalEvents.disabled = false;
});

document.getElementById("commission").href =
  "../invitations.html?edition=" +
  encodeURIComponent(edition.edition) +
  "#invitation-request";
