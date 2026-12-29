/* Shrinks the Lanyard status card to fit its box. The card is a fixed-size image (410px wide). */
(() => {
  document.querySelectorAll('.discord_card').forEach(box => {
    const img = box.querySelector('img');
    const fit = () => {
      if (!img.naturalWidth || !box.clientWidth) return;
      const k = Math.min(1, box.clientWidth / img.naturalWidth);   // never enlarge
      img.style.scale = k;
      box.style.height = img.naturalHeight * k + 'px';             // no empty space underneath
    };
    img.addEventListener('load', fit);
    new ResizeObserver(fit).observe(box);
    fit();
  });
})();
