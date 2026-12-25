// The same snow as in the Android app: the place of a flake follows from the time alone.
const MARGIN = 14;
const TAU = Math.PI * 2;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fraction = n => n - Math.floor(n);

export function snowField(count) {
  return Array.from({length: count}, (_, i) => {
    const part = (i + .5) / count;
    return {
      x: fraction((i + 1) * .7548776662), y: fraction((i + 1) * .5698402910),
      phase: fraction((i + 1) * .3819660113) * TAU,
      // 0 is far away: small, faint and slow. Most of the snow is far.
      depth: part * part
    };
  });
}

export function flakeAt(flake, seconds, width, height) {
  const across = width + 2 * MARGIN, down = height + 2 * MARGIN;
  const sway = Math.sin(seconds * (.5 + .4 * flake.y) + flake.phase) * (6 + 10 * flake.depth);
  return {
    x: (flake.x * across + seconds * (3 + 5 * flake.depth) + sway + across) % across - MARGIN,
    y: (flake.y * down + seconds * (20 + 34 * flake.depth)) % down - MARGIN
  };
}

/** How much snow holds at x on an edge with round corners: 0 on the steep part, 1 on the flat. */
export function snowHold(x, width, radius) {
  const near = Math.min(x, width - x);
  if (near < 0) return 0;
  if (near >= radius) return 1;
  const steep = (radius - near) / radius / .84;
  return Math.max(0, Math.min(1, 1 - steep * steep));
}

const mound = x => Math.max(.3, Math.min(1,
  .66 + .21 * Math.sin(x / 23 + .8) + .12 * Math.sin(x / 9.3 + 2.1) + .04 * Math.sin(x / 4.1)));

function sized(canvas, width, height) {
  const ratio = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const pen = canvas.getContext('2d');
  pen.scale(ratio, ratio);
  return pen;
}

/** A six-armed flake drawn once; the large flakes are copies of this picture. */
function crystal(color) {
  const canvas = document.createElement('canvas'), side = 11, scale = 3;
  canvas.width = canvas.height = side * scale;
  const pen = canvas.getContext('2d');
  pen.scale(scale, scale);
  pen.translate(side / 2, side / 2);
  pen.strokeStyle = color;
  pen.lineWidth = side * .085;
  pen.lineCap = 'round';
  const arm = side * .44;
  for (let n = 0; n < 6; n++) {
    pen.beginPath();
    pen.moveTo(0, 0); pen.lineTo(arm, 0);
    for (const way of [-1, 1]) {
      pen.moveTo(arm * .56, 0);
      pen.lineTo(arm * .56 + arm * .17, way * arm * .294);
    }
    pen.stroke();
    pen.rotate(TAU / 6);
  }
  return canvas;
}

const DEPTH = 11, ROOM = 14, BELOW = 26;

function drawDrift(canvas, nav, dark) {
  const width = nav.offsetWidth, height = nav.offsetHeight;
  if (!width || !height) return;
  canvas.style.width = width + 'px';
  canvas.style.height = ROOM + BELOW + 'px';
  canvas.style.left = nav.getBoundingClientRect().left - nav.parentElement.getBoundingClientRect().left + 'px';
  canvas.style.top = nav.getBoundingClientRect().top - nav.parentElement.getBoundingClientRect().top - ROOM + 'px';
  const pen = sized(canvas, width, ROOM + BELOW);
  pen.translate(0, ROOM);
  const round = Math.min(parseFloat(getComputedStyle(nav).borderTopLeftRadius) || 0, height / 2, width / 2);
  const edge = x => {
    const away = round - Math.min(x, width - x);
    return away <= 0 ? 0 : round - Math.sqrt(Math.max(0, round * round - away * away));
  };
  const steps = Math.max(2, Math.floor(width / 2.5));
  const drift = new Path2D(), rim = new Path2D();
  let rimStarted = false;
  for (let i = 0; i <= steps; i++) {
    const x = width * i / steps, hold = snowHold(x, width, round), y = edge(x) - hold * mound(x) * DEPTH;
    if (i) drift.lineTo(x, y); else drift.moveTo(x, y);
    if (hold > .04) { if (rimStarted) rim.lineTo(x, y); else rim.moveTo(x, y); rimStarted = true; }
  }
  for (let i = steps; i >= 0; i--) {
    const x = width * i / steps;
    // The lower edge hangs over the bar in short soft tongues.
    const tongue = 1.6 + 2.6 * Math.abs(Math.sin(x / 15 + .5)) * Math.abs(Math.sin(x / 6.2));
    drift.lineTo(x, edge(x) + snowHold(x, width, round) * tongue);
  }
  drift.closePath();
  const body = pen.createLinearGradient(0, -9, 0, 4.5 + round * .3);
  // White snow would vanish on a white page: in daylight its shaded side is blue.
  (dark ? ['#fff', '#dce7f3', '#a9bed6'] : ['#f4f9ff', '#cfe0f1', '#8fb0d1']).forEach((c, i) => body.addColorStop(i / 2, c));
  pen.save();
  pen.translate(0, 1.6);
  pen.fillStyle = dark ? 'rgba(0,0,0,.34)' : 'rgba(0,0,0,.2)';
  pen.fill(drift);
  pen.restore();
  pen.fillStyle = body;
  pen.fill(drift);
  pen.strokeStyle = dark ? 'rgba(255,255,255,.9)' : 'rgba(157,179,202,.85)';
  pen.lineWidth = .8;
  pen.stroke(rim);
}

/** Falling snow under the bars and a drift on the bottom bar. Neither takes touches. */
export function initSnow(shell, nav) {
  const make = name => {
    const canvas = document.createElement('canvas');
    canvas.className = name;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.hidden = true;
    shell.append(canvas);
    return canvas;
  };
  const sky = make('snow-sky'), drift = make('snow-drift');
  let on = false, dark = true, pen = null, flakes = [], flake = null, frame = 0, width = 0, height = 0, last = 0, seconds = 0;

  function layout() {
    if (!on) return;
    width = shell.clientWidth;
    height = shell.clientHeight;
    pen = sized(sky, width, height);
    flakes = snowField(Math.max(24, Math.min(130, Math.floor(width * height / 5200))));
    flake = crystal(dark ? '#fff' : '#7d9bbb');
    drawDrift(drift, nav, dark);
    paint();
  }

  function dots(from, to, size, alpha) {
    pen.beginPath();
    for (const item of flakes) {
      if (item.depth < from || item.depth >= to) continue;
      const {x, y} = flakeAt(item, seconds, width, height);
      pen.moveTo(x + size, y);
      pen.arc(x, y, size, 0, TAU);
    }
    pen.globalAlpha = alpha;
    pen.fill();
  }

  function paint() {
    if (!pen) return;
    pen.clearRect(0, 0, width, height);
    // With "reduce motion" on, the snow only lies on the bar.
    if (reduced.matches) return;
    pen.fillStyle = dark ? '#fff' : '#7d9bbb';
    dots(0, .3, 1.1, dark ? .34 : .42);
    dots(.3, .72, 1.8, dark ? .52 : .58);
    pen.globalAlpha = dark ? .53 : .65;
    for (const item of flakes) {
      if (item.depth < .72) continue;
      const {x, y} = flakeAt(item, seconds, width, height), side = 11 * (.7 + .5 * item.depth);
      pen.save();
      pen.translate(x, y);
      pen.rotate(item.phase + seconds * (.24 + .21 * item.x));
      pen.drawImage(flake, -side / 2, -side / 2, side, side);
      pen.restore();
    }
    pen.globalAlpha = 1;
  }

  function step(now) {
    frame = requestAnimationFrame(step);
    // Snow is slow: more than 60 frames a second only cost battery.
    if (now - last < 14) return;
    seconds += Math.min(.1, (now - last) / 1000);
    last = now;
    paint();
  }

  function run() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!on || document.hidden || reduced.matches) { paint(); return; }
    last = performance.now();
    frame = requestAnimationFrame(step);
  }

  if (window.ResizeObserver) {
    const watch = new ResizeObserver(layout);
    watch.observe(shell);
    watch.observe(nav);
  } else window.addEventListener('resize', layout);
  document.addEventListener('visibilitychange', run);
  reduced.addEventListener?.('change', run);

  return (show, isDark) => {
    if (show === on && isDark === dark && !show) return;
    on = show;
    dark = isDark;
    sky.hidden = drift.hidden = !on;
    layout();
    run();
  };
}
