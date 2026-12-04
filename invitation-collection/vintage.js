(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const guest = "Alex & Morgan";
  const intro = $("vintage-intro");
  const invitation = $("vintage-invitation");
  const film = $("vintage-opening");
  const open = $("vintage-open");
  const replay = $("vintage-replay");

  $("vintage-guest").textContent = "For " + guest;
  replay.hidden = false;

  function enter() {
    film.pause();
    intro.hidden = intro.inert = true;
    invitation.hidden = invitation.inert = false;
    invitation.classList.add("vintage-revealed");
    window.scrollTo(0, 0);
    $("vintage-title").focus({ preventScroll: true });
  }

  function playFilm() {
    open.hidden = true;
    if (film.error) {
      enter();
      return;
    }
    film.play().catch(() => {
      if (!intro.hidden) open.hidden = false;
    });
  }

  function start() {
    if (film.error) return;
    invitation.hidden = invitation.inert = true;
    invitation.classList.remove("vintage-revealed");
    intro.hidden = intro.inert = false;
    if (film.readyState > 0) film.currentTime = 0;
    playFilm();
  }

  open.addEventListener("click", () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) enter();
    else playFilm();
  });
  replay.addEventListener("click", start);
  film.addEventListener("ended", enter);
  film.addEventListener("error", () => {
    if (!intro.hidden) open.hidden = false;
  });

  $("vintage-reply").addEventListener("submit", (event) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const nameInput = $("vintage-name");
    const name = String(fields.get("name") || "").trim();
    if (!name) {
      nameInput.setCustomValidity("Enter your name.");
      nameInput.reportValidity();
      return;
    }
    const attending =
      fields.get("attendance") === "yes" ? "Attending." : "Unable to attend.";
    $("vintage-reply-status").textContent =
      "Thank you, " + name + ". " + attending + " No reply was sent or saved.";
  });
  $("vintage-name").addEventListener("input", (event) =>
    event.currentTarget.setCustomValidity(""),
  );

  // Midnight in Europe/Rome. The demo supplies a wedding date but no event start for the countdown.
  const weddingDay = Date.parse("2027-08-21T00:00:00+02:00");
  const countdown = $("vintage-countdown");
  function updateCountdown() {
    const seconds = Math.max(0, Math.floor((weddingDay - Date.now()) / 1000));
    countdown.hidden = seconds === 0;
    $("vintage-expired").hidden = seconds > 0;
    $("vintage-days").textContent = String(Math.floor(seconds / 86400));
    $("vintage-hours").textContent = String(
      Math.floor(seconds / 3600) % 24,
    ).padStart(2, "0");
    $("vintage-minutes").textContent = String(
      Math.floor(seconds / 60) % 60,
    ).padStart(2, "0");
    $("vintage-seconds").textContent = String(seconds % 60).padStart(2, "0");
  }
  updateCountdown();
  window.setInterval(updateCountdown, 1000);
})();
