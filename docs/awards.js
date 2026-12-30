// Awards page: the photos drift to the right in an endless loop, and open larger on click.
// Without this script the photos are a plain strip that scrolls sideways.
(function () {
  const SPEED = 60; // px per second, one whole pixel per frame on a 60 Hz screen
  const strip = document.querySelector(".strip");
  const list = document.querySelector(".awards");
  const toggle = document.querySelector(".strip-toggle");
  const viewer = document.querySelector(".viewer");
  if (!strip || !list || !toggle || !viewer) return;

  const cards = [...list.children];

  // --- The endless strip ---
  // Copies follow the originals, so jumping back by one full set can't be seen.
  for (const image of list.querySelectorAll("img")) image.loading = "eager";
  function addCopy() {
    for (const card of cards) {
      const copy = card.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      copy.querySelector("a").tabIndex = -1;
      list.append(copy);
    }
  }
  addCopy();
  const setWidth = () => list.children[cards.length].offsetLeft - cards[0].offsetLeft;
  while (setWidth() > 0 && list.scrollWidth < setWidth() + window.innerWidth) addCopy();

  let running = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let hovered = false;
  let waitUntil = 0;
  let last = performance.now();
  let position = setWidth();
  strip.scrollLeft = position;

  function wrap(value) {
    const width = setWidth();
    if (value <= 0) return value + width;
    return value > width ? value - width : value;
  }
  function frame(now) {
    const passed = Math.min(now - last, 100) / 1000;
    last = now;
    const still = !running || hovered || viewer.open || now < waitUntil || strip.querySelector(":focus-visible");
    if (still) {
      const wrapped = wrap(strip.scrollLeft);
      if (wrapped !== strip.scrollLeft && now >= waitUntil) strip.scrollLeft = wrapped;
      position = strip.scrollLeft;
    } else {
      position = wrap(position - SPEED * passed);
      strip.scrollLeft = position;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Hold still under the mouse or a finger, so a photo is easy to hit.
  strip.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") hovered = true; });
  strip.addEventListener("pointerleave", () => { hovered = false; });
  strip.addEventListener("touchstart", () => { waitUntil = Infinity; }, { passive: true });
  for (const type of ["touchend", "touchcancel"]) {
    strip.addEventListener(type, () => { waitUntil = performance.now() + 2500; }, { passive: true });
  }

  function showToggle() { toggle.textContent = running ? "Pause" : "Play"; }
  toggle.addEventListener("click", function () {
    running = !running;
    showToggle();
  });
  showToggle();
  toggle.hidden = false;

  // --- The large view ---
  const photo = viewer.querySelector("img");
  const title = viewer.querySelector("h2");
  const detail = viewer.querySelector("p");
  let current = 0;

  function show(index) {
    current = (index + cards.length) % cards.length;
    const card = cards[current];
    const small = card.querySelector("img");
    photo.src = card.querySelector("a").href;
    photo.alt = small.alt;
    photo.width = small.getAttribute("width");
    photo.height = small.getAttribute("height");
    title.textContent = card.querySelector("h2").textContent;
    detail.textContent = [...card.querySelectorAll("p")].map((p) => p.textContent.trim()).join(", ");
    viewer.dataset.medal = card.className;
  }

  list.addEventListener("click", function (event) {
    const link = event.target.closest("a.frame");
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (link.tabIndex < 0) link.blur(); // a copy shouldn't get the focus back later
    show([...list.children].indexOf(link.closest("li")));
    viewer.showModal();
  });
  viewer.querySelector(".viewer-previous").addEventListener("click", () => show(current - 1));
  viewer.querySelector(".viewer-next").addEventListener("click", () => show(current + 1));
  viewer.querySelector(".viewer-close").addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", (event) => { if (event.target === viewer) viewer.close(); }); // the dark area
  viewer.addEventListener("keydown", function (event) {
    if (event.key === "ArrowLeft") show(current - 1);
    if (event.key === "ArrowRight") show(current + 1);
  });
})();
