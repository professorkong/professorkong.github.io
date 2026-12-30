// Coach Kong: draws the sample weeks, opens the award photos, writes the visitor's
// first message, copies the account number and the LINE ID, and sends the sign-up form.
// Nothing else is stored or sent. Without this script all weeks and plain contact links show.
(function () {
  // --- Sample week ---
  // The page lists every session of each goal. The visitor's choices decide which ones
  // show and on which day; a 5K time adds the pace to run them at.
  const weekdays = ["จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์", "อาทิตย์"];
  const planner = document.querySelector(".planner");
  const legend = document.querySelector(".legend");
  const best = planner.querySelector(".best");
  const bestStatus = best.querySelector("[role=status]");
  const dayInputs = [...planner.querySelectorAll('[name="plan-days"]')];
  const plans = [...document.querySelectorAll(".plan")].map(function (box) {
    const sessions = [...box.querySelectorAll("[data-on]")].map(function (row) {
      const on = new Map(row.dataset.on.split(" ").map((pair) => pair.split(":").map(Number)));
      const graph = document.createElement("span");
      graph.className = "graph";
      graph.setAttribute("aria-hidden", "true");
      row.querySelector(".time").before(graph);
      const pace = document.createElement("small");
      pace.className = "pace";
      row.querySelector(".what").append(pace);
      return { row, on, graph, pace, summary: row.querySelector("summary") };
    });
    const able = sessions.flatMap(({ on }) => [...on.keys()]); // the numbers of days this goal has a week for
    return { box, sessions, least: Math.min(...able), most: Math.max(...able) };
  });

  // "10e 6x(2f 1.5w) 10e" becomes a list of { minutes, effort }
  function readSteps(text) {
    return text
      .replace(/(\d+)x\(([^)]+)\)/g, (_, times, round) => Array(Number(times)).fill(round).join(" "))
      .split(" ")
      .map((step) => ({ minutes: parseFloat(step), effort: step.slice(-1) }));
  }
  function drawBars(graph, steps) {
    graph.replaceChildren(...steps.map(function ({ minutes, effort }) {
      const bar = document.createElement("i");
      bar.className = effort;
      bar.style.flexGrow = minutes;
      return bar;
    }));
  }
  const skyline = document.querySelector(".skyline");
  drawBars(skyline, readSteps(skyline.dataset.steps));

  const sum = (steps) => steps.reduce((total, step) => total + step.minutes, 0);
  const toFive = (minutes) => Math.round(minutes / 5) * 5;
  function hours(minutes) {
    const h = Math.floor(minutes / 60), m = minutes % 60;
    return [h && `${h} ชั่วโมง`, m && `${m} นาที`].filter(Boolean).join(" ");
  }
  function clock(minutes, step = 1) { // 5.27 becomes "5:16"
    const seconds = Math.round((minutes * 60) / step) * step;
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }

  // Minutes per km from a 5K time, by Jack Daniels' formula: the time gives a fitness
  // score, and each kind of running uses a share of it. 10K and half marathon paces are by Riegel's formula.
  function pacesFrom(time) {
    const speed = 5000 / time;
    const share = 0.8 + 0.1894393 * Math.exp(-0.012778 * time) + 0.2989558 * Math.exp(-0.1932605 * time);
    const fitness = (-4.6 + 0.182258 * speed + 0.000104 * speed ** 2) / share;
    const at = (part) => 1000 / ((-0.182258 + Math.sqrt(0.182258 ** 2 + 4 * 0.000104 * (fitness * part + 4.6))) / (2 * 0.000104));
    const raceFor = (km) => (time * (km / 5) ** 1.06) / km;
    return { easy: [at(0.7), at(0.62)], tempo: [at(0.88)], five: [time / 5], ten: [raceFor(10)], half: [raceFor(21.0975)] };
  }
  // The 5K time in minutes; null when empty, NaN when it is not a time we can use
  function readBest() {
    const [minutes, seconds] = [".minutes", ".seconds"].map((name) => best.querySelector(name).value.trim());
    if (!minutes && !seconds) return null;
    if (!/^\d+$/.test(minutes) || !/^\d*$/.test(seconds) || Number(seconds) > 59) return NaN;
    const time = Number(minutes) + Number(seconds) / 60;
    return time >= 13 && time <= 40 ? time : NaN;
  }

  const chosen = (name) => planner.querySelector(`[name="${name}"]:checked`).value;
  let daysPicked = false; // until then, each goal opens with the number of days that suits it
  let week = {}; // what the message to the coach says about it

  function showWeek() {
    const plan = plans.find(({ box }) => box.dataset.plan === chosen("plan"));
    const { box, sessions, least, most } = plan;
    for (const other of plans) other.box.hidden = other !== plan;

    if (!daysPicked) dayInputs.find((input) => input.value === box.dataset.days).checked = true;
    const days = Math.min(most, Math.max(least, Number(chosen("plan-days"))));
    for (const input of dayInputs) {
      input.checked = Number(input.value) === days;
      input.parentElement.hidden = Number(input.value) < least || Number(input.value) > most;
    }
    const longDay = Number(chosen("long-day"));

    best.hidden = !box.querySelector("[data-pace]");
    const time = best.hidden ? null : readBest();
    const paces = time ? pacesFrom(time) : null;
    if (!Number.isNaN(time)) bestStatus.textContent = time
      ? "เพซ คือเวลาต่อ 1 กิโลเมตร ตัวเลขในตารางเป็นค่าประมาณ"
      : "ใส่แล้วตารางจะบอกเพซของแต่ละวัน";

    // This week's sessions, Monday first
    const shown = sessions.filter(({ on }) => on.has(days));
    for (const session of sessions) session.row.hidden = !shown.includes(session);
    for (const session of shown) {
      const { row, on, summary, pace } = session;
      session.day = (longDay + on.get(days)) % 7;
      row.querySelector("b").textContent = weekdays[session.day];
      const range = paces?.[row.dataset.pace];
      const lap = Number(summary.dataset.lap); // the length of a fast lap: how long it takes depends on the pace
      pace.textContent = range ? `เพซ ${range.map((minutes) => clock(minutes, lap ? 1 : 5)).join("-")}` : "";
      if (lap) row.querySelector(".lap").textContent = range ? ` (${clock(range[0] * lap)} นาที)` : "";
      session.steps = readSteps(summary.dataset.steps).map((step) =>
        lap && range && step.effort === "f" ? { ...step, minutes: range[0] * lap } : step);
      session.total = sum(session.steps);
      session.rough = Boolean(lap) || session.total % 5 !== 0;
      row.querySelector(".time").textContent = `${session.rough ? "ราว " : ""}${toFive(session.total)} นาที`;
    }
    shown.sort((a, b) => a.day - b.day);
    const rest = box.querySelector(".rest");
    const inOrder = [...box.querySelectorAll("[data-on]:not([hidden])")].every((row, index) => row === shown[index].row);
    if (!inOrder) rest.before(...shown.map(({ row }) => row));
    rest.querySelector("span").textContent = weekdays.filter((_, day) => !shown.some((session) => session.day === day)).join(" ");
    if (!shown.some(({ row }) => row.querySelector("details").open)) shown[0].row.querySelector("details").open = true;

    // The longest day of the week fills the row; the others are drawn to the same scale.
    const longest = Math.max(...shown.map(({ total }) => total));
    for (const session of shown) {
      const { graph, steps, total } = session;
      graph.style.width = `${(total / longest) * 100}%`;
      const drawing = JSON.stringify(steps);
      if (session.drawing !== drawing) drawBars(graph, steps);
      session.drawing = drawing;
    }

    const all = shown.flatMap(({ steps }) => steps);
    box.querySelector(".about strong").textContent =
      `ซ้อม ${days} วัน รวม${shown.some(({ rough }) => rough) ? "ราว" : ""} ${hours(toFive(sum(all)))}`;
    const load = box.querySelector(".load");
    if (load) load.textContent = `วิ่งเร็วราว ${Math.round(sum(all.filter(({ effort }) => "tf".includes(effort))))} นาที ที่เหลือวิ่งเบา`;
    for (const item of legend.children) item.hidden = !all.some(({ effort }) => effort === item.firstElementChild.className);

    box.querySelector(".want").dataset.days = days === 5 ? "5 วันขึ้นไป" : `${days} วัน`;
    week = { longDay: weekdays[longDay], best: time ? clock(time) : "" };
  }
  planner.addEventListener("change", function (event) {
    if (event.target.name === "plan-days") daysPicked = true;
    showWeek();
    if (Number.isNaN(readBest())) bestStatus.textContent = "ใส่เวลา 5K ระหว่าง 13 ถึง 40 นาที ถ้าช้ากว่านี้ ลองเลือก วิ่งจบ 5K แรก";
  });
  best.addEventListener("input", showWeek);
  planner.hidden = false;
  legend.hidden = false;
  showWeek();

  // --- Awards: a photo opens larger. Without this script it opens as a file. ---
  const awards = [...document.querySelectorAll(".awards a")];
  const viewer = document.querySelector(".viewer");
  const photo = viewer.querySelector("img");
  let current = 0;

  function showAward(index) {
    current = (index + awards.length) % awards.length;
    const small = awards[current].querySelector("img");
    const [name, ...rest] = [...awards[current].querySelectorAll(".result b, .result span span")].map((part) => part.textContent.trim());
    photo.src = awards[current].href;
    photo.alt = small.alt;
    photo.width = small.getAttribute("width");
    photo.height = small.getAttribute("height");
    viewer.querySelector("h3").textContent = name;
    viewer.querySelector("p").textContent = rest.join(", ");
  }
  awards.forEach(function (link, index) {
    link.addEventListener("click", function (event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      showAward(index);
      viewer.showModal();
    });
  });
  viewer.querySelector(".viewer-previous").addEventListener("click", () => showAward(current - 1));
  viewer.querySelector(".viewer-next").addEventListener("click", () => showAward(current + 1));
  viewer.querySelector(".viewer-close").addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", (event) => { if (event.target === viewer) viewer.close(); }); // the dark area
  viewer.addEventListener("keydown", function (event) {
    if (event.key === "ArrowLeft") showAward(current - 1);
    if (event.key === "ArrowRight") showAward(current + 1);
  });

  // --- Message to the coach ---
  const form = document.querySelector(".ask");
  const message = form.querySelector("textarea");
  const mail = form.querySelector(".mail");
  const copied = form.querySelector(".copied");
  const address = mail.getAttribute("href");
  let fromWeek = false; // the visitor has set up a week, so the message says which

  function setMailLink() {
    mail.href = `${address}?subject=${encodeURIComponent("ขอทดลองเรียนวิ่งออนไลน์ฟรี 7 วัน")}` +
      `&body=${encodeURIComponent(message.value)}`;
  }
  function write() {
    const { goal, now, days } = Object.fromEntries(new FormData(form));
    message.value = "สวัสดี Coach Kong อยากทดลองเรียนฟรี 7 วัน\n" +
      `เป้าหมาย: ${goal}\n` +
      `ตอนนี้: ${now}\n` +
      `ซ้อมได้: สัปดาห์ละ ${days}\n` +
      (week.longDay && fromWeek ? `ว่างวิ่งนานที่สุด: วัน${week.longDay}\n` : "") +
      (week.best && fromWeek && now === "วิ่งได้ 5K ขึ้นไป" ? `เวลา 5K ล่าสุด: ${week.best}\n` : "") +
      "อยากทราบวันเริ่มเรียน";
    copied.textContent = "";
    setMailLink();
  }
  form.addEventListener("change", (event) => { if (event.target.type === "radio") write(); });
  message.addEventListener("input", setMailLink);

  // The week the visitor is looking at fills in the three answers,
  // until they answer for themselves. "Ask for a plan like this" always does.
  let answered = false;
  form.addEventListener("input", () => { answered = true; });

  function answerFrom(link) {
    fromWeek = true;
    for (const [name, value] of Object.entries(link.dataset)) {
      form.querySelector(`input[name="${name}"][value="${value}"]`).checked = true;
    }
    write();
  }
  for (const kind of ["change", "input"]) {
    planner.addEventListener(kind, function () {
      if (!answered) answerFrom(document.querySelector(".plan:not([hidden]) .want"));
    });
  }
  for (const link of document.querySelectorAll(".want")) {
    link.addEventListener("click", () => answerFrom(link));
  }

  function showCopied(done) {
    copied.textContent = done ? "คัดลอกแล้ว วางในแชตแล้วกดส่งได้เลย" : "คัดลอกไม่ได้ กดค้างที่ข้อความเพื่อคัดลอกเอง";
  }
  // The link itself opens the chat app in a new tab; this only copies on the way.
  for (const link of form.querySelectorAll(".copy")) {
    link.addEventListener("click", function () {
      if (!navigator.clipboard) { showCopied(false); return; }
      navigator.clipboard.writeText(message.value).then(() => showCopied(true), () => showCopied(false));
    });
  }
  form.addEventListener("submit", (event) => event.preventDefault());
  form.hidden = false;
  write();

  // --- Copy buttons for the account number and the LINE ID ---
  // copies a piece of text on the page; if the browser refuses, selects it instead
  function copyButton(button, source, status, name) {
    button.addEventListener("click", async function () {
      status.textContent = "";
      try {
        await navigator.clipboard.writeText(source.textContent);
        status.textContent = `คัดลอก${name}แล้ว`;
      } catch {
        getSelection().selectAllChildren(source);
        status.textContent = `คัดลอกไม่ได้ กดค้างที่${name}เพื่อคัดลอกเอง`;
      }
    });
    button.hidden = false;
  }
  const find = (selector) => document.querySelector(selector);
  copyButton(find(".copy-account"), find(".number"), find(".account-copied"), "เลขบัญชี");
  copyButton(find(".copy-line"), find(".line-id"), find(".line-copied"), "ไอดีไลน์");

  // --- Popups: sign-up form and terms ---
  // The form goes to the coach's own Google Sheet (signup-sheet/Code.gs), and nowhere else.
  const signupBox = document.querySelector(".signup-box");
  const termsBox = document.querySelector(".terms-box");
  const entry = signupBox.querySelector("form");
  const signedUp = signupBox.querySelector(".signed-up");
  const send = entry.querySelector(".send");
  const sent = entry.querySelector(".sent");
  const sendTo = entry.dataset.sendTo;
  let entryId = "";

  for (const box of [signupBox, termsBox]) {
    for (const button of box.querySelectorAll(".close")) button.addEventListener("click", () => box.close());
  }
  for (const link of document.querySelectorAll('a[href="#terms"]')) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      termsBox.showModal();
      termsBox.scrollTop = 0;
    });
  }
  if (location.hash === "#terms") termsBox.showModal(); // so the terms can be sent as a link

  // What is wrong with an answer, if anything. The sheet checks the same things again.
  const field = (name) => entry.elements[name];
  const phoneFrom = (text) => text.replace(/[\s().-]/g, "");
  const checks = {
    first: () => field("first").value.trim() ? "" : "ใส่ชื่อของคุณ",
    last: () => field("last").value.trim() ? "" : "ใส่นามสกุลของคุณ",
    nick: () => field("nick").value.trim() ? "" : "ใส่ชื่อเล่นของคุณ",
    age: () => /^[1-9]\d$/.test(field("age").value.trim()) ? "" : "ใส่อายุ 10 ถึง 99 ปี",
    phone: () => /^(0\d{8,9}|\+\d{9,14})$/.test(phoneFrom(field("phone").value)) ? "" : "ใส่เบอร์โทร 9 ถึง 10 หลัก ขึ้นต้นด้วย 0",
    terms: () => field("terms").checked ? "" : "อ่านและติ๊กยอมรับก่อนส่งใบสมัคร",
  };
  function showWrong(name) {
    const input = field(name), problem = checks[name]();
    const place = input.closest("p");
    let note = place.querySelector(".wrong");
    if (problem && !note) {
      note = document.createElement("span");
      note.className = "wrong";
      note.id = `wrong-${name}`;
      place.append(note);
      input.setAttribute("aria-describedby", note.id);
    }
    if (note) note.textContent = problem;
    if (problem) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
    return problem;
  }
  entry.addEventListener("input", function ({ target }) {
    if (target.hasAttribute("aria-invalid")) showWrong(target.name); // clears the note once it is right
  });

  function openSignup(event) {
    if (!signedUp.hidden) { // signed up before on this visit: start a clean form
      signedUp.hidden = true;
      entry.hidden = false;
    }
    if (!entryId) { // a new form starts with what the visitor has already chosen on the page
      for (const [name, value] of new FormData(form)) if (field(name)) field(name).value = value;
      entryId = crypto.randomUUID(); // lets the sheet tell a second try from a second person
    }
    const park = event?.currentTarget.dataset.park; // the buttons for training in the park say which day
    if (park) field("park").value = park;
    signupBox.showModal();
    signupBox.scrollTop = 0;
  }

  entry.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (send.disabled) return;
    sent.textContent = "";
    const wrong = Object.keys(checks).filter(showWrong);
    if (wrong.length) { field(wrong[0]).focus(); return; }

    const value = (name) => field(name).value.trim();
    const answers = {
      id: entryId, first: value("first"), last: value("last"), nick: value("nick"), phone: phoneFrom(value("phone")), age: Number(value("age")),
      line: value("line"), goal: value("goal"), now: value("now"), days: value("days"), park: value("park"),
      // The one tick box also covers the health notes and, under 20, the guardian: its label says so
      health: value("health"), healthOk: Boolean(value("health")), guardianOk: Number(value("age")) < 20, terms: termsBox.dataset.version, website: value("website"),
    };
    send.disabled = true;
    send.textContent = "กำลังส่ง";
    try {
      // Sent as plain text: Google's script cannot answer the extra question browsers ask before sending JSON
      const response = await fetch(sendTo, { method: "POST", body: JSON.stringify(answers), signal: AbortSignal.timeout?.(30000) });
      if (!(await response.json()).ok) throw new Error("not saved");
      entry.reset();
      entryId = "";
      entry.hidden = true;
      signedUp.hidden = false;
      signupBox.scrollTop = 0;
      signedUp.querySelector("h2").focus();
    } catch {
      sent.textContent = "ส่งไม่สำเร็จ ข้อมูลที่กรอกยังอยู่ ลองกดส่งอีกครั้ง หรือทักโค้ชทาง LINE @069mnzxb";
    }
    send.disabled = false;
    send.textContent = "ส่งใบสมัคร";
  });

  if (sendTo && signupBox.showModal) {
    document.documentElement.classList.add("can-sign-up");
    for (const button of document.querySelectorAll(".signup")) button.addEventListener("click", openSignup);
    for (const link of document.querySelectorAll(".beside-signup")) link.classList.add("second");
    if (location.hash === "#signup") { // the LINE greeting and menu link straight to the form
      openSignup();
      find("#signup-title").focus(); // starts at the title, so the close button has no ring around it
    }
  }

  // --- The button in the header (or the bar on phones) steps aside while another way to ask is on screen ---
  const onScreen = new Set();
  const observer = new IntersectionObserver(function (entries) {
    for (const entry of entries) {
      if (entry.isIntersecting) onScreen.add(entry.target);
      else onScreen.delete(entry.target);
    }
    document.body.classList.toggle("asking", onScreen.size > 0);
  });
  for (const target of document.querySelectorAll(".words .button, .want, #contact")) observer.observe(target);

  // --- Links straight to a section ---
  // Fonts and the weeks above can still change the height while the page opens, so go to
  // the section once more when all is in place. Only after that do links glide.
  let moved = false;
  for (const kind of ["wheel", "touchstart", "pointerdown", "keydown"]) {
    addEventListener(kind, () => { moved = true; }, { once: true, passive: true });
  }
  addEventListener("load", async function () {
    await document.fonts.ready;
    const target = document.getElementById(location.hash.slice(1));
    const opened = performance.getEntriesByType("navigation")[0]?.type === "navigate";
    if (target && opened && !moved) target.scrollIntoView();
    document.documentElement.classList.add("settled");
  });
})();
