/*
 * intro.js: the landing circle on index.html
 *
 *  - hold the circle      -> it grows a little (CSS `scale`) until you release
 *  - click / release      -> it scales up until it fills the screen (1000ms, ease-out),
 *                            the tint fades out, and the circle is removed once its
 *                            refracting rim has left the screen
 *  - the page then pops in with an ease-out animation
 *
 * The intro starts on page load when <html> has the class "intro". The inline script in
 * index.html adds it, and skips it when you arrive from another page on this site.
 * Clicking the big logo (.large_logo) brings the intro back.
 *
 * Background: `cover` while the circle is shown, the normal stylesheet size afterwards
 * (see "html.intro:not(.entering)" in style.css). The change between them is animated here.
 */
(() => {
  'use strict';
  const root = document.documentElement;
  const circle = document.getElementById('intro-circle');
  if (!circle) return;
  // The circle is taken out of the page when not in use, and put back here to replay the intro.
  const slot = document.createComment('intro circle');
  circle.before(slot);

  const DURATION = 1000;     // ms: circle expansion (matches the CSS)
  const REVEAL_AT = 600;     // ms into the expansion when the page starts popping in
  let pressed = false, entered = !root.classList.contains('intro');
  if (entered) circle.remove();

  /* ---- Background size animation --------------------------------------- */
  // `cover` can't be transitioned by CSS, so both sizes are turned into pixels and animated.
  const wallpaper = new Image();
  const bgUrl = /url\(["']?(.+?)["']?\)/.exec(getComputedStyle(document.body).backgroundImage);
  if (bgUrl) wallpaper.src = bgUrl[1];
  let bgAnim = null;

  function bgPixels() {
    const { naturalWidth: iw, naturalHeight: ih } = wallpaper;
    if (!iw || !ih) return null;
    const box = root.getBoundingClientRect();
    const size = getComputedStyle(document.body).backgroundSize;
    const k = Math.max(box.width / iw, box.height / ih);
    const w = size === 'cover' ? iw * k : box.width * (parseFloat(size) || 100) / 100;
    return `${w.toFixed(1)}px ${(w * ih / iw).toFixed(1)}px`;
  }

  // Run `change` (which switches the stylesheet size) and glide from the old size to the new one.
  function glide(change) {
    const from = bgPixels();               // includes a still-running animation
    if (bgAnim) bgAnim.cancel();
    change();
    const to = bgPixels();
    if (!from || !to || from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    bgAnim = document.body.animate([{ backgroundSize: from }, { backgroundSize: to }],
                                   { duration: DURATION, easing: 'ease-out' });
  }

  const press = on => { pressed = on; circle.classList.toggle('pressed', on); };

  circle.addEventListener('pointerdown', e => {
    if (entered || e.button > 0) return;
    circle.setPointerCapture(e.pointerId);
    press(true);
  });
  circle.addEventListener('pointerup', e => {
    if (!pressed) return;
    press(false);
    const r = circle.getBoundingClientRect();           // includes the current scale
    const inside = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) <= r.width / 2;
    if (inside) enter();
  });
  circle.addEventListener('pointercancel', () => press(false));

  // Keyboard: Enter or Space behaves like press-and-release
  circle.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); if (!entered) press(true); }
  });
  circle.addEventListener('keyup', e => {
    if ((e.key === 'Enter' || e.key === ' ') && pressed) { press(false); enter(); }
  });

  function enter() {
    if (entered) return;
    entered = true;

    // Scale needed so the refracting rim is completely past the screen corners.
    const size = circle.offsetWidth, R = size / 2;
    const bezel = window.LiquidGlass ? LiquidGlass.bezelFor(size, size, circle) : 28;
    const halfDiagonal = Math.hypot(innerWidth, innerHeight) / 2;
    const target = (halfDiagonal / Math.max(R - bezel, 1)) * 1.01;
    circle.style.setProperty('--s-end', target.toFixed(3));

    circle.classList.add('expanding');
    glide(() => root.classList.add('entering'));   // background: cover -> normal size
    setTimeout(reveal, REVEAL_AT);
    setTimeout(finish, DURATION + 40);
  }

  // Start the page pop-in. Elements higher on the page start slightly earlier.
  function reveal() {
    const h = Math.max(innerHeight, 1);
    document.querySelectorAll('.container2 *').forEach(el => {
      const top = Math.min(Math.max(el.getBoundingClientRect().top / h, 0), 1.2);
      el.style.setProperty('--pop-delay', Math.round(top * 350) + 'ms');
    });
    root.classList.add('reveal', 'intro-exit');
    root.classList.remove('intro', 'entering');
  }

  function finish() {
    if (window.LiquidGlass) LiquidGlass.remove(circle);
    circle.remove();
    root.classList.remove('intro-exit');
    busy = false;
  }

  /* ---- Back to the intro ------------------------------------------------ */
  let busy = !entered;                     // true from showing the circle until it is gone

  function replay(fromKeyboard) {
    if (busy) return;
    busy = true;
    entered = false;
    press(false);
    circle.classList.remove('expanding');
    circle.style.removeProperty('--s-end');
    scrollTo(0, 0);
    glide(() => {
      root.classList.remove('reveal', 'intro-exit', 'entering');
      root.classList.add('intro');
      slot.after(circle);
    });
    circle.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease-out' });
    if (window.LiquidGlass) {
      // Chromium glass follows the moving background by itself. The other browsers' glass copies
      // the wallpaper once, so it is added after the background has stopped.
      const glass = () => { if (!entered) LiquidGlass.add(circle); };
      if (LiquidGlass.supported || !bgAnim) glass();
      else bgAnim.finished.then(glass, () => {});
    }
    if (fromKeyboard) circle.focus();
  }

  const logo = document.querySelector('.large_logo');
  if (logo) {
    logo.setAttribute('role', 'button');
    logo.setAttribute('tabindex', '0');
    logo.setAttribute('aria-label', 'Back to the intro');
    logo.addEventListener('click', () => replay(false));
    logo.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); replay(true); }
    });
  }
})();
