// ── MAIN.JS — Abdeldjebar Ismail Labs ───────────────
'use strict';

// ── 1. LOADER ────────────────────────────────────────
(function initLoader() {
  const loader = document.getElementById('loader');
  const fill   = document.querySelector('.loader-fill');
  const pct    = document.querySelector('.loader-pct');
  let progress = 0;

  const interval = setInterval(() => {
    progress += Math.random() * 18;
    if (progress >= 100) {
      progress = 100;
      clearInterval(interval);
      setTimeout(() => loader.classList.add('done'), 300);
    }
    fill.style.width = progress + '%';
    pct.textContent  = Math.floor(progress) + '%';
  }, 80);
})();

// ── 2. CUSTOM CURSOR ─────────────────────────────────
(function initCursor() {
  const dot  = document.getElementById('cursor');
  const ring = document.getElementById('cursor-ring');
  let mx = 0, my = 0, rx = 0, ry = 0;

  document.addEventListener('mousemove', e => {
    mx = e.clientX; my = e.clientY;
    dot.style.left = mx + 'px';
    dot.style.top  = my + 'px';
  });

  (function animRing() {
    rx += (mx - rx) * 0.1;
    ry += (my - ry) * 0.1;
    ring.style.left = rx + 'px';
    ring.style.top  = ry + 'px';
    requestAnimationFrame(animRing);
  })();

  document.querySelectorAll('a, button, .project-card').forEach(el => {
    el.addEventListener('mouseenter', () => document.body.classList.add('hovering'));
    el.addEventListener('mouseleave', () => document.body.classList.remove('hovering'));
  });
})();

// ── 3. SCROLL REVEAL ─────────────────────────────────
(function initReveal() {
  const els = document.querySelectorAll('[data-reveal]');
  const obs = new IntersectionObserver(entries => {
    entries.forEach((e, i) => {
      if (e.isIntersecting) {
        setTimeout(() => e.target.classList.add('visible'), i * 70);
        obs.unobserve(e.target);
      }
    });
  }, { threshold: 0.1 });
  els.forEach(el => obs.observe(el));
})();

// ── 4. WEBGL ENGINE ───────────────────────────────────
// Shared mouse state (normalized 0..1)
const Mouse = { x: 0.5, y: 0.5 };
document.addEventListener('mousemove', e => {
  Mouse.x = e.clientX / window.innerWidth;
  Mouse.y = 1.0 - e.clientY / window.innerHeight;
});
document.addEventListener('touchmove', e => {
  const t = e.touches[0];
  Mouse.x = t.clientX / window.innerWidth;
  Mouse.y = 1.0 - t.clientY / window.innerHeight;
}, { passive: true });

// Generic scene runner — takes a canvas, frag shader, and options
function createGLScene(canvas, fragSrc, opts = {}) {
  if (!canvas) return;

  const gl = GLUtils.getGL(canvas, opts.alpha !== false);
  if (!gl) return;

  const prog = GLUtils.createProgram(gl, Shaders.VERT, fragSrc);
  if (!prog) return;

  const quad = GLUtils.createQuad(gl);

  // Uniforms
  const uTime  = gl.getUniformLocation(prog, 'u_time');
  const uRes   = gl.getUniformLocation(prog, 'u_res');
  const uMouse = gl.getUniformLocation(prog, 'u_mouse');

  let start = performance.now();
  let running = true;

  function render() {
    if (!running) return;
    GLUtils.resizeCanvas(canvas);

    const W = canvas.width, H = canvas.height;
    gl.viewport(0, 0, W, H);

    if (opts.alpha !== false) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(prog);
    GLUtils.bindQuad(gl, prog, quad);

    const t = (performance.now() - start) / 1000;
    gl.uniform1f(uTime,  t);
    gl.uniform2f(uRes,   W, H);
    gl.uniform2f(uMouse, Mouse.x, Mouse.y);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(render);
  }

  render();

  // Pause when offscreen (performance)
  const io = new IntersectionObserver(entries => {
    running = entries[0].isIntersecting;
    if (running) { start = performance.now() - start; render(); }
  });
  io.observe(canvas);

  return () => { running = false; io.disconnect(); };
}

// ── 5. HERO CANVAS ────────────────────────────────────
(function initHero() {
  const canvas = document.getElementById('gl-canvas');
  if (!canvas) return;

  const gl = GLUtils.getGL(canvas, false);
  if (!gl) return;

  const prog = GLUtils.createProgram(gl, Shaders.VERT, Shaders.FRAG_HERO);
  if (!prog) return;

  const quad   = GLUtils.createQuad(gl);
  const uTime  = gl.getUniformLocation(prog, 'u_time');
  const uRes   = gl.getUniformLocation(prog, 'u_res');
  const uMouse = gl.getUniformLocation(prog, 'u_mouse');

  const start = performance.now();

  function render() {
    GLUtils.resizeCanvas(canvas);
    const W = canvas.width, H = canvas.height;
    gl.viewport(0, 0, W, H);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    GLUtils.bindQuad(gl, prog, quad);
    gl.uniform1f(uTime,  (performance.now() - start) / 1000);
    gl.uniform2f(uRes,   W, H);
    gl.uniform2f(uMouse, Mouse.x, Mouse.y);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(render);
  }
  render();
})();

// ── 6. ABOUT BLOB ─────────────────────────────────────
(function initAbout() {
  createGLScene(
    document.getElementById('canvas-about'),
    Shaders.FRAG_BLOB,
    { alpha: true }
  );
})();

// ── 7. PROJECT CARD SHADERS ───────────────────────────
(function initProjectCards() {
  const shaderMap = {
    fluid:  Shaders.FRAG_FLUID,
    plasma: Shaders.FRAG_PLASMA,
    wave:   Shaders.FRAG_WAVE,
    nebula: Shaders.FRAG_NEBULA,
  };

  document.querySelectorAll('.proj-canvas[data-shader]').forEach(canvas => {
    const key  = canvas.dataset.shader;
    const frag = shaderMap[key];
    if (frag) createGLScene(canvas, frag, { alpha: false });
  });
})();

// ── 8. CONTACT RINGS ──────────────────────────────────
(function initContact() {
  createGLScene(
    document.getElementById('canvas-contact'),
    Shaders.FRAG_CONTACT,
    { alpha: true }
  );
})();

// ── 9. SMOOTH SCROLL + NAV HIGHLIGHT ─────────────────
(function initNav() {
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
      const target = document.querySelector(link.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth' });
    });
  });
})();
