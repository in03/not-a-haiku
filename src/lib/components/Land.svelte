<script>
  import { untrack } from 'svelte';
  /**
   * The hills behind the page. The sun comes up as the poem fills in, and each kept poem leaves a stone on the ridge.
   * @type {{ progress: number, kept: number, falling: number }}
   */
  let { progress, kept, falling } = $props();
  /** @type {HTMLCanvasElement} */
  let canvas;

  // Leaves in autumn, snow in winter, petals in spring. Seasons are the other way up down here.
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  const south = /^(Australia|Antarctica)\/|Auckland|Johannesburg|Maputo|Harare|Sao_Paulo|Buenos|Santiago|Montevideo|Asuncion|La_Paz|Fiji|Noumea|Chatham/.test(zone);
  const season = Math.floor(((new Date().getMonth() + (south ? 7 : 1)) % 12) / 3); // 0 winter, 1 spring, 2 summer, 3 autumn
  const FALL = [['#ffffff', '#dfe9ee', '#c9d8df'], ['#f4c6cd', '#f9e0df', '#e9a9b5'], ['#8fae62', '#b4c46f', '#6d8f55'], ['#d98a3d', '#c2602f', '#dcb04c']][season];

  $effect(() => {
    const c = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')), still = matchMedia('(prefers-reduced-motion: reduce)'), night = matchMedia('(prefers-color-scheme: dark)');
    let w = 0, h = 0, sun = untrack(() => progress), frame = 0, seen = true, last = 0, drops = untrack(() => falling), dropped = -1e9;
    /** @type {{ x: number, y: number, s: number, v: number, p: number, k: string }[]} */
    let leaves = [];
    /** @type {Record<string, string>} */
    let ink = {};
    const colours = () => { const s = getComputedStyle(canvas); for (const k of ['far', 'mid', 'ground', 'light', 'leaf', 's1', 's2', 's3', 's4', 'on-ground-soft']) ink[k] = s.getPropertyValue(`--${k}`).trim(); };
    const ridge = (/** @type {number} */ x, /** @type {number} */ n) => {
      const u = x + n * 913;
      return h * [0.48, 0.63, 0.79][n] + h * [0.13, 0.085, 0.045][n] * (Math.sin(u / [230, 170, 260][n]) + 0.45 * Math.sin(u / [97, 71, 113][n] + 2) + 0.12 * Math.sin(u / 23));
    };
    const draw = (/** @type {number} */ ms) => {
      const t = ms / 1000;
      c.clearRect(0, 0, w, h);
      const r = Math.min(58, 26 + w * 0.03), sx = w * 0.72, rest = ridge(sx, 0);
      c.globalAlpha = night.matches ? 0.92 : 0.85; c.fillStyle = ink.light;
      c.beginPath(); c.arc(sx, rest + r * 1.25 - sun * (r * 2.6), r, 0, 7); c.fill(); c.globalAlpha = 1;
      for (let n = 0; n < 3; n++) {
        c.fillStyle = ink[['far', 'mid', 'ground'][n]];
        c.beginPath(); c.moveTo(0, h);
        for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, ridge(x, n));
        c.lineTo(w + 6, h); c.fill();
      }
      // grass along the near ridge, all leaning in the same breeze
      c.lineCap = 'round'; c.strokeStyle = ink.ground; 
      for (let i = 0; i * 5 < w; i++) {
        const j = Math.sin(i * 127.1) * 43758.5, k = j - Math.floor(j), x = i * 5 + k * 4, y = ridge(x, 2) + 2, tall = 5 + k * k * 24 * (0.55 + 0.45 * Math.sin(x / 90));
        const lean = (Math.sin(t * 0.7 - x / 140) * 0.22 + Math.sin(t * 1.9 + i) * 0.05 + (k - 0.5) * 0.5) * tall;
        c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * 0.2, y - tall * 0.6, x + lean, y - tall); c.stroke();
      }
      // stones, stacked in fives
      for (let i = 0; i < Math.min(kept, 25); i++) {
        const pile = Math.floor(i / 5), up = i % 5, x = w * 0.2 + pile * 46 + Math.sin(i * 7) * 2, size = 17 - up * 2.4;
        c.fillStyle = ink[['s1', 's2', 's3', 's4'][(i * 3) % 4]];
        c.beginPath(); c.ellipse(x, ridge(w * 0.2 + pile * 46, 2) - 1 - up * 10, size, 5.6, Math.sin(i * 5) * 0.07, 0, 7); c.fill();
      }
      const age = (ms - dropped) / 1000;
      if (age < 9) for (const l of leaves) {
        const y = l.y + age * l.v; if (y < -20 || y > h) continue;
        c.save(); c.globalAlpha = Math.max(0, Math.min(1, y / 70, (h - y) / 60, 9 - age)); c.translate(l.x + Math.sin(age * 1.1 + l.p) * 34 + age * 9, y); c.rotate(Math.sin(age * 1.3 + l.p) * 0.9 + l.p);
        c.fillStyle = l.k; c.beginPath(); season ? c.ellipse(0, 0, l.s, l.s * 0.42 * (0.4 + 0.6 * Math.abs(Math.cos(age * 1.7 + l.p))), 0, 0, 7) : c.arc(0, 0, l.s * 0.4, 0, 7); c.fill(); c.restore();
      }
    };
    const loop = (/** @type {number} */ ms) => {
      frame = 0;
      if (ms - last > 30) {
        const goal = progress;
        sun = still.matches ? goal : sun + (goal - sun) * Math.min(1, (ms - last) / 700); last = ms;
        if (falling !== drops) { drops = falling; if (!still.matches) { dropped = ms; leaves = Array.from({ length: 34 }, (_, i) => ({ x: Math.random() * w * 1.1 - w * 0.1, y: -20 - Math.random() * h * 0.7, s: 5 + Math.random() * 6, v: h / 9 + Math.random() * h / 9, p: i * 2.4, k: FALL[i % 3] })); } }
        draw(still.matches ? 0 : ms);
      }
      if (seen && !document.hidden && !still.matches) frame = requestAnimationFrame(loop);
    };
    const go = () => { if (!frame) { last = Math.min(last, performance.now() - 31); frame = requestAnimationFrame(loop); } };
    const size = () => { const dpr = Math.min(devicePixelRatio || 1, 2); w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * dpr; canvas.height = h * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); colours(); go(); };
    poke = go;
    const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); });
    ro.observe(canvas); io.observe(canvas); night.addEventListener('change', size); document.addEventListener('visibilitychange', go);
    return () => { cancelAnimationFrame(frame); ro.disconnect(); io.disconnect(); night.removeEventListener('change', size); document.removeEventListener('visibilitychange', go); };
  });
  /** With reduced motion there's no loop running, so ask for one more frame. @type {() => void} */
  let poke = () => {};
  $effect(() => { progress; kept; falling; poke(); });
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
  canvas { position: absolute; inset: auto 0 -1px; width: 100%; height: 46svh; max-height: 480px; pointer-events: none; }
</style>
