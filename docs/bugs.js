// "Find the bugs": a pretend shop form with five planted bugs.
// A bug counts as found when its row is reported while the bug is showing.
// Reporting it also fixes it, so the form gets better as the visitor tests it.
(function () {
  const root = document.querySelector(".bugs");
  if (!root) return;

  const PRICE = 350;
  const CODE = "RUN50";
  const CODE_VALUE = 50;
  const MAX = 10;

  const $ = (selector) => root.querySelector(selector);
  const form = $(".shop");
  const size = $("#shop-size");
  const code = $("#shop-code");
  const email = $("#shop-email");
  const less = $(".less");
  const more = $(".more-one");

  let qty, codes, order, found, hintAt;

  const bugs = {
    size: {
      areas: ["size", "summary"],
      showing: () => size.value === "XL",
      title: "XL turns into L",
      test: "Try every option in a list, not only the first one.",
      hint: "Pick each size and read the summary.",
    },
    quantity: {
      areas: ["quantity", "summary"],
      showing: () => qty < 1,
      title: "You can order less than one shirt",
      test: "Go one step past each limit. Here that means 0 and 11.",
      hint: "What is the smallest order the shop will take?",
    },
    offer: {
      areas: ["quantity", "summary"],
      showing: () => qty === 3,
      title: "No discount for exactly 3 shirts",
      test: "Offers often break right at the limit, so check 2, 3 and 4.",
      hint: "Read the offer at the top, then order exactly that many.",
    },
    code: {
      areas: ["code", "summary"],
      showing: () => codes > 1,
      title: "The code works again and again",
      test: "Do the same thing twice and compare the total.",
      hint: "Use the discount code. Then use it again.",
    },
    email: {
      areas: ["email"],
      showing: () => order !== null && !isEmail(order),
      title: "A broken email is accepted",
      test: "Leave out the @ or the ending, and expect an error.",
      hint: "Place an order with an email that can't be real.",
    },
  };
  const ids = Object.keys(bugs);

  function isEmail(text) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
  }
  function money(amount) {
    return (amount < 0 ? "\u2212" : "") + "\u0e3f" + Math.abs(amount).toLocaleString("en");
  }
  function note(area, text) {
    $(`[data-area="${area}"] .note`).textContent = text;
  }
  function clearNotes() {
    for (const element of root.querySelectorAll(".note")) element.textContent = "";
  }

  function render() {
    const shownSize = size.value === "XL" && !found.has("size") ? "L" : size.value;
    const offerFrom = found.has("offer") ? 3 : 4;
    const goods = qty * PRICE;
    const offer = qty >= offerFrom ? goods / 10 : 0;
    const lines = [[`${String(qty).replace("-", "\u2212")} \u00d7 size ${shownSize}`, goods]];
    if (offer) lines.push(["10% off", -offer]);
    if (codes) lines.push([codes > 1 ? `${CODE} \u00d7 ${codes}` : CODE, -codes * CODE_VALUE]);
    lines.push(["Total", goods - offer - codes * CODE_VALUE]);

    $(".summary").replaceChildren(...lines.map(function ([label, amount]) {
      const line = document.createElement("div");
      const term = document.createElement("dt");
      const value = document.createElement("dd");
      term.textContent = label;
      value.textContent = money(amount);
      line.append(term, value);
      return line;
    }));

    $(".quantity").textContent = String(qty).replace("-", "\u2212");
    less.setAttribute("aria-disabled", String(found.has("quantity") && qty <= 1));
    more.setAttribute("aria-disabled", String(qty >= MAX));
    $(".placed").textContent = order === null ? "" : `Order placed. The receipt goes to ${order}`;

    $(".bugs-count").textContent = `Found ${found.size} of ${ids.length}`;
    $(".bug-log").replaceChildren(...ids.map(function (_, index) {
      const item = document.createElement("li");
      const bug = bugs[[...found][index]];
      if (!bug) {
        item.textContent = "Not found yet";
        return item;
      }
      const title = document.createElement("strong");
      const test = document.createElement("p");
      title.textContent = bug.title;
      test.textContent = bug.test;
      item.className = "is-found";
      item.append(title, test);
      return item;
    }));

    const finished = found.size === ids.length;
    $(".bugs-end").hidden = !finished;
    $(".hint").hidden = finished;
  }

  // Any change to the order takes back the "Order placed" message.
  function change(action) {
    action();
    order = null;
    clearNotes();
    render();
  }

  function report(area) {
    clearNotes();
    const id = ids.find((key) => !found.has(key) && bugs[key].areas.includes(area) && bugs[key].showing());
    if (!id) {
      note(area, found.size === ids.length
        ? "No bugs left here."
        : "Nothing wrong here right now. Change something and look again.");
      return;
    }
    found.add(id);
    if (id === "quantity") qty = 1;
    if (id === "code") codes = 1;
    if (id === "email") order = null;
    $(".bugs-hint").textContent = "";
    render();
    note(area, `Good catch. Bug ${found.size} of ${ids.length}, and it's fixed now.`);
  }

  function applyCode() {
    const typed = code.value.trim().toUpperCase();
    if (typed !== CODE) {
      clearNotes();
      note("code", typed ? "That code doesn't exist." : "Type a code first.");
    } else if (codes && found.has("code")) {
      clearNotes();
      note("code", `${CODE} is already used on this order.`);
    } else {
      change(() => { codes += 1; });
      note("code", `${CODE} applied.`);
    }
  }

  function placeOrder() {
    const typed = email.value.trim();
    clearNotes();
    order = null;
    if (!typed) note("email", "Type your email first.");
    else if (found.has("email") && !isEmail(typed)) note("email", "That email doesn't look right. Use one like name@example.com.");
    else order = typed;
    render();
  }

  function start() {
    form.reset();
    qty = 1;
    codes = 0;
    order = null;
    found = new Set();
    hintAt = 0;
    clearNotes();
    $(".bugs-hint").textContent = "";
    render();
  }

  size.addEventListener("change", () => change(() => {}));
  email.addEventListener("input", () => { if (order !== null) change(() => {}); });
  less.addEventListener("click", function () {
    if (less.getAttribute("aria-disabled") !== "true") change(() => { qty -= 1; });
  });
  more.addEventListener("click", function () {
    if (more.getAttribute("aria-disabled") !== "true") change(() => { qty += 1; });
  });
  $(".apply").addEventListener("click", applyCode);
  code.addEventListener("keydown", function (event) {
    if (event.key !== "Enter") return;
    event.preventDefault(); // Enter here means "apply", not "place order"
    applyCode();
  });
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    placeOrder();
  });
  for (const button of root.querySelectorAll(".report")) {
    button.addEventListener("click", () => report(button.closest("[data-area]").dataset.area));
  }
  $(".hint").addEventListener("click", function () {
    const left = ids.filter((id) => !found.has(id));
    $(".bugs-hint").textContent = bugs[left[hintAt % left.length]].hint;
    hintAt += 1;
  });
  $(".again").addEventListener("click", function () {
    start();
    size.focus();
  });

  start();
  root.hidden = false;
})();
