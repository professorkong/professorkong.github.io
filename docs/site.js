// Loaded in <head> without defer, so the theme is set before the first paint.
(function () {
  const root = document.documentElement;
  const KEY = "site-theme";

  function saved() {
    try { return localStorage.getItem(KEY); } catch { return null; }
  }

  // Light is the default; a visitor's own choice wins.
  root.dataset.theme = saved() === "dark" ? "dark" : "light";

  document.addEventListener("DOMContentLoaded", function () {
    const button = document.querySelector(".theme");
    const label = () => {
      button.textContent = root.dataset.theme === "dark" ? "Light" : "Dark";
      button.setAttribute("aria-label", "Switch to " + button.textContent.toLowerCase() + " theme");
    };
    label();

    button.addEventListener("click", function () {
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      try { localStorage.setItem(KEY, root.dataset.theme); } catch { /* private mode */ }
      label();
    });

    // The old site blocked saving the photo; keep that for the photo only.
    document.querySelectorAll(".portrait").forEach(function (img) {
      img.addEventListener("contextmenu", (e) => e.preventDefault());
      img.addEventListener("dragstart", (e) => e.preventDefault());
    });
  });
})();
