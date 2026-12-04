(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const guest = "Alex & Morgan";
  const gate = $("#opening");
  const site = $("#site");
  const video = $("#opening-film");
  const open = $("#open");
  const replay = $("#replay");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  $("#recipient").textContent = "For " + guest;
  $("#personal").textContent = "An invitation for " + guest;
  $("#reply-recipient").textContent = guest;

  function enter() {
    video.pause();
    gate.hidden = gate.inert = true;
    site.hidden = site.inert = false;
    document.body.style.overflow = "";
    window.scrollTo(0, 0);
    site.querySelector("h2").focus({ preventScroll: true });
  }

  open.onclick = () => {
    if (reducedMotion.matches || video.error) {
      enter();
      return;
    }
    open.disabled = true;
    if (video.readyState > 0) video.currentTime = 0;
    video.hidden = false;
    gate.classList.add("video-playing");
    video.play().catch(() => {
      if (!gate.hidden && open.disabled) enter();
    });
  };
  video.onended = enter;
  video.onerror = () => {
    if (!gate.hidden && open.disabled) enter();
  };
  replay.onclick = () => {
    video.hidden = true;
    gate.classList.remove("video-playing");
    gate.hidden = gate.inert = false;
    site.hidden = site.inert = true;
    open.disabled = false;
    document.body.style.overflow = "hidden";
    open.click();
  };

  $("#reply-form").onsubmit = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const summary = document.createElement("p");
    summary.textContent =
      "Thank you, " + guest + ". Here is your preview reply.";
    const list = document.createElement("ul");
    for (const [key, title] of [
      ["welcome", "The welcome"],
      ["wedding", "The wedding"],
      ["brunch", "Farewell brunch"],
    ]) {
      const item = document.createElement("li");
      item.textContent =
        title +
        ": " +
        (form.get(key) === "yes" ? "Attending" : "Unable to attend");
      list.append(item);
    }
    const note = document.createElement("p");
    note.textContent = "No reply has been sent or saved.";
    $("#reply-status").replaceChildren(summary, list, note);
  };

  document.body.style.overflow = "hidden";
})();
