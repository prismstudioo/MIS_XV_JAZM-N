/* ============================================================
   EFFECTS · Partículas (canvas), mariposas (SVG) y sonido
   Todo optimizado con requestAnimationFrame + un solo bucle.
   ============================================================ */
(function () {
  'use strict';

  const cfg = XV.config;

  /* ----------------------------------------------------------
     Utilidades
     ---------------------------------------------------------- */
  const rand  = (a, b) => a + Math.random() * (b - a);
  const pick  = arr => arr[(Math.random() * arr.length) | 0];
  const GOLDS = ['#fff4c2', '#e9c765', '#d4af37', '#ffe9a8', '#c9a227'];

  /* ============================================================
     1) SISTEMA DE PARTÍCULAS EN CANVAS
        - Capa ambiental: polvo dorado constante y sutil.
        - Capa mágica: explosión de destellos durante la sacudida.
     ============================================================ */
  const Particles = (function () {
    let ambientCv, ambientCx, magicCv, magicCx, dpr = 1, W = 0, H = 0;
    const ambient = [];
    const magic = [];
    let running = false;

    function resize() {
      const wasEmpty = (W === 0 || H === 0);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      // Si veníamos de un tamaño inválido, redistribuye el polvo ambiental
      if (wasEmpty && W > 0 && H > 0 && ambient.length) initAmbient();
      [ambientCv, magicCv].forEach(cv => {
        cv.width  = W * dpr;
        cv.height = H * dpr;
        cv.style.width  = W + 'px';
        cv.style.height = H + 'px';
      });
      ambientCx.setTransform(dpr, 0, 0, dpr, 0, 0);
      magicCx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    /* -- Partícula ambiental (polvo dorado flotante) -- */
    function makeAmbient() {
      return {
        x: rand(0, W), y: rand(0, H),
        r: rand(0.6, 2.6),
        vy: rand(-0.15, -0.5),          // sube muy lento
        vx: rand(-0.25, 0.25),
        a: rand(0.15, 0.75),            // opacidad base
        tw: rand(0.008, 0.03),          // velocidad de parpadeo
        p: rand(0, Math.PI * 2),        // fase de parpadeo
        c: pick(GOLDS),
      };
    }

    function initAmbient() {
      ambient.length = 0;
      for (let i = 0; i < cfg.particles.ambientCount; i++) ambient.push(makeAmbient());
    }

    /* -- Emitir partículas mágicas (durante la sacudida) --
       intensity 0..1 controla cuántas nacen por frame. */
    function emitMagic(intensity) {
      if (magic.length >= cfg.particles.maxMagic) return;
      const n = Math.ceil(intensity * 14);
      for (let i = 0; i < n; i++) {
        const angle = rand(0, Math.PI * 2);
        const speed = rand(1, 7) * (0.5 + intensity);
        magic.push({
          x: rand(0, W),
          y: rand(H * 0.2, H * 0.85),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - rand(0.5, 2),
          r: rand(1, 3.6),
          life: 1,
          decay: rand(0.006, 0.02),
          c: pick(GOLDS),
          spin: rand(-0.2, 0.2),
          rot: rand(0, Math.PI * 2),
        });
      }
    }

    /* -- Estallido puntual (transición entre pantallas) -- */
    function burst(cx, cy, count) {
      count = count || 160;
      for (let i = 0; i < count; i++) {
        const angle = rand(0, Math.PI * 2);
        const speed = rand(2, 11);
        magic.push({
          x: cx, y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: rand(1.2, 4),
          life: 1,
          decay: rand(0.008, 0.02),
          c: pick(GOLDS),
          spin: rand(-0.3, 0.3),
          rot: rand(0, Math.PI * 2),
        });
      }
    }

    /* -- Dibujo de un destello en forma de chispa de 4 puntas -- */
    function drawSpark(cx, x, y, r, color, alpha, rot) {
      cx.save();
      cx.globalAlpha = alpha;
      cx.translate(x, y);
      cx.rotate(rot);
      cx.fillStyle = color;
      cx.shadowBlur = r * 4;
      cx.shadowColor = color;
      cx.beginPath();
      for (let i = 0; i < 4; i++) {
        cx.rotate(Math.PI / 2);
        cx.moveTo(0, 0);
        cx.quadraticCurveTo(r * 0.5, r * 0.5, 0, r * 2.4);
        cx.quadraticCurveTo(-r * 0.5, r * 0.5, 0, 0);
      }
      cx.fill();
      cx.restore();
    }

    function frame() {
      /* Revalida dimensiones si la ventana cambió sin disparar 'resize'
         (p. ej. rotación, barras del navegador, entornos de previsualización) */
      if (W !== window.innerWidth || H !== window.innerHeight) resize();

      /* --- Ambiental --- */
      ambientCx.clearRect(0, 0, W, H);
      for (const p of ambient) {
        p.x += p.vx; p.y += p.vy; p.p += p.tw;
        if (p.y < -10) { p.y = H + 10; p.x = rand(0, W); }
        if (p.x < -10) p.x = W + 10; else if (p.x > W + 10) p.x = -10;
        const a = p.a * (0.55 + 0.45 * Math.sin(p.p));
        ambientCx.globalAlpha = a;
        ambientCx.fillStyle = p.c;
        ambientCx.shadowBlur = p.r * 3;
        ambientCx.shadowColor = p.c;
        ambientCx.beginPath();
        ambientCx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ambientCx.fill();
      }
      ambientCx.globalAlpha = 1;
      ambientCx.shadowBlur = 0;

      /* --- Mágicas --- */
      magicCx.clearRect(0, 0, W, H);
      for (let i = magic.length - 1; i >= 0; i--) {
        const m = magic[i];
        m.x += m.vx; m.y += m.vy;
        m.vy += 0.05;                 // gravedad ligera
        m.vx *= 0.99;
        m.rot += m.spin;
        m.life -= m.decay;
        if (m.life <= 0) { magic.splice(i, 1); continue; }
        drawSpark(magicCx, m.x, m.y, m.r, m.c, Math.max(0, m.life), m.rot);
      }
      magicCx.shadowBlur = 0;

      if (running) requestAnimationFrame(frame);
    }

    function start() {
      if (running) return;
      running = true;
      requestAnimationFrame(frame);
    }

    function init() {
      ambientCv = document.getElementById('ambient-canvas');
      magicCv   = document.getElementById('magic-canvas');
      ambientCx = ambientCv.getContext('2d');
      magicCx   = magicCv.getContext('2d');
      resize();
      initAmbient();
      window.addEventListener('resize', () => { resize(); initAmbient(); });
    }

    return { init, start, emitMagic, burst, clearMagic: () => (magic.length = 0) };
  })();

  /* ============================================================
     2) MARIPOSAS · elementos SVG con rutas propias (GSAP)
        Cada una vuela distinto: cruza, descansa, despega.
     ============================================================ */
  const Butterflies = (function () {
    const all = [];

    function make(layer, i) {
      const el = document.createElement('div');
      el.className = 'butterfly will-anim';
      el.innerHTML = '<svg viewBox="0 0 100 90"><use href="#svg-butterfly"></use></svg>';
      const scale = rand(0.6, 1.15);
      el.style.transform = `scale(${scale})`;
      layer.appendChild(el);

      const bf = { el, scale, alive: true };
      all.push(bf);
      flyLoop(bf);
      return bf;
    }

    /* Cada ciclo: aparece por un borde, cruza con curvas suaves,
       a veces descansa, y vuelve a despegar hacia otro borde. */
    function flyLoop(bf) {
      const W = window.innerWidth, H = window.innerHeight;
      const edge = (Math.random() * 4) | 0;
      let sx, sy;
      if (edge === 0)      { sx = rand(-8, W);      sy = -10; }
      else if (edge === 1) { sx = W + 10;           sy = rand(0, H); }
      else if (edge === 2) { sx = rand(-8, W);      sy = H + 10; }
      else                 { sx = -10;              sy = rand(0, H); }

      const ex = rand(W * 0.1, W * 0.9);
      const ey = rand(H * 0.1, H * 0.85);
      const midX = rand(Math.min(sx, ex), Math.max(sx, ex));
      const midY = rand(Math.min(sy, ey), Math.max(sy, ey));
      const dur = rand(7, 14);
      const willRest = Math.random() < 0.45;

      gsap.set(bf.el, { x: sx, y: sy, opacity: 0 });

      const tl = gsap.timeline({
        onComplete: () => { if (bf.alive) flyLoop(bf); },
      });

      tl.to(bf.el, { opacity: 1, duration: 1 }, 0);
      tl.to(bf.el, {
        duration: dur,
        ease: 'sine.inOut',
        motionPath: {
          path: [{ x: sx, y: sy }, { x: midX, y: midY }, { x: ex, y: ey }],
          curviness: 1.4,
          autoRotate: false,
        },
        onUpdate: function () {
          // Orienta la mariposa hacia su avance (giro suave)
          const r = this.ratio || 0;
          bf.el.style.rotate = ((ex - sx) > 0 ? 8 : -8) * Math.sin(r * Math.PI) + 'deg';
        },
      }, 0);

      if (willRest) {
        // Descansa unos segundos posada
        tl.to(bf.el, { duration: rand(1.5, 3.5), ease: 'none' });
      }

      // Despega hacia un borde de salida
      const gx = rand(-40, W + 40), gy = rand(-40, -20);
      tl.to(bf.el, {
        duration: rand(5, 9),
        ease: 'sine.in',
        motionPath: {
          path: [{ x: ex, y: ey }, { x: rand(0, W), y: rand(0, H * 0.5) }, { x: gx, y: gy }],
          curviness: 1.5,
        },
      });
      tl.to(bf.el, { opacity: 0, duration: 1.2 }, '-=1.2');
    }

    function init() {
      const back  = document.getElementById('butterflies-back');
      const front = document.getElementById('butterflies-front');
      for (let i = 0; i < cfg.butterflies.back; i++)  make(back, i);
      for (let i = 0; i < cfg.butterflies.front; i++) make(front, i);
    }

    return { init };
  })();

  /* ============================================================
     3) SONIDO · estructura lista, SIN autoplay
        Se desbloquea con el primer gesto del usuario.
        Falla en silencio si los archivos no existen.
     ============================================================ */
  const Sound = (function () {
    let unlocked = false;
    const el = id => document.getElementById(id);

    function unlock() {
      if (unlocked) return;
      unlocked = true;
      // Intento suave de ambiente (ignora el error si no hay archivo o el navegador lo bloquea)
      play('snd-ambient', { loop: true, volume: 0.35 });
    }

    function play(id, opts = {}) {
      const a = el(id);
      if (!a) return;
      try {
        a.loop = !!opts.loop;
        a.volume = opts.volume != null ? opts.volume : 0.6;
        a.currentTime = 0;
        const pr = a.play();
        if (pr && pr.catch) pr.catch(() => {});
      } catch (e) { /* silencio */ }
    }

    return { unlock, play };
  })();

  /* Exponer módulos */
  XV.Particles   = Particles;
  XV.Butterflies = Butterflies;
  XV.Sound       = Sound;
})();
