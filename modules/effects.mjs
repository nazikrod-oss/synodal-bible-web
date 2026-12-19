const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export function updateLens(nav, target = nav.querySelector('[aria-current]') || nav.firstElementChild) {
  if (!target || root.dataset.lens !== 'true') return;
  nav.style.setProperty('--lens-left', target.offsetLeft + 'px');
  nav.style.setProperty('--lens-top', target.offsetTop + 'px');
  nav.style.setProperty('--lens-width', target.offsetWidth + 'px');
  nav.style.setProperty('--lens-height', target.offsetHeight + 'px');
}

export function initEffects(nav) {
  const resize = () => updateLens(nav);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(nav);
  else window.addEventListener('resize',resize);
  let press = null;
  let suppressClick = false;
  function reset() {
    if (!press) return;
    const {button} = press;
    button.classList.remove('spring-held');
    button.style.removeProperty('--light-x');
    button.style.removeProperty('--light-y');
    button.style.removeProperty('--pull-x');
    button.style.removeProperty('--pull-y');
    nav.classList.remove('sliding');
    press = null;
    resize();
  }
  document.addEventListener('pointerdown', e => {
    reset();
    suppressClick = false;
    const button = e.target.closest('button:not(:disabled)');
    if (!button || !e.isPrimary || e.button !== 0) return;
    const lens = root.dataset.lens === 'true' && nav.contains(button);
    const spring = root.dataset.spring === 'true' && !reduced.matches;
    if (!spring && !lens) return;
    press = {button, id:e.pointerId, x:e.clientX, y:e.clientY, lens, spring};
    if (spring) {
      const rect = button.getBoundingClientRect();
      press.left = rect.left;
      press.top = rect.top;
      button.style.setProperty('--light-x',e.clientX-rect.left+'px');
      button.style.setProperty('--light-y',e.clientY-rect.top+'px');
      button.classList.add('spring-held');
    }
  },true);
  document.addEventListener('pointermove', e => {
    if (!press || press.id !== e.pointerId) return;
    const dx = e.clientX-press.x, dy = e.clientY-press.y;
    if (press.lens && Math.abs(dx)>7) {
      nav.classList.add('sliding');
      const rect = nav.getBoundingClientRect();
      const width = press.button.offsetWidth;
      const x = Math.max(0,Math.min(rect.width-width,e.clientX-rect.left-width/2));
      nav.style.setProperty('--lens-left',x+'px');
      press.drag = true;
    }
    if (press.spring) {
      press.button.style.setProperty('--light-x',e.clientX-press.left+'px');
      press.button.style.setProperty('--light-y',e.clientY-press.top+'px');
      press.button.style.setProperty('--pull-x', 9*Math.tanh(dx/32)+'px');
      press.button.style.setProperty('--pull-y', 5*Math.tanh(dy/28)+'px');
    }
  },{capture:true, passive:true});
  document.addEventListener('pointerup', e => {
    if (!press || press.id !== e.pointerId) return;
    const drag = press.drag;
    reset();
    if (!drag) return;
    const rect = nav.getBoundingClientRect();
    suppressClick = true;
    if (e.clientY < rect.top-12 || e.clientY > rect.bottom+12 ||
        e.clientX < rect.left || e.clientX > rect.right) return;
    const buttons = Array.from(nav.querySelectorAll('button'));
    const index = Math.min(buttons.length-1, Math.floor((e.clientX-rect.left)*buttons.length/rect.width));
    buttons[index]?.click();
    resize();
  },true);
  document.addEventListener('click', e => {
    if (suppressClick && e.isTrusted && e.detail && nav.contains(e.target)) {
      suppressClick = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);
  document.addEventListener('pointercancel', reset, true);
  window.addEventListener('blur',reset);
}
