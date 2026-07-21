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
    const TAU = Math.PI * 2;

    let ambientCv, ambientCx, magicCv, magicCx, dpr = 1, W = 0, H = 0;
    let running = false;

    /* --- Límites según el dispositivo (prioriza 60 FPS en móvil) --- */
    const isMobile   = !!(XV.support && XV.support.touch);
    const MAX_MAGIC  = isMobile ? 300 : 600;                 // tope duro de partículas mágicas
    const AMBIENT_N  = isMobile ? 30  : (cfg.particles.ambientCount || 60);
    const EMIT_RATE  = isMobile ? 8   : 14;                  // nacimientos por frame al sacudir
    const BURST_SCALE = isMobile ? 0.6 : 1;                  // escala de los estallidos

    /* --- Sprites pre-renderizados: el "glow" se hornea UNA sola vez.
       Así evitamos shadowBlur y trazado de paths por partícula (lo más
       caro en GPU/CPU). En cada frame sólo hacemos drawImage. --- */
    const SPARK_SS = 64, SPARK_REF = 4, SPARK_FACTOR = SPARK_SS / SPARK_REF; // 16
    const DUST_DS  = 32, DUST_REF  = 4, DUST_FACTOR  = DUST_DS  / DUST_REF;  // 8
    const sparkSprites = [];   // una chispa dorada por color
    const dustSprites  = [];   // un punto de polvo por color

    function buildSprites() {
      sparkSprites.length = 0;
      dustSprites.length = 0;

      // Chispa de 4 puntas con brillo horneado
      for (const color of GOLDS) {
        const c = document.createElement('canvas');
        c.width = c.height = SPARK_SS;
        const g = c.getContext('2d');
        g.translate(SPARK_SS / 2, SPARK_SS / 2);
        g.fillStyle = color;
        g.shadowColor = color;
        g.shadowBlur = SPARK_REF * 4;
        const r = SPARK_REF;
        g.beginPath();
        for (let k = 0; k < 4; k++) {
          g.rotate(Math.PI / 2);
          g.moveTo(0, 0);
          g.quadraticCurveTo(r * 0.5, r * 0.5, 0, r * 2.4);
          g.quadraticCurveTo(-r * 0.5, r * 0.5, 0, 0);
        }
        g.fill();
        sparkSprites.push(c);
      }

      // Polvo dorado: punto suave con degradado radial (glow sin shadowBlur)
      for (const color of GOLDS) {
        const c = document.createElement('canvas');
        c.width = c.height = DUST_DS;
        const g = c.getContext('2d');
        const cen = DUST_DS / 2;
        const grad = g.createRadialGradient(cen, cen, 0, cen, cen, cen);
        grad.addColorStop(0, color);
        grad.addColorStop(0.25, color);
        grad.addColorStop(1, color + '00');   // mismo color, alfa 0
        g.fillStyle = grad;
        g.beginPath();
        g.arc(cen, cen, cen, 0, TAU);
        g.fill();
        dustSprites.push(c);
      }
    }

    /* --- Polvo ambiental (cantidad fija, se reciclan al salir de pantalla) --- */
    const ambient = [];
    function makeAmbient() {
      return {
        x: rand(0, W), y: rand(0, H),
        r: rand(0.6, 2.6),
        vy: rand(-0.15, -0.5),
        vx: rand(-0.25, 0.25),
        a: rand(0.15, 0.75),
        tw: rand(0.008, 0.03),
        p: rand(0, TAU),
        s: (Math.random() * dustSprites.length) | 0,   // índice de sprite
      };
    }
    function initAmbient() {
      ambient.length = 0;
      for (let i = 0; i < AMBIENT_N; i++) ambient.push(makeAmbient());
    }

    /* --- POOL de partículas mágicas ---
       Array de tamaño fijo. Las activas viven al frente (0..magicCount-1).
       Nunca se crean ni se destruyen objetos: se reutilizan. --- */
    const magic = new Array(MAX_MAGIC);
    for (let i = 0; i < MAX_MAGIC; i++) {
      magic[i] = { x: 0, y: 0, vx: 0, vy: 0, r: 1, life: 0, decay: 0.01, rot: 0, spin: 0, s: 0 };
    }
    let magicCount = 0;

    // Toma un objeto libre del pool (o null si está lleno)
    function spawn() {
      if (magicCount >= MAX_MAGIC) return null;
      return magic[magicCount++];
    }

    /* -- Emitir partículas mágicas mientras se sacude (intensity 0..1) -- */
    function emitMagic(intensity) {
      const n = Math.ceil(intensity * EMIT_RATE);
      for (let i = 0; i < n; i++) {
        const m = spawn();
        if (!m) return;               // pool lleno: no crear más
        const angle = rand(0, TAU);
        const speed = rand(1, 7) * (0.5 + intensity);
        m.x = rand(0, W); m.y = rand(H * 0.2, H * 0.85);
        m.vx = Math.cos(angle) * speed;
        m.vy = Math.sin(angle) * speed - rand(0.5, 2);
        m.r = rand(1, 3.6); m.life = 1; m.decay = rand(0.006, 0.02);
        m.rot = rand(0, TAU); m.spin = rand(-0.2, 0.2);
        m.s = (Math.random() * sparkSprites.length) | 0;
      }
    }

    /* -- Estallido puntual (transición entre pantallas) -- */
    function burst(cx, cy, count) {
      count = Math.round((count || 160) * BURST_SCALE);
      for (let i = 0; i < count; i++) {
        const m = spawn();
        if (!m) return;
        const angle = rand(0, TAU);
        const speed = rand(2, 11);
        m.x = cx; m.y = cy;
        m.vx = Math.cos(angle) * speed;
        m.vy = Math.sin(angle) * speed;
        m.r = rand(1.2, 4); m.life = 1; m.decay = rand(0.008, 0.02);
        m.rot = rand(0, TAU); m.spin = rand(-0.3, 0.3);
        m.s = (Math.random() * sparkSprites.length) | 0;
      }
    }

    function resize() {
      const wasEmpty = (W === 0 || H === 0);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      if (wasEmpty && W > 0 && H > 0 && ambient.length) initAmbient();
      ambientCv.width  = W * dpr; ambientCv.height = H * dpr;
      ambientCv.style.width = W + 'px'; ambientCv.style.height = H + 'px';
      magicCv.width  = W * dpr; magicCv.height = H * dpr;
      magicCv.style.width = W + 'px'; magicCv.style.height = H + 'px';
      ambientCx.setTransform(dpr, 0, 0, dpr, 0, 0);
      magicCx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function frame() {
      if (W !== window.innerWidth || H !== window.innerHeight) resize();

      /* --- Polvo ambiental (drawImage de sprites, sin shadowBlur) --- */
      ambientCx.clearRect(0, 0, W, H);
      for (let k = 0; k < ambient.length; k++) {
        const p = ambient[k];
        p.x += p.vx; p.y += p.vy; p.p += p.tw;
        if (p.y < -10) { p.y = H + 10; p.x = rand(0, W); }
        if (p.x < -10) p.x = W + 10; else if (p.x > W + 10) p.x = -10;
        const a = p.a * (0.55 + 0.45 * Math.sin(p.p));
        const size = DUST_FACTOR * p.r;
        ambientCx.globalAlpha = a;
        ambientCx.drawImage(dustSprites[p.s], p.x - size * 0.5, p.y - size * 0.5, size, size);
      }
      ambientCx.globalAlpha = 1;

      /* --- Mágicas (pool + reciclaje O(1) por intercambio, sin splice) --- */
      magicCx.clearRect(0, 0, W, H);
      let i = 0;
      while (i < magicCount) {
        const m = magic[i];
        m.x += m.vx; m.y += m.vy;
        m.vy += 0.05;                 // gravedad ligera
        m.vx *= 0.99;
        m.rot += m.spin;
        m.life -= m.decay;
        if (m.life <= 0) {
          // Reciclar: intercambiar con la última activa y reducir el conteo.
          const last = magic[magicCount - 1];
          magic[magicCount - 1] = m;
          magic[i] = last;
          magicCount--;
          continue;                   // reprocesa el objeto que quedó en i
        }
        const size = SPARK_FACTOR * m.r;
        magicCx.globalAlpha = m.life;
        magicCx.save();
        magicCx.translate(m.x, m.y);
        magicCx.rotate(m.rot);
        magicCx.drawImage(sparkSprites[m.s], -size * 0.5, -size * 0.5, size, size);
        magicCx.restore();
        i++;
      }
      magicCx.globalAlpha = 1;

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
      buildSprites();
      resize();
      initAmbient();
      window.addEventListener('resize', () => { resize(); initAmbient(); });
    }

    return { init, start, emitMagic, burst, clearMagic: () => (magicCount = 0) };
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
      // Menos mariposas en celular (cada una anima varias alas + sombra).
      const mobile = !!(XV.support && XV.support.touch);
      const nb = mobile ? 2 : cfg.butterflies.back;
      const nf = mobile ? 1 : cfg.butterflies.front;
      for (let i = 0; i < nb; i++) make(back, i);
      for (let i = 0; i < nf; i++) make(front, i);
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
