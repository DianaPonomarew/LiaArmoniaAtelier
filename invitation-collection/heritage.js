const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const recipient = "Alex & Morgan";
const filmView = $(".film-view");
const video = $("#storyFilm");
const playFilm = $("#filmContinue");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const reply = $("#quickReplyCard");
const replyPreview = $("#quickSavedCard");
let chapter = 0;
let choice = "yes";

function go(name, moveFocus = true) {
  if (name !== "film") video.pause();
  document.body.classList.toggle("on-film", name === "film");
  const target = $("[data-view=" + name + "]");
  for (const view of $$(".view")) {
    view.classList.toggle("active", view === target);
    view.inert = view !== target;
  }
  target.scrollTop = 0;
  if (name === "reply") {
    reply.hidden = false;
    replyPreview.hidden = true;
    $("#quickGuestError").textContent = "";
  }
  if (moveFocus)
    target
      .querySelector("h1[tabindex], h2[tabindex]")
      ?.focus({ preventScroll: true });
}

function startFilm(replay = false) {
  if (video.error || (reducedMotion.matches && !replay)) {
    go("invitation");
    return;
  }
  go("film", false);
  playFilm.hidden = true;
  if (video.readyState > 0) video.currentTime = 0;
  video.play().catch(() => {
    if (!filmView.classList.contains("active")) return;
    if (video.error) go("invitation");
    else {
      playFilm.hidden = false;
      playFilm.textContent = "Play opening film";
      playFilm.focus({ preventScroll: true });
    }
  });
}

function openInvitation() {
  startFilm();
}

playFilm.addEventListener("click", openInvitation);
$("#openSeal").addEventListener("click", openInvitation);
$("#replayFilm").addEventListener("click", () => {
  startFilm(true);
});

for (const event of ["ended", "error"]) {
  video.addEventListener(event, () => {
    if (filmView.classList.contains("active")) go("invitation");
  });
}

for (const button of $$("[data-go]")) {
  button.addEventListener("click", () => go(button.dataset.go));
}

const chapters = [
  ["The ceremony", "A promise in the gardens.", "5:00 PM", "media-7.jpg"],
  ["Aperitivo", "A toast to the evening.", "5:45 PM", "media-8.jpg"],
  ["Dinner", "An evening around the table.", "7:00 PM", "media-9.jpg"],
  ["Candlelight", "A moment under the stars.", "8:30 PM", "media-10.jpg"],
  ["The celebration", "Dancing into the night.", "9:30 PM", "media-11.jpg"],
];

function renderChapter(index) {
  chapter = (index + chapters.length) % chapters.length;
  const [title, description, time, image] = chapters[chapter];
  $("#chapterNum").textContent = String(chapter + 1).padStart(2, "0") + " / 05";
  $("#chapterTitle").textContent = title;
  $("#chapterSub").textContent = description;
  $("#chapterWhen").textContent = time;
  $("#chapterBg img").src = "assets/heritage/" + image;
  for (const button of $$("[data-idx]")) {
    if (Number(button.dataset.idx) === chapter)
      button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  }
}

for (const button of $$("[data-idx]")) {
  button.addEventListener("click", () =>
    renderChapter(Number(button.dataset.idx)),
  );
}
$("#prevChapter").addEventListener("click", () => renderChapter(chapter - 1));
$("#nextChapter").addEventListener("click", () => renderChapter(chapter + 1));
renderChapter(0);

const detailsToggle = $("#detailsToggle");
const detailsPanel = $("#detailsPanel");
detailsToggle.addEventListener("click", () => {
  detailsPanel.hidden = !detailsPanel.hidden;
  detailsToggle.setAttribute("aria-expanded", String(!detailsPanel.hidden));
});

$("#quickGuestName").textContent = recipient;
$("#personalLine").textContent = "For " + recipient;
$("#gateFor").textContent = "For " + recipient;
const names = recipient
  .split("&")
  .map((name) => name.trim())
  .filter(Boolean);
for (const name of names.length ? names : [recipient]) {
  const button = document.createElement("button");
  button.className = "heritage-button outline";
  button.type = "button";
  button.textContent = name;
  button.setAttribute("aria-pressed", "true");
  button.addEventListener("click", () => {
    button.setAttribute(
      "aria-pressed",
      String(button.getAttribute("aria-pressed") === "false"),
    );
    $("#quickGuestError").textContent = "";
  });
  $("#quickPeople").append(button);
}

for (const button of $$("[data-quick-status]")) {
  button.addEventListener("click", () => {
    choice = button.dataset.quickStatus;
    for (const option of $$("[data-quick-status]"))
      option.setAttribute("aria-pressed", String(option === button));
    $("#quickPeopleSection").hidden = choice === "no";
    $("#quickGuestError").textContent = "";
  });
}

$("#quickSubmit").addEventListener("click", () => {
  if (choice === "yes" && !$("#quickPeople button[aria-pressed=true]")) {
    $("#quickGuestError").textContent = "Choose at least one guest.";
    $("#quickPeople button")?.focus();
    return;
  }
  const title = $("#quickSavedTitle");
  title.textContent =
    choice === "yes"
      ? "We look forward to celebrating."
      : "Thank you for your reply.";
  $("#quickDietary").value = "";
  reply.hidden = true;
  replyPreview.hidden = false;
  title.focus();
});

go("gate", false);
