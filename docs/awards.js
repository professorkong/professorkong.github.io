// Awards page: the photos drift to the right in an endless loop, and open larger on click.
// Without this script the photos are a plain strip that scrolls sideways.
(function () {
  const SECONDS_PER_PHOTO = 5;
  const strip = document.querySelector(".strip");
  const list = document.querySelector(".awards");
  const toggle = document.querySelector(".strip-toggle");
  const viewer = document.querySelector(".viewer");
  if (!strip || !list || !toggle || !viewer) return;

  const cards = [...list.children];

  // --- The endless strip ---
  // Copies follow the originals. The strip stays between half a set and one and a half sets
  // from its start, so there are always photos on both sides and the jump back can't be seen.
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
  while (setWidth() > 0 && list.scrollWidth < 2 * setWidth() + window.innerWidth) addCopy();

  let running = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let waitUntil = 0; // set while a visitor moves the strip by hand
  let last = performance.now();
  let position = setWidth();
  strip.scrollLeft = position;

  function wrap(value) {
    const width = setWidth();
    if (value < width / 2) return value + width;
    return value >= width * 1.5 ? value - width : value;
  }
  function frame(now) {
    const passed = Math.min(now - last, 100) / 1000;
    last = now;
    const speed = setWidth() / cards.length / SECONDS_PER_PHOTO; // px per second
    const focused = strip.querySelector(":focus-visible"); // someone is tabbing through the photos
    if (focused || now < waitUntil) {
      position = strip.scrollLeft;
    } else {
      const move = running && !viewer.open ? speed * passed : 0;
      const next = wrap((move ? position : strip.scrollLeft) - move);
      if (next !== position) strip.scrollLeft = next;
      position = next;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // A swipe or a sideways scroll takes over, then the strip carries on by itself.
  strip.addEventListener("touchstart", function () {
    waitUntil = Infinity;
    strip.scrollLeft = wrap(strip.scrollLeft);
  }, { passive: true });
  for (const type of ["touchend", "touchcancel"]) {
    strip.addEventListener(type, () => { waitUntil = performance.now() + 1500; }, { passive: true });
  }
  strip.addEventListener("wheel", function (event) {
    if (event.deltaX || event.shiftKey) waitUntil = performance.now() + 1000;
  }, { passive: true });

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
    if (event.detail > 0) link.blur(); // or closing the photo gives the link focus, which holds the strip still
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
