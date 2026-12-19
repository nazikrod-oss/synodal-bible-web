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
    button.style.removeProperty('--press-scale');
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
      button.style.setProperty('--press-scale',String(Math.max(.955,1-5/Math.max(1,rect.width))));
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
    if (!press.drag && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return reset();
    if (press.lens && (press.drag || Math.abs(dx)>7)) {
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
      press.button.style.setProperty('--pull-x', (press.drag ? 0 : 6*Math.tanh(dx/25))+'px');
      press.button.style.setProperty('--pull-y', (press.drag ? 0 : 3*Math.tanh(dy/20))+'px');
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
  document.addEventListener('visibilitychange',reset);
  reduced.addEventListener?.('change',reset);
}
