// Runs a dot round the hero track at the pace of each time in "Running bests".
// One pass of the track is one 400 m lap, played SPEED times faster than real life.
(function () {
  const SPEED = 5;
  const HALF_MARATHON_KM = 21.0975;

  const track = document.querySelector(".track");
  const panel = document.querySelector(".pace");
  const bests = [...document.querySelectorAll(".results tr")].map(function (row) {
    const name = row.querySelector("th").textContent.trim();
    const seconds = row.querySelector(".time").textContent.trim()
      .split(":").reduce((total, part) => total * 60 + Number(part), 0);
    const km = name === "21K" ? HALF_MARATHON_KM : parseFloat(name);
    return { name, perKm: seconds / km, lap: (seconds / km) * 0.4 };
  });
  if (!track || !panel || !bests.length || !CSS.supports("offset-path", "path('M0 0L1 1')")) return;

  const dot = document.createElement("span");
  dot.className = "runner no-print";
  dot.setAttribute("aria-hidden", "true");
  track.append(dot);

  // Follows the middle of the inside lane, anticlockwise like a real race.
  function draw() {
    const band = getComputedStyle(track, "::before");
    const lane = parseFloat(getComputedStyle(dot).getPropertyValue("--lane"));
    const height = track.clientHeight;
    const right = track.clientWidth - parseFloat(band.right);
    const bend = Math.min(parseFloat(band.borderTopRightRadius), height / 2);
    const inset = lane * 5.5;
    const r = bend - inset;
    dot.style.offsetPath = `path("M -20 ${height - inset} L ${right - bend} ${height - inset} ` +
      `A ${r} ${r} 0 0 0 ${right - inset} ${height - bend} L ${right - inset} ${bend} ` +
      `A ${r} ${r} 0 0 0 ${right - bend} ${inset} L -20 ${inset}")`;
  }
  draw();
  new ResizeObserver(draw).observe(track);

  const first = bests[0];
  const run = dot.animate(
    [{ offsetDistance: "0%" }, { offsetDistance: "100%" }],
    { duration: (first.lap / SPEED) * 1000, iterations: Infinity }
  );

  const choices = panel.querySelector(".pace-choices");
  const readout = panel.querySelector(".pace-readout");
  const toggle = panel.querySelector(".pace-toggle");

  function choose(best) {
    run.updatePlaybackRate(first.lap / best.lap); // changes speed without a jump
    const perKm = Math.round(best.perKm);
    readout.textContent = `${Math.floor(perKm / 60)}:${String(perKm % 60).padStart(2, "0")} per km, ` +
      `${Math.round(best.lap)} seconds a lap. Shown ${SPEED} times faster.`;
    for (const button of choices.children) {
      button.setAttribute("aria-pressed", String(button.textContent === best.name));
    }
  }

  for (const best of bests) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = best.name;
    button.addEventListener("click", () => choose(best));
    choices.append(button);
  }

  function setRunning(on) {
    if (on) run.play(); else run.pause();
    toggle.textContent = on ? "Pause" : "Run";
  }
  toggle.addEventListener("click", () => setRunning(toggle.textContent === "Run"));

  choose(first);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    run.currentTime = (first.lap / SPEED) * 500; // rest on the bend until asked to run
    setRunning(false);
  } else {
    setRunning(true);
  }
  panel.hidden = false;
})();
