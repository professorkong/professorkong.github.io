// Coach Kong: draws the sample weeks, opens the award photos, writes the visitor's
// first message, and copies the account number and the LINE ID.
// Nothing is stored or sent. Without this script all weeks and plain contact links show.
(function () {
  // --- Sample week ---
  const planChoices = document.querySelector(".plan-choices");
  const plans = document.querySelectorAll(".plan");

  // "10e 6x(2f 1.5w) 10e" becomes a list of { minutes, effort }
  function readSteps(text) {
    return text
      .replace(/(\d+)x\(([^)]+)\)/g, (_, times, round) => Array(Number(times)).fill(round).join(" "))
      .split(" ")
      .map((step) => ({ minutes: parseFloat(step), effort: step.slice(-1) }));
  }
  function drawBars(graph, steps) {
    for (const { minutes, effort } of steps) {
      const bar = document.createElement("i");
      bar.className = effort;
      bar.style.flexGrow = minutes;
      graph.append(bar);
    }
  }
  const skyline = document.querySelector(".skyline");
  drawBars(skyline, readSteps(skyline.dataset.steps));

  // The longest day of the week fills the row; the others are drawn to the same scale.
  for (const plan of plans) {
    const days = [...plan.querySelectorAll("[data-steps]")].map(function (row) {
      const steps = readSteps(row.dataset.steps);
      return { row, steps, total: steps.reduce((sum, step) => sum + step.minutes, 0) };
    });
    const longest = Math.max(...days.map((day) => day.total));
    for (const { row, steps, total } of days) {
      const graph = document.createElement("span");
      graph.className = "graph";
      graph.setAttribute("aria-hidden", "true");
      graph.style.width = `${(total / longest) * 100}%`;
      drawBars(graph, steps);
      row.querySelector(".time").before(graph);
    }
  }

  function showPlan() {
    const chosen = planChoices.querySelector("input:checked").value;
    for (const plan of plans) plan.hidden = plan.dataset.plan !== chosen;
  }
  planChoices.addEventListener("change", showPlan);
  planChoices.hidden = false;
  document.querySelector(".legend").hidden = false;
  showPlan();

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

  function setMailLink() {
    mail.href = `${address}?subject=${encodeURIComponent("สนใจเรียนวิ่งออนไลน์")}` +
      `&body=${encodeURIComponent(message.value)}`;
  }
  function write() {
    const { goal, now, days } = Object.fromEntries(new FormData(form));
    message.value = "สวัสดี Coach Kong สนใจเรียนวิ่งออนไลน์\n" +
      `เป้าหมาย: ${goal}\n` +
      `ตอนนี้: ${now}\n` +
      `ซ้อมได้: สัปดาห์ละ ${days}\n` +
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
    for (const [name, value] of Object.entries(link.dataset)) {
      form.querySelector(`input[name="${name}"][value="${value}"]`).checked = true;
    }
    write();
  }
  planChoices.addEventListener("change", function () {
    if (!answered) answerFrom(document.querySelector(".plan:not([hidden]) .want"));
  });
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
