// Lets the page glide after each notch of a mouse wheel, instead of moving in steps.
// Touchpads, touch, the keyboard and the scrollbar stay with the browser.
(function () {
  const FOLLOW = 13; // per second: lower glides longer, higher keeps closer to the wheel
  const page = document.scrollingElement;
  const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0; // 0 while the page is at rest
  let then = 0;
  let at = 0;
  let target = 0;
  let speed = 0;
  let put = 0; // where the last frame left the page

  addEventListener("wheel", function (event) {
    const step = event.deltaY; // read before deltaMode, so Firefox gives pixels
    // A notch counts as 120. Touchpads send smaller, uneven steps.
    const notch = event.wheelDeltaY && event.wheelDeltaY % 120 === 0 && !event.deltaX && event.deltaMode === 0;
    const withKey = event.ctrlKey || event.shiftKey || event.altKey || event.metaKey; // zoom, sideways
    if (!notch || withKey || !event.cancelable || event.defaultPrevented || lessMotion.matches || scrollsItself(event.target)) {
      return stop();
    }
    if (!frame) at = target = put = page.scrollTop;
    if ((target - at) * step <= 0) { // from rest, or turning back
      target = at;
      speed = 0;
    }
    const goal = Math.min(Math.max(target + step, 0), page.scrollHeight - page.clientHeight);
    if (Math.abs(goal - at) < 1) return; // already at the top or bottom
    event.preventDefault();
    target = goal;
    frame = frame || requestAnimationFrame(move);
  }, { passive: false });

  // A spring that stops without bouncing. It keeps its speed from notch to notch.
  function move(now) {
    if (Math.abs(page.scrollTop - put) > 2) return stop(); // something else moved the page
    const time = then ? Math.min((now - then) / 1000, .05) : 1 / 60;
    then = now;
    const gap = at - target;
    const push = (speed + FOLLOW * gap) * time;
    const fade = Math.exp(-FOLLOW * time);
    at = target + (gap + push) * fade;
    speed = (speed - FOLLOW * push) * fade;
    if (Math.abs(target - at) < .5) at = target;
    page.scrollTo({ top: at, behavior: "instant" });
    put = page.scrollTop;
    if (at === target) stop();
    else frame = requestAnimationFrame(move);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = then = speed = 0;
  }
  for (const other of ["keydown", "pointerdown"]) addEventListener(other, stop, { passive: true });

  function scrollsItself(element) {
    for (; element && element !== document.body && element !== page; element = element.parentElement) {
      if (element.scrollHeight > element.clientHeight && /auto|scroll/.test(getComputedStyle(element).overflowY)) return true;
    }
    return false;
  }
})();
