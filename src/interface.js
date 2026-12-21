const icons = {
  sound: "M3 9h4l5-4v14l-5-4H3z M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14",
  silent: "M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6",
  next: "M9 5l7 7-7 7",
  prev: "M15 5l-7 7 7 7",
  reset: "M3 11a9 9 0 1 1 2 7M3 5v6h6",
  wings: "M2 19 12 3l10 16-10-4zM12 3v12m-3 3-1 3m7-3 1 3",
  orbit: "M18 8a7 7 0 1 0 1 5m-13-1C-6 25 15 14 21 7q4-5-5-2M13 9a1 1 0 1 1 2 0 1 1 0 1 1-2 0",
  scan: "M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l7-7",
  home: "M3 10 12 3l9 7v11h-6v-8H9v8H3z",
  emblem: "M2 18 12 3l10 15-10-4zM4 21l8-3 8 3",
  map: "M3 5L9 3 15 5 21 3V19L15 21 9 19 3 21ZM9 3V19M15 5V21",
  glide: "M2 8L12 4 22 8 15 11 12 19 9 11Z M12 4V19",
  play: "M6 4L20 12 6 20Z",
  stop: "M5 5H19V19H5Z",
  pause: "M8 5V19M16 5V19",
  mix: "M4 7H7M11 7H20M4 17H13M17 17H20M8 4V10M16 14V20",
  book: "M12 6Q7 3 3 5V19Q7 17 12 20Q17 17 21 19V5Q17 3 12 6V20",
  help: "M12 21A9 9 0 1 1 12.01 21M9 9A3 3 0 1 1 14 11.2Q12 12.4 12 14M12 17H12.05",
  expand: "M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15",
  compact: "M4 9H9V4M15 4V9H20M20 15H15V20M9 20V15H4",
  system: "M12 21A9 9 0 1 0 12 3A9 9 0 0 0 12 21M12 15A3 3 0 1 0 12 9A3 3 0 0 0 12 15M3 7L6 10 9 7",
  land: "M12 3V15M6 10L12 16 18 10M4 20H20",
  launch: "M12 16V4M6 10L12 4 18 10M4 20H20",
  jump: "M5 12L12 5 19 12M5 19L12 12 19 19",
  diamond: "M12 2L21 12 12 22 3 12Z M12 10V14M10 12H14",
  shuffle:
    "M3 6H6C12 6 12 18 18 18H21M17 14L21 18 17 22M3 18H6C8 18 9 16 10 14M14 9Q16 6 18 6H21M17 2L21 6 17 10",
  close: "M5 5L19 19M5 19L19 5",
};
function icon(el, name) {
  el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[name] + '"/></svg>';
}
for (const el of document.querySelectorAll("i[data-icon]")) icon(el, el.dataset.icon);
const sheet = $("#sheet"),
  mixer = $("#mixer"),
  land = $("#land"),
  cards = [],
  thumbs = [];
let notification = 0;
function notify(message) {
  const toast = $("#notice");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(notification);
  notification = setTimeout(() => (toast.hidden = true), 3400);
}
function makeThumbnail(i, image) {
  const thumb = surface(112, 56);
  thumb.drawImage(image, 0, 0, 112, 56);
  thumbs[i] = "url(" + thumb.canvas.toDataURL() + ")";
  cards[i].firstElementChild.style.backgroundImage = thumbs[i];
}
function badge(i) {
  const el = document.createElement("span");
  el.className = "orb" + (i === 4 ? " saturn" : "");
  el.style.setProperty("--orb", color(palette[i]));
  el.style.backgroundImage = thumbs[i] || "";
  el.setAttribute("aria-hidden", "true");
  return el;
}
for (const p of bodies) {
  const i = p.i,
    btn = document.createElement("button");
  btn.className = "world";
  btn.append(badge(i), document.createTextNode(labels[i]));
  btn.title = "Visit " + labels[i] + " (" + (i + 1) + ") · " + names[i] + " every " + p.period + " beats";
  btn.setAttribute("aria-label", "Visit " + labels[i]);
  btn.addEventListener("click", () => {
    if (sfxOn || playing) audition(p);
    visit(i);
    canvas.focus({ preventScroll: true });
  });
  btn.addEventListener("keydown", (ev) => {
    if (!["ArrowLeft", "ArrowRight"].includes(ev.key)) return;
    ev.preventDefault();
    ev.stopPropagation();
    p.hit = mod(p.hit + (ev.key === "ArrowLeft" ? 0.25 : -0.25), p.period);
    p.last = -100;
    save();
    wake();
    notify(names[i] + " · Beat " + p.hit + " of " + p.period);
  });
  btn.addEventListener("focus", () => {
    if (btn.matches(":focus-visible")) focusedWorld = i;
    wake();
  });
  btn.addEventListener("blur", () => {
    focusedWorld = -1;
    wake();
  });
  $("#destinations").append(btn);
  cards.push(btn);
}
function updateRecords() {
  $("#tally").textContent = discovered.size + " / " + totalSites;
  cards.forEach((card, i) => {
    const count = foundHere(i);
    card.classList.toggle("found", count > 0);
    card.classList.toggle("complete", count === 4);
  });
}
function updateInstruments() {
  if (passage || ground) return;
  const i = landingTarget(),
    key = mode + "-" + i;
  if (root.dataset.view === key) return;
  root.dataset.view = key;
  root.classList.toggle("aiming", mode === "fly" || Number(mode) >= 0);
  $("#land span").textContent = "Land on " + labels[i];
  $("[data-act=home]").setAttribute("aria-pressed", String(mode === "system"));
  for (let n = 0; n < 6; n++) cards[n].setAttribute("aria-pressed", String(mode === String(n)));
  $(".readout").classList.toggle("active", mode !== "system");
  $("#phase").textContent = mode === "fly" ? "Free flight" : "In orbit";
  $("#location").textContent = mode === "fly" ? "Astra" : mode === "-1" ? "Sun" : labels[i];
  $("#details").textContent =
    mode === "fly"
      ? "Aim at a planet · Hold W to land"
      : mode === "-1"
        ? "Star · No landing site"
        : regions[i] + " · " + names[i];
}
function dismissMenus() {
  mixer.hidden = true;
  $("#mix").setAttribute("aria-expanded", "false");
}
function prepareSheet() {
  if (document.pointerLockElement) document.exitPointerLock();
  $("#raceSheet").hidden = true;
  sheet.classList.remove("briefing");
  $("#close").hidden = false;
  dismissMenus();
  releaseKeys();
  drag = null;
  pointerMap.clear();
  $("#atlas").hidden = true;
  sheet.classList.remove("mapping", "listening");
}
function openSheet(log) {
  prepareSheet();
  $("#guide").hidden = log;
  $("#records").hidden = !log;
  $("#sheetTitle").textContent = !log
    ? "Controls"
    : discovered.size === totalSites
      ? "Journey complete"
      : "Flight log";
  if (log) {
    sheet.classList.add("listening");
    drawJourney();
    renderRecords();
    const list = $("#entries");
    list.replaceChildren();
    labels.forEach((name, i) => {
      const item = document.createElement("div");
      const found = surfaceSiteNames(i).filter((_, j) => discovered.has(siteId(i, j)));
      item.className = "entry" + (found.length === 4 ? " complete" : "");
      const title = document.createElement("span"),
        mark = document.createElement("small"),
        tally = document.createElement("span");
      title.textContent = name;
      mark.textContent = found.join(" · ") || "Unexplored";
      tally.textContent = found.length + " / 4";
      item.append(badge(i), title, mark, tally);
      list.append(item);
    });
  }
  sheet.showModal();
  sheet.scrollTop = 0;
}
$("#mix").addEventListener("click", () => {
  mixer.hidden = !mixer.hidden;
  $("#mix").setAttribute("aria-expanded", String(!mixer.hidden));
});
document.addEventListener("pointerdown", (ev) => {
  if (!ev.target.closest(".audio")) dismissMenus();
});
$("#help").addEventListener("click", () => openSheet(false));
$("#journal").addEventListener("click", () => openSheet(true));
$("#close").addEventListener("click", () => sheet.close());
sheet.addEventListener("click", (ev) => {
  if (ev.target === sheet) {
    const r = sheet.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)
      sheet.close();
  }
});
$("#listen").addEventListener("click", playJourney);
sheet.addEventListener("close", () => {
  finishJourney();
  canvas.focus({ preventScroll: true });
});
$("#homeSmall").addEventListener("click", () => visit("system"));
$("#leap").addEventListener("click", jump);
$("#lift").addEventListener("click", () => (ground?.gliding ? startClimb(ground, true) : changeAltitude()));
land.addEventListener("click", changeAltitude);
const expand = $("#expand");
if (!document.fullscreenEnabled) expand.hidden = true;
expand.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await root.requestFullscreen();
  } catch {
    notify("Full screen is unavailable in this browser");
  }
});
document.addEventListener("fullscreenchange", () => {
  const active = !!document.fullscreenElement;
  icon($("#expand i"), active ? "compact" : "expand");
  expand.setAttribute("aria-label", active ? "Exit full screen" : "Enter full screen");
});
updateRecords();
