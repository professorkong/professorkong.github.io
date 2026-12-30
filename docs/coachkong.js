// Coach Kong: switches the sample week, and writes the visitor's first message.
// Nothing is stored or sent. Without this script both weeks and plain contact links show.
(function () {
  // --- Sample week ---
  const planChoices = document.querySelector(".plan-choices");
  const plans = document.querySelectorAll(".plan");

  function showPlan() {
    const chosen = planChoices.querySelector("input:checked").value;
    for (const plan of plans) plan.hidden = plan.dataset.plan !== chosen;
  }
  planChoices.addEventListener("change", showPlan);
  planChoices.hidden = false;
  showPlan();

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

  // --- The bar on phones steps aside while the first button or the form is on screen ---
  const bar = document.querySelector(".bar");
  const onScreen = new Set();
  const observer = new IntersectionObserver(function (entries) {
    for (const entry of entries) {
      if (entry.isIntersecting) onScreen.add(entry.target);
      else onScreen.delete(entry.target);
    }
    bar.classList.toggle("away", onScreen.size > 0);
  });
  for (const target of document.querySelectorAll(".opening .button, #contact")) observer.observe(target);
})();
