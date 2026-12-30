// "Race me": a one-button race over 50 metres. Each tap moves the visitor 1 metre.
// The other runner keeps the real 5K pace from the "Running bests" table.
(function () {
  const METRES = 50;
  const COUNT_STEP = 700; // ms between 3, 2, 1
  const REST = 1500; // ms before "Race again", so fast tapping can't restart by accident
  const BEST_KEY = "race-best";

  const root = document.querySelector(".race");
  const row = [...document.querySelectorAll(".results tr")]
    .find((tr) => tr.querySelector("th").textContent.trim() === "5K");
  if (!root || !row) return;

  const seconds5k = row.querySelector(".time").textContent.trim()
    .split(":").reduce((total, part) => total * 60 + Number(part), 0);
  const rivalTime = (seconds5k / 5000) * METRES * 1000;

  const button = root.querySelector(".race-button");
  const you = root.querySelector(".race-you");
  const rival = root.querySelector(".race-rival");
  const clock = root.querySelector(".race-clock");
  const result = root.querySelector(".race-result");
  const best = root.querySelector(".race-best");

  let state = "ready"; // ready, counting, running, resting
  let metres = 0;
  let startedAt = 0;
  let timer = 0;

  const inSeconds = (ms) => (ms / 1000).toFixed(1);

  function readBest() {
    try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (error) { return 0; }
  }
  function saveBest(ms) {
    try { localStorage.setItem(BEST_KEY, String(ms)); } catch (error) { /* private mode: just don't keep it */ }
  }
  function showBest(ms) {
    best.textContent = ms ? `Your best: ${inSeconds(ms)} s` : "";
  }

  function draw(elapsed) {
    you.style.setProperty("--at", metres / METRES);
    rival.style.setProperty("--at", Math.min(1, elapsed / rivalTime));
    clock.textContent = `${inSeconds(elapsed)} s`;
  }

  function setState(next, label) {
    state = next;
    root.dataset.state = next;
    button.textContent = label;
    button.setAttribute("aria-disabled", String(next === "counting" || next === "resting"));
  }

  function countDown(left) {
    if (left === 0) {
      setState("running", "Tap!");
      startedAt = performance.now();
      requestAnimationFrame(frame);
      return;
    }
    setState("counting", String(left));
    timer = setTimeout(countDown, COUNT_STEP, left - 1);
  }

  function start() {
    metres = 0;
    draw(0);
    result.textContent = "";
    countDown(3);
  }

  function reset() {
    clearTimeout(timer);
    metres = 0;
    draw(0);
    result.textContent = "";
    setState("ready", "Start race");
  }

  function finish(elapsed, won) {
    draw(elapsed);
    if (won) {
      const before = readBest();
      const isBest = !before || elapsed < before;
      if (isBest) { saveBest(elapsed); showBest(elapsed); }
      result.textContent = `You win! You took ${inSeconds(elapsed)} seconds, I took ${inSeconds(rivalTime)}.` +
        (before && isBest ? " That's your new best." : "");
    } else {
      const left = METRES - metres;
      result.textContent = `I win this one. You had ${left} ${left === 1 ? "metre" : "metres"} to go.`;
    }
    root.dataset.winner = won ? "you" : "rival";
    setState("resting", won ? "You win!" : "So close!");
    timer = setTimeout(setState, REST, "ready", "Race again");
  }

  function frame(now) {
    if (state !== "running") return;
    const elapsed = Math.max(0, now - startedAt);
    if (elapsed >= rivalTime) { finish(rivalTime, false); return; }
    draw(elapsed);
    requestAnimationFrame(frame);
  }

  function step() {
    const elapsed = performance.now() - startedAt;
    if (elapsed >= rivalTime) { finish(rivalTime, false); return; }
    metres += 1;
    if (metres >= METRES) finish(elapsed, true);
    else draw(elapsed);
  }

  // Fingers and mouse count on the way down, so two thumbs both work.
  button.addEventListener("pointerdown", function (event) {
    if (state === "running" && event.button === 0) step();
  });
  button.addEventListener("click", function (event) {
    if (state === "ready") start();
    else if (state === "running" && event.detail === 0) step(); // screen readers send clicks only
  });
  // Space or Enter works anywhere on the page during a race. Holding the key down doesn't.
  function isRaceKey(event) {
    return state !== "ready" && (event.key === " " || event.key === "Enter");
  }
  window.addEventListener("keydown", function (event) {
    if (!isRaceKey(event)) return;
    event.preventDefault();
    if (state === "running" && !event.repeat) step();
  });
  window.addEventListener("keyup", function (event) {
    if (isRaceKey(event)) event.preventDefault();
  });
  button.addEventListener("contextmenu", (event) => event.preventDefault());
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && (state === "running" || state === "counting")) reset();
  });

  root.querySelector(".race-target").textContent = inSeconds(rivalTime);
  showBest(readBest());
  reset();
  root.hidden = false;
})();
