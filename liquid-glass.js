/*
 * liquid-glass.js
 * Refractive "liquid glass" backdrops built from SVG displacement maps.
 * (Technique: https://kube.io/blog/liquid-glass-css-svg/)
 *
 * Chromium: the one engine that accepts an SVG filter inside `backdrop-filter`,
 * so the glass refracts whatever is really behind the element.
 *
 * Firefox, Safari and the rest: they can't do that. Everything except the intro circle falls
 * back to a plain 5px blur (`backdrop-filter: var(--glass, blur(5px))` in style.css). The intro
 * circle (any element with `data-liquid-glass`) instead uses the glass from https://liquidglass.dev:
 * a copy of the page wallpaper sits inside the circle, lined up with the real one, and liquidglass.dev's
 * engine refracts that copy with a plain CSS `filter: url()`, which every browser renders.
 * The engine is liquidglass-engine.js and is loaded on demand (never in Chromium).
 *
 * How the Chromium path works: for each matched element we build a filter and publish it as
 * the custom property `--glass: url(#id)` on that element. The stylesheet uses
 * that variable in `backdrop-filter`, so it also works for ::before pseudo
 * elements (they inherit the variable).
 */
(() => {
  'use strict';
  if (window.LiquidGlass) return;
  const SCRIPT_SRC = document.currentScript && document.currentScript.src;

  /* ---- Default glass settings ------------------------------------------ */
  const OPTS = {
    bezel: 28,        // px width of the curved edge
    thickness: 40,    // glass depth: more = stronger refraction
    ior: 1.5,         // index of refraction (glass)
    specular: 0.25,   // rim highlight strength (0 to 1)
    lightAngle: -90   // highlight direction in degrees
  };

  /* Per-element overrides: put data attributes on the element, e.g.
       <div class="card" data-light-angle="180" data-specular="0.8" data-bezel="20">
     data-bezel, data-thickness, data-ior, data-specular, data-light-angle, data-blur.
     Anything you leave out uses OPTS above. From JavaScript: LiquidGlass.add(el, blur, { lightAngle: 180 }),
     or change an attribute and call LiquidGlass.update(el). */
  const ATTRS = { bezel: 'bezel', thickness: 'thickness', ior: 'ior', specular: 'specular', lightAngle: 'lightAngle' };
  function optsFor(el, extra) {
    const o = { ...OPTS };
    if (el && el.dataset) for (const k in ATTRS) { const v = parseFloat(el.dataset[ATTRS[k]]); if (!isNaN(v)) o[k] = v; }
    return extra ? { ...o, ...extra } : o;
  }

  /* Elements that get glass automatically, with the blur (px) applied to what shows through.
     Add `data-liquid-glass` to any other element (sharp by default), and `data-blur="8"` to
     change the blur on any of them. */
  const BLUR = 3;
  const TARGETS = [
    ['.topbar, .container, .side_content', BLUR],          // topbar, Links / DMS etiquette
    ['.keyboard, [data-liquid-glass]', 0]                          // sharp glass
  ];

  /* ---- Browser support -------------------------------------------------- */
  const ua = navigator.userAgent;
  const supported =
    (navigator.userAgentData
      ? navigator.userAgentData.brands.some(b => /Chromium/.test(b.brand))
      : !!window.chrome && /Chrome\/|Chromium\//.test(ua)) &&
    !/CriOS|FxiOS|EdgiOS/.test(ua);      // iOS browsers are WebKit underneath

  if (!supported) document.documentElement.classList.add('lg-fallback');

  /* Rim width for an element of this size (small elements get a thinner rim). */
  // o: nothing (the defaults), an options object, or an element (reads its data attributes)
  const bezelFor = (w, h, o = OPTS) => {
    if (o && o.nodeType) o = optsFor(o);
    return Math.max(4, Math.min(o.bezel, Math.min(w, h) * 0.3));
  };

  /* ---- Surface profile + displacement maths ---------------------------- */
  // Convex squircle: y = (1 - (1 - x)^4)^(1/4)
  const f = x => Math.pow(1 - Math.pow(1 - x, 4), 0.25);

  // Refraction displacement (px) at 128 distances from the border, via Snell's law.
  function profile(thickness, ior) {
    const N = 128, out = [], d = 0.001;
    for (let i = 0; i < N; i++) {
      const x = Math.min(Math.max(i / (N - 1), 0.001), 0.999);
      const slope = (f(Math.min(x + d, 1)) - f(Math.max(x - d, 0))) / (2 * d);
      const t1 = Math.atan(slope);              // angle of incidence
      const t2 = Math.asin(Math.sin(t1) / ior); // angle of refraction
      out.push(thickness * (f(x) + 0.15) * Math.tan(t1 - t2));
    }
    return out;
  }

  // Draw the displacement map and the rim highlight for a w x h rounded box.
  // radii = [topLeft, topRight, bottomRight, bottomLeft] in px.
  function buildMaps(w, h, radii, o) {
    const bezel = bezelFor(w, h, o);
    const disp = profile(o.thickness * (bezel / o.bezel), o.ior);
    const maxD = Math.max(...disp) || 1;

    const dc = document.createElement('canvas'); dc.width = w; dc.height = h;
    const sc = document.createElement('canvas'); sc.width = w; sc.height = h;
    const dctx = dc.getContext('2d'), sctx = sc.getContext('2d');
    const dImg = dctx.createImageData(w, h), sImg = sctx.createImageData(w, h);
    const D = dImg.data, S = sImg.data;
    const L = o.lightAngle * Math.PI / 180, lx = Math.cos(L), ly = Math.sin(L);
    const hx = w / 2, hy = h / 2;
    const [tl, tr, br, bl] = radii;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const px = x + 0.5 - hx, py = y + 0.5 - hy;
        const r = px < 0 ? (py < 0 ? tl : bl) : (py < 0 ? tr : br);
        const qx = Math.abs(px) - (hx - r), qy = Math.abs(py) - (hy - r);
        const sdf = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
        const dist = -sdf;                                  // distance inside the border

        let nx, ny;                                         // outward normal
        if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; nx = Math.sign(px) * qx / l; ny = Math.sign(py) * qy / l; }
        else if (qx > qy) { nx = Math.sign(px); ny = 0; }
        else { nx = 0; ny = Math.sign(py); }

        D[i] = 128; D[i + 1] = 128; D[i + 2] = 128; D[i + 3] = 255;   // 128 = no displacement
        if (dist >= 0 && dist < bezel) {
          const m = disp[Math.min(127, (dist / bezel * 127) | 0)] / maxD;
          D[i]     = 128 - nx * m * 127;                    // sample from the inward side
          D[i + 1] = 128 - ny * m * 127;
        }
        if (dist >= 0 && dist < 2.5) {                      // thin rim highlight
          const a = Math.abs(nx * lx + ny * ly) * (1 - dist / 2.5) * o.specular;
          S[i] = S[i + 1] = S[i + 2] = 255;
          S[i + 3] = Math.min(255, a * 255);
        }
      }
    }
    dctx.putImageData(dImg, 0, 0); sctx.putImageData(sImg, 0, 0);
    return { disp: dc.toDataURL(), spec: sc.toDataURL(), maxD };
  }

  /* ---- SVG filter registry --------------------------------------------- */
  const NS = 'http://www.w3.org/2000/svg';
  let defs = null;
  function ensureDefs() {
    if (defs) return defs;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none');
    svg.setAttribute('color-interpolation-filters', 'sRGB');
    defs = document.createElementNS(NS, 'defs');
    svg.appendChild(defs);
    document.body.appendChild(svg);
    return defs;
  }

  const cache = new Map();   // key -> { id, node, refs }
  let uid = 0;

  function getFilter(w, h, radii, blur, o) {
    const key = w + 'x' + h + '/' + radii.join(',') + '/' + blur + '/' + [o.bezel, o.thickness, o.ior, o.specular, o.lightAngle].join(',');
    let rec = cache.get(key);
    if (rec) return rec;
    const m = buildMaps(w, h, radii, o);
    const id = 'lg' + (uid++);
    const flt = document.createElementNS(NS, 'filter');
    flt.setAttribute('id', id);
    flt.setAttribute('filterUnits', 'userSpaceOnUse');
    flt.setAttribute('primitiveUnits', 'userSpaceOnUse');
    flt.setAttribute('x', '0'); flt.setAttribute('y', '0');
    flt.setAttribute('width', w); flt.setAttribute('height', h);
    // feDisplacementMap shifts by scale * (channel - 0.5), so scale = 2 * max shift in px
    // optional blur first (edgeMode duplicate keeps the edges from fading out), then refraction
    const src = blur
      ? `<feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" edgeMode="duplicate" result="soft"/>`
      : '';
    flt.innerHTML = src +
      `<feImage href="${m.disp}" x="0" y="0" width="${w}" height="${h}" result="map"/>` +
      `<feDisplacementMap in="${blur ? 'soft' : 'SourceGraphic'}" in2="map" scale="${m.maxD * 2}" xChannelSelector="R" yChannelSelector="G" result="refracted"/>` +
      `<feImage href="${m.spec}" x="0" y="0" width="${w}" height="${h}" result="spec"/>` +
      `<feBlend in="spec" in2="refracted" mode="normal"/>`;
    ensureDefs().appendChild(flt);
    rec = { key, id, node: flt, refs: 0 };
    cache.set(key, rec);
    return rec;
  }

  function release(rec) {
    if (!rec || --rec.refs > 0) return;
    rec.node.remove();
    cache.delete(rec.key);
  }

  /* ---- Per-element handling (Chromium) ---------------------------------- */
  const state = new WeakMap();   // el -> { rec, timer, ready, blur }

  function cornerRadii(el, w, h) {
    const cs = getComputedStyle(el);
    const one = v => {
      const n = parseFloat(v) || 0;
      return /%/.test(v) ? n / 100 * Math.min(w, h) : n;
    };
    return [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius]
      .map(v => Math.round(Math.min(one(v), w / 2, h / 2)));
  }

  function refresh(el) {
    const s = state.get(el);
    if (!s) return;
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
    if (!w || !h) return;                      // hidden for now; the ResizeObserver will call again
    const rec = getFilter(w, h, cornerRadii(el, w, h), s.blur, s.opts);
    if (rec === s.rec) { s.ready = true; return; }
    rec.refs++;
    el.style.setProperty('--glass', `url(#${rec.id})`);
    release(s.rec);
    s.rec = rec; s.ready = true;
  }

  const ro = supported ? new ResizeObserver(entries => {
    for (const { target } of entries) {
      const s = state.get(target);
      if (!s) continue;
      if (!s.ready) { refresh(target); continue; }          // first build is immediate
      clearTimeout(s.timer);                                 // later ones wait for the size to settle
      s.timer = setTimeout(() => refresh(target), 140);
    }
  }) : null;

  function add(target, blur = 0, extra) {
    const list = typeof target === 'string' ? document.querySelectorAll(target) : (target.nodeType ? [target] : target);
    for (const el of list) {
      if (state.has(el)) continue;
      const own = parseFloat(el.dataset.blur);
      const st = { rec: null, timer: 0, ready: false, blur: isNaN(own) ? blur : own, opts: optsFor(el, extra) };
      state.set(el, st);
      if (supported) ro.observe(el);
      else if (el.hasAttribute('data-liquid-glass')) photoGlass(el);   // everything else keeps the CSS 5px blur
    }
  }

  // Re-read an element's data attributes and rebuild its glass.
  function update(el) {
    const s = state.get(el);
    if (!s) return;
    const own = parseFloat(el.dataset.blur);
    if (!isNaN(own)) s.blur = own;
    s.opts = optsFor(el);
    const p = photos.get(el);
    if (p) { p.css = ''; if (p.glass) { p.glass.update(optics(el.offsetWidth, el.offsetHeight, s.opts)); } schedule(); }
    else if (supported) refresh(el);
  }

  function remove(el) {
    const s = state.get(el);
    if (!s) return;
    clearTimeout(s.timer);
    if (ro) ro.unobserve(el);
    dropPhoto(el);
    release(s.rec);
    el.style.removeProperty('--glass');
    state.delete(el);
  }

  /* ---- FALLBACK (Firefox, Safari, ...): liquidglass.dev glass over the page wallpaper ----
     Each [data-liquid-glass] element gets a layer holding a copy of the page's background image,
     lined up with the real one. liquidglass.dev's engine refracts that layer with `filter: url()`.
     It only refracts the wallpaper image (not text or other elements behind). If the engine cannot
     load or the page has no background image, the element keeps the plain CSS blur. */
  const ENGINE_URL = SCRIPT_SRC ? new URL('liquidglass-engine.js', SCRIPT_SRC).href : 'liquidglass-engine.js';
  const photos = new Map();      // element -> { layer, copy, glass, css }
  const imgSizes = new Map();    // url -> [w, h] | false (failed) | 'pending'
  let engine = null, enginePromise = null, engineFailed = false;
  let bg = null;                 // the page background we copy, or null
  let rafId = 0, until = 0;
  const PAD = 24;                // the copy extends this far past the element so its blur has no faded edge

  function loadEngine() {
    if (!enginePromise) {
      enginePromise = import(ENGINE_URL).then(m => { engine = m; updateBg(); },
                                               () => { engineFailed = true; updateBg(); });
    }
    return enginePromise;
  }

  function loadImage(url) {
    imgSizes.set(url, 'pending');
    const img = new Image();
    img.onload = () => { imgSizes.set(url, img.naturalWidth ? [img.naturalWidth, img.naturalHeight] : false); updateBg(); };
    img.onerror = () => { imgSizes.set(url, false); updateBg(); };
    img.src = url;
  }

  // The page background (html's if it has one, otherwise body's), if it is a single image.
  function readBg() {
    let cs = getComputedStyle(document.documentElement);
    if (cs.backgroundImage === 'none' && /^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor)) {
      cs = getComputedStyle(document.body);
    }
    const m = /^url\((["']?)(.+?)\1\)$/.exec(cs.backgroundImage.trim());
    if (!m || /\)\s*,/.test(cs.backgroundImage)) return null;
    const url = m[2], dims = imgSizes.get(url);
    if (dims === undefined) { loadImage(url); return 'pending'; }
    if (dims === 'pending') return 'pending';
    if (!dims) return null;
    return { url, iw: dims[0], ih: dims[1], color: cs.backgroundColor, repeat: cs.backgroundRepeat,
             size: cs.backgroundSize, pos: cs.backgroundPosition, attach: cs.backgroundAttachment };
  }

  // Where the page background image is painted, in viewport pixels.
  function bgGeometry() {
    const r = document.documentElement.getBoundingClientRect();
    const fixed = bg.attach === 'fixed';
    const aw = fixed ? innerWidth : r.width, ah = fixed ? innerHeight : r.height;
    let w, h;
    if (bg.size === 'cover' || bg.size === 'contain') {
      const k = (bg.size === 'cover' ? Math.max : Math.min)(aw / bg.iw, ah / bg.ih);
      w = bg.iw * k; h = bg.ih * k;
    } else {
      const [sx, sy = 'auto'] = bg.size.split(/\s+/);
      const len = (t, a) => t === 'auto' ? null : (/%$/.test(t) ? parseFloat(t) / 100 * a : parseFloat(t));
      w = len(sx, aw); h = len(sy, ah);
      if (w == null && h == null) { w = bg.iw; h = bg.ih; }
      else if (w == null) w = h * bg.iw / bg.ih;
      else if (h == null) h = w * bg.ih / bg.iw;
    }
    const [px, py = '50%'] = bg.pos.split(/\s+/);
    const at = (t, a, i) => /%$/.test(t) ? (a - i) * parseFloat(t) / 100 : parseFloat(t) || 0;
    return { w, h, ox: (fixed ? 0 : r.left) + at(px, aw, w), oy: (fixed ? 0 : r.top) + at(py, ah, h) };
  }

  // The engine's optics for an element of this size: the same rim width and bend as the Chromium
  // glass (OPTS), expressed in liquidglass.dev's parameters.
  function optics(w, h, o) {
    const bezel = bezelFor(w, h, o);
    const bend = Math.max(...profile(o.thickness * (bezel / o.bezel), o.ior));
    return { refraction: bend, bezel: bezel / (Math.min(w, h) / 2), curvature: 4, ior: o.ior,
             chroma: 0, blur: 0, specular: o.specular, specularWidth: 2.5, lightAngle: o.lightAngle };
  }

  function photoGlass(el) {
    if (photos.has(el)) return;
    photos.set(el, { layer: null, copy: null, glass: null, css: '', shown: false });
    bg = readBg();
    loadEngine();
    listen();
    sync();
  }

  function dropPhoto(el) {
    const p = photos.get(el);
    if (!p) return;
    if (p.mo) p.mo.disconnect();
    clearTimeout(p.handTimer);
    if (p.glass) p.glass.destroy();
    if (p.layer) p.layer.remove();
    if (p.wrap) p.wrap.remove();
    photos.delete(el);
    el.classList.remove('lg-photo-on', 'lg-photo-failed');
  }

  // Build, update or give up on every photo glass, depending on what is loaded so far.
  function sync() {
    const ready = engine && bg && bg !== 'pending';
    const failed = engineFailed || bg === null;      // no engine, or no background image to refract
    for (const [el, p] of photos) {
      if (ready) {
        if (!p.layer && !p.done) build(el, p);
        if (p.layer) place(el, p);
      } else if (failed) {
        el.classList.add('lg-photo-failed');          // style.css puts the plain 5px blur back
      }
    }
  }

  function build(el, p) {
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    const layer = document.createElement('span');
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none;z-index:0;' +
                          'opacity:0;transition:opacity .25s ease-out';
    const copy = document.createElement('span');
    copy.style.cssText = 'position:absolute;display:block';
    layer.appendChild(copy);
    el.prepend(layer);
    p.layer = layer; p.copy = copy;
    const w = el.offsetWidth, h = el.offsetHeight;
    p.glass = engine.createGlass(layer, { fit: true, clip: true, radius: cornerRadius(el, w, h), ...optics(w, h, state.get(el).opts) });
    // The intro circle grows ~14x when clicked. Firefox freezes for ~200ms if a refracting layer sits
    // inside something that is about to scale that far, so the glass leaves the circle first.
    p.mo = new MutationObserver(() => { if (el.classList.contains('expanding')) handOff(el, p); });
    p.mo.observe(el, { attributes: true, attributeFilter: ['class'] });
    el.classList.remove('lg-photo-failed');
    el.classList.add('lg-photo-on');                  // style.css turns the CSS backdrop-filter off
    requestAnimationFrame(() => { layer.style.opacity = '1'; });
  }

  // Move the glass out of the element into a fixed wrapper at its current on-screen size and fade it
  // out there, while the (now cheap) element does the scaling. Runs before the first scaled frame.
  function handOff(el, p) {
    if (!p.layer || p.done) return;
    p.done = true;
    const ow = el.offsetWidth, oh = el.offsetHeight, r = el.getBoundingClientRect(), k = r.width / ow || 1;
    const wrap = document.createElement('div');
    wrap.setAttribute('aria-hidden', 'true');
    wrap.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${ow}px;height:${oh}px;` +
      `transform-origin:0 0;transform:scale(${k.toFixed(4)});z-index:99;pointer-events:none;opacity:1;` +
      'transition:opacity .3s ease-out';
    wrap.appendChild(p.layer);
    document.body.appendChild(wrap);
    p.wrap = wrap;
    wrap.getBoundingClientRect();                    // commit opacity:1 so the fade below is a transition
    wrap.style.opacity = '0';
    p.handTimer = setTimeout(() => {
      p.glass.destroy(); wrap.remove();
      p.glass = p.layer = p.wrap = null;
    }, 400);
  }

  const cornerRadius = (el, w, h) => cornerRadii(el, w, h)[0] || 0;

  // Line the copy up with the page wallpaper, whatever the element's current CSS scale is.
  function place(el, p) {
    const ow = el.offsetWidth, oh = el.offsetHeight;
    if (!ow || !oh) return;
    if (!p.layer) return;                            // handed off (see handOff)
    const g = bgGeometry();
    const r = el.getBoundingClientRect();
    const k = r.width / ow || 1;                     // the element's current CSS scale
    p.glass.update({ radius: cornerRadius(el, ow, oh), ...optics(ow, oh, state.get(el).opts) });
    const css = `left:-${PAD}px;top:-${PAD}px;width:${ow + 2 * PAD}px;height:${oh + 2 * PAD}px;` +
      `background-image:url("${bg.url}");background-repeat:${bg.repeat};background-color:${bg.color};` +
      // blurred like the page behind it (--page-blur, see style.css), at 1:1 on screen whatever k is
      `filter:blur(calc(var(--page-blur, 5px) / ${k.toFixed(4)}));transition:filter 1s ease-out;` +
      `background-size:${(g.w / k).toFixed(2)}px ${(g.h / k).toFixed(2)}px;` +
      `background-position:${((g.ox - r.left) / k + PAD).toFixed(2)}px ${((g.oy - r.top) / k + PAD).toFixed(2)}px`;
    if (css !== p.css) { p.copy.style.cssText = 'position:absolute;display:block;' + css; p.css = css; }
  }

  function updateBg() { bg = readBg(); sync(); schedule(); }

  function tick() {
    rafId = 0;
    if (!photos.size) return;
    sync();
    if (performance.now() < until) rafId = requestAnimationFrame(tick);
  }
  function schedule(ms = 1500) {
    until = Math.max(until, performance.now() + ms);
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  let listening = false;
  function listen() {
    if (listening) return;
    listening = true;
    addEventListener('scroll', () => schedule(300), { capture: true, passive: true });
    addEventListener('resize', updateBg);
    addEventListener('load', updateBg);
    // anything that animates or transitions can move or scale the element, so keep the copy in step
    ['animationstart', 'animationend', 'transitionrun', 'transitionend']
      .forEach(t => document.addEventListener(t, () => schedule(), true));
  }

  function init() { TARGETS.forEach(([sel, blur]) => add(sel, blur)); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.LiquidGlass = { supported, OPTS, bezelFor, add, update, remove };
})();
