// Runs a dot round the hero track at the pace of each time in "Running bests".
// One pass of the track is one 400 m lap, played SPEED times faster than real life.
// A visitor can enter a 5K time to put a second dot on the track beside it.
(function () {
  const SPEED = 5;
  const HALF_MARATHON_KM = 21.0975;
  const MY_LANE = 1; // counted from the inside
  const GUEST_LANE = 3; // leaves a gap, so the dots never cover each other

  const track = document.querySelector(".track");
  const panel = document.querySelector(".pace");
  const bests = [...document.querySelectorAll(".results tr")].map(function (row) {
    const name = row.querySelector("th").textContent.trim();
    const seconds = row.querySelector(".time").textContent.trim()
      .split(":").reduce((total, part) => total * 60 + Number(part), 0);
    const km = name === "21K" ? HALF_MARATHON_KM : parseFloat(name);
    return { name, ...paceOf(seconds, km) };
  });
  if (!track || !panel || !bests.length || !CSS.supports("offset-path", "path('M0 0L1 1')")) return;

  function paceOf(seconds, km) {
    return { perKm: seconds / km, lap: (seconds / km) * 0.4 };
  }
  function describe(pace) {
    const perKm = Math.round(pace.perKm);
    return `${Math.floor(perKm / 60)}:${String(perKm % 60).padStart(2, "0")} per km, ` +
      `${Math.round(pace.lap)} seconds a lap.`;
  }

  // --- Dots on the track ---
  const dots = [];

  // Each dot follows the middle of its lane, anticlockwise like a real race.
  function draw() {
    const band = getComputedStyle(track, "::before");
    const lane = parseFloat(getComputedStyle(track).getPropertyValue("--lane"));
    const height = track.clientHeight;
    const right = track.clientWidth - parseFloat(band.right);
    const bend = Math.min(parseFloat(band.borderTopRightRadius), height / 2);
    for (const dot of dots) {
      const inset = lane * (6.5 - dot.lane);
      const r = bend - inset;
      dot.element.style.offsetPath = `path("M -20 ${height - inset} L ${right - bend} ${height - inset} ` +
        `A ${r} ${r} 0 0 0 ${right - inset} ${height - bend} L ${right - inset} ${bend} ` +
        `A ${r} ${r} 0 0 0 ${right - bend} ${inset} L -20 ${inset}")`;
    }
  }
  new ResizeObserver(draw).observe(track);

  function addDot(lane, className) {
    const element = document.createElement("span");
    element.className = `runner no-print ${className}`;
    element.setAttribute("aria-hidden", "true");
    track.append(element);
    dots.push({ element, lane });
    draw();
    return element;
  }
  function runLaps(element, pace) {
    return element.animate(
      [{ offsetDistance: "0%" }, { offsetDistance: "100%" }],
      { duration: (pace.lap / SPEED) * 1000, iterations: Infinity }
    );
  }

  const first = bests[0];
  const myRun = runLaps(addDot(MY_LANE, "me"), first);
  let guestDot = null;
  let guestRun = null;

  // --- Controls ---
  const choices = panel.querySelector(".pace-choices");
  const readout = panel.querySelector(".pace-readout");
  const toggle = panel.querySelector(".pace-toggle");

  function choose(best) {
    myRun.updatePlaybackRate(first.lap / best.lap); // changes speed without a jump
    readout.textContent = `Me: ${describe(best)} Shown ${SPEED} times faster.`;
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

  let inView = true;
  function setRunning(on) {
    for (const run of [myRun, guestRun]) {
      if (run && on && inView) run.play();
      else if (run) run.pause();
    }
    toggle.textContent = on ? "Pause" : "Run";
  }
  // The dots rest while the track is off screen, so they never slow down scrolling.
  new IntersectionObserver(function (entries) {
    inView = entries.at(-1).isIntersecting;
    setRunning(toggle.textContent === "Pause");
  }).observe(track);
  toggle.addEventListener("click", () => setRunning(toggle.textContent === "Run"));

  // --- The visitor's dot ---
  const form = panel.querySelector(".guest");
  const { minutes, seconds } = form.elements;
  const guestReadout = form.querySelector(".guest-readout");

  // Gives the time in seconds, or a message about what to change.
  function readTime() {
    const typed = minutes.value.trim().match(/^(\d{1,2})[:.](\d{1,2})$/); // 25:30 in the first box
    if (typed) [, minutes.value, seconds.value] = typed;
    const min = minutes.value.trim();
    const sec = seconds.value.trim() || "0";
    const total = Number(min) * 60 + Number(sec);
    if (!/^\d+$/.test(sec) || Number(sec) > 59) return { wrong: seconds, message: "Enter 0 to 59 seconds." };
    if (!/^\d+$/.test(min) || total < 12 * 60 || total > 90 * 60) {
      return { wrong: minutes, message: "Enter a time from 12 to 90 minutes." };
    }
    seconds.value = sec.padStart(2, "0");
    return { total };
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    const time = readTime();
    for (const input of [minutes, seconds]) input.setAttribute("aria-invalid", String(input === time.wrong));
    guestReadout.classList.toggle("wrong", Boolean(time.wrong));
    if (time.wrong) {
      guestReadout.textContent = time.message;
      time.wrong.focus();
      return;
    }
    const pace = paceOf(time.total, 5);
    guestReadout.textContent = `You: ${describe(pace)}`;
    form.querySelector("button").focus({ preventScroll: true }); // puts a phone's keyboard away

    // Both start together, over the same distance.
    choose(first);
    if (guestRun) guestRun.cancel();
    guestDot = guestDot || addDot(GUEST_LANE, "you");
    guestRun = runLaps(guestDot, pace);
    myRun.currentTime = 0;
    setRunning(true);
  });
  // A click selects the number, so typing replaces it. The Tab key does that by itself.
  for (const input of [minutes, seconds]) input.addEventListener("click", () => input.select());

  choose(first);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    myRun.currentTime = (first.lap / SPEED) * 500; // rest on the bend until asked to run
    setRunning(false);
  } else {
    setRunning(true);
  }
  panel.hidden = false;
})();
