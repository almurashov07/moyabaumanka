// The same canvas moves to the title bar in a conversation.
export function orb(canvas) {
  const c = canvas.getContext('2d', { alpha: true }),
    tau = Math.PI * 2,
    s = Math.sin,
    co = Math.cos;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let active = false,
    paused = false,
    mode = 'idle',
    economy = false,
    still = false,
    raf = 0,
    t = 0,
    last = 0,
    energy = 0.2,
    touch = 0,
    px = 0,
    py = 0,
    busy = 0,
    slow = false,
    visible = true,
    silver = true;
  const palettes = {
    'aura-violet': ['362271', '9463ff', 'ff9ee5', '8cdfff'],
    'aura-ocean': ['10337f', '308df8', '5affe2', 'c8faff'],
    'aura-lime': ['144932', '40b56c', 'e2ff67', '94ffe1'],
    'aura-solar': ['892239', 'ff6d33', 'ffe795', 'fff6cd'],
  };
  let base, colors;
  const unpack = (a) => a.map((v) => [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)));
  const offline = unpack(['343a43', '737d8a', '9aa6b5', 'd2dae5']);
  const error = unpack(['573f43', 'a57577', 'd7a7a5', 'f0d3cc']);
  function palette() {
    const theme = document.documentElement.dataset.theme;
    const tint = palettes[theme];
    silver = !tint;
    base = unpack(tint || ['30343a', '7d858f', 'bbc4ce', 'f1f4f7']);
    colors ??= structuredClone(base);
    wake();
  }
  function paint(now) {
    raf = 0;
    if (!active || document.hidden || !visible || paused) return;
    const frozen = still || reduce.matches,
      mini = canvas.parentElement?.id === 'ai-mini',
      lite = mini || economy || slow;
    if (!frozen && lite && now - last < 31) {
      wake();
      return;
    }
    const dt = Math.min(0.06, (now - last) / 1000) || 0.016;
    last = now;
    const target = mode === 'offline' ? offline : mode === 'error' ? error : base;
    let rgb = colors.map((row, i) =>
      row.map((v, j) => Math.round((colors[i][j] += (target[i][j] - v) * (frozen ? 1 : dt * 4)))).join(','),
    );
    const color = (i, a = 1) => 'rgba(' + rgb[i] + ',' + a + ')';
    const width = mini ? 88 : Math.round((lite ? 256 : 320) * Math.min(devicePixelRatio, lite ? 1 : 1.5));
    if (canvas.width !== width) {
      canvas.width = width;
      canvas.height = Math.round(width * 0.76);
    }
    c.setTransform(width / 320, 0, 0, width / 320, width / 2, canvas.height / 2);
    c.clearRect(-164, -126, 328, 252);
    energy +=
      ({ idle: 0.1, input: 0.34, waiting: 0.95, stream: 0.73, error: 0.15, offline: 0 }[mode] +
        touch -
        energy) *
      dt *
      5;
    touch *= Math.exp(-dt * 2);
    px *= 0.973;
    py *= 0.973;
    if (!frozen) t += dt * (0.52 + energy * 1.35);
    c.save();
    const scale = 1 + 0.013 * s(t * 1.4) + energy * 0.014 * (mode === 'stream' ? s(t * 3) : 1);
    c.scale(scale, scale);
    function wash(x, y, r, stops) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      stops.forEach(([n, v]) => g.addColorStop(n, v));
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    if (!silver && !mini)
      wash(0, 0, 106, [
        [0, color(1, 0.37)],
        [0.72, color(1, 0.11 + energy * 0.08)],
        [1, color(1, 0)],
      ]);
    function orbit(i, front) {
      c.save();
      c.rotate((i ? 0.41 : -0.31) + s(t * 0.4 + i) * 0.13);
      const r = 115 - i * 10,
        h = 32 + i * 21 + 4 * s(t * 0.6),
        a = (t * (0.68 + 0.12 * i) + i * 4) % tau;
      c.beginPath();
      c.ellipse(0, 0, r, h, 0, front ? 0 : Math.PI, front ? Math.PI : tau);
      c.strokeStyle = color(3, front ? 0.36 : 0.2);
      c.lineWidth = 0.68;
      c.stroke();
      if (s(a) > 0 === front) {
        const x = r * co(a),
          y = h * s(a);
        wash(x, y, 7, [
          [0, 'white'],
          [0.24, color(3, 0.8)],
          [1, color(3, 0)],
        ]);
      }
      c.restore();
    }
    if (!mini && !silver) {
      orbit(0, false);
      if (!lite) orbit(1, false);
    }
    c.save();
    c.beginPath();
    const points = lite ? 48 : 72;
    for (let i = 0; i < points; i++) {
      const a = (tau * i) / points,
        r = 85 + .85 * s(3 * a + t) + .66 * co(4 * a - t * .8) + energy * .55 * s(5 * a + 2 * t);
      c.lineTo(r * co(a), r * s(a));
    }
    c.closePath();
    c.fillStyle = color(0);
    c.fill();
    c.strokeStyle = color(3, 0.8);
    c.lineWidth = 1.4;
    c.stroke();
    c.clip();
    wash(-12 + px, 18 + py, 102, [
      [0, color(0)],
      [0.56, color(1, 0.61)],
      [0.88, color(2, 0.76)],
      [1, color(3, 0.96)],
    ]);
    c.globalCompositeOperation = 'screen';
    wash(-36 + 18 * s(t) + px, -40 + py, 77, [
      [0, '#ffffffe6'],
      [0.5, color(3, 0.53)],
      [1, color(1, 0)],
    ]);
    wash(47 * s(t * 0.76), 40 * co(t * 0.67), 68, [
      [0, color(2, 0.8)],
      [1, color(2, 0)],
    ]);
    wash(43 + px, -4 + py, 60, [
      [0, color(1, 0.68)],
      [1, color(1, 0)],
    ]);
    // Stacked translucent curved sheets with different flow directions.
    for (let i = 0; i < (lite ? 2 : 4); i++) {
      c.save();
      c.rotate(-0.63 + 0.42 * i + 0.25 * co(t * 0.58 + i));
      const y = 24 * s(t + i * 1.33),
        h = 44 * co(t * 0.7 + i);
      const grad = c.createLinearGradient(0, y - 44, 0, y + 60);
      grad.addColorStop(0, color((i % 3) + 1, 0));
      grad.addColorStop(0.38, color((i % 3) + 1, 0.31));
      grad.addColorStop(1, color(2, 0));
      const curve = (j) => {
        c.beginPath();
        c.moveTo(-92, y + h);
        c.bezierCurveTo(-29, y - 92 + j + py, 32, y + 86 - j + px, 92, y - h);
      };
      curve(0);
      c.lineTo(92, 100);
      c.lineTo(-92, 100);
      c.fillStyle = grad;
      c.fill();
      for (let j = 0; j < (lite ? 2 : 5); j++) {
        curve(j * 2.7);
        c.lineWidth = j ? 0.52 : 1.05;
        c.strokeStyle = color((i % 3) + 1, j ? 0.14 - j * 0.012 : 0.55);
        c.stroke();
      }
      c.restore();
    }
    wash(0, 0, 88, [
      [0, '#ffffff00'],
      [0.79, '#ffffff00'],
      [0.94, color(3, 0.23)],
      [1, '#ffffffbb'],
    ]);
    c.restore();
    if (!mini && !silver) {
      orbit(0, true);
      if (!lite) orbit(1, true);
      for (let i = 0; i < (lite ? 4 : 10); i++) {
        const a = i * 2.4 + t * 0.075,
          r = 87 + ((i * 19) % 43),
          x = co(a) * r * 1.14,
          y = s(a) * r * 0.85;
        c.fillStyle = color(3, 0.5 + 0.36 * s(i + t * 2));
        c.beginPath();
        c.arc(x, y, i % 8 ? 0.7 : 1.45, 0, tau);
        c.fill();
      }
    }
    c.restore();
    if (performance.now() - now > 11 && ++busy >= 6) slow = true;
    if (!frozen) wake();
  }
  function wake() {
    if (active && visible && !paused && !document.hidden && !raf) raf = requestAnimationFrame(paint);
  }
  canvas.addEventListener('pointerdown', (e) => {
    const b = canvas.getBoundingClientRect();
    px = ((e.clientX - b.left) / b.width) * 40 - 20;
    py = ((e.clientY - b.top) / b.height) * 40 - 20;
    touch = 1.5;
    wake();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  }).observe(canvas);
  new MutationObserver(palette).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  document.addEventListener('visibilitychange', wake);
  reduce.addEventListener('change', wake);
  palette();
  return {
    show(v) {
      active = v;
      wake();
    },
    pause(v) {
      paused = v;
      wake();
    },
    configure(p) {
      economy = p.eco;
      still = !p.motion;
      wake();
    },
    state(v) {
      mode = v;
      wake();
    },
    wake,
  };
}
