/* ============================================================
   NAVIGATION · Detección de SACUDIDA + transiciones de pantalla
   La invitación cambia ÚNICAMENTE al agitar el teléfono ~2 s.
   ============================================================ */
(function () {
  'use strict';
  const cfg = XV.config;

  /* ============================================================
     1) DETECTOR DE SACUDIDA
        Mide la variación de aceleración. Debe sostenerse ~2 s.
        Mientras se sacude, reporta progreso e intensidad para
        que EFFECTS emita más y más partículas mágicas.
     ============================================================ */
  const Shake = (function () {
    let last = { x: 0, y: 0, z: 0 };
    let held = 0;                 // ms acumulados de sacudida sostenida
    let lastTime = 0;
    let active = false;           // ¿escuchando?
    let busy = false;             // bloqueo durante una transición
    let quietFrames = 0;          // frames seguidos SIN sacudida (para el decaimiento)
    let onProgress = null, onComplete = null, onShakeTick = null;

    /* Núcleo compartido: acumula el "tiempo sacudiendo" y avisa cuando
       se cumple el objetivo. Sirve tanto para el acelerómetro (celular)
       como para el arrastre del mouse (computadora). */
    function accumulate(isShaking, intensity, dt) {
      if (dt > 100) dt = 100;                 // evita saltos si el evento se pausa
      if (isShaking) {
        quietFrames = 0;
        held = Math.min(cfg.shake.holdMs, held + dt);
        if (onShakeTick) onShakeTick(intensity);
      } else {
        // Tolera micro-pausas; tras varios frames quietos, decae suave.
        quietFrames++;
        if (quietFrames > 5) held = Math.max(0, held - dt * 1.4);
      }
      const progress = Math.min(1, held / cfg.shake.holdMs);
      if (onProgress) onProgress(progress);
      if (held >= cfg.shake.holdMs) {
        held = 0;
        if (onComplete) onComplete();
      }
    }

    /* --- Entrada 1: acelerómetro del teléfono --- */
    function handleMotion(e) {
      if (!active || busy) return;
      const acc = e.accelerationIncludingGravity || e.acceleration;
      if (!acc) return;

      const now = performance.now();
      const dt = lastTime ? now - lastTime : 16;
      lastTime = now;

      const dx = Math.abs(acc.x - last.x);
      const dy = Math.abs(acc.y - last.y);
      const dz = Math.abs(acc.z - last.z);
      last = { x: acc.x || 0, y: acc.y || 0, z: acc.z || 0 };

      const delta = dx + dy + dz;             // magnitud del "meneo"
      const isShaking = delta > cfg.shake.threshold;
      const intensity = Math.min(1, delta / (cfg.shake.threshold * 3));
      accumulate(isShaking, intensity, dt);
    }

    /* --- Entrada 2: arrastre rápido del mouse (solo computadora) ---
       Mover el mouse veloz de un lado a otro simula la sacudida. --- */
    let pLast = null, pTime = 0, dragging = false;
    function handlePointer(e) {
      if (!active || busy || !dragging) return;
      const now = performance.now();
      if (pLast == null) { pLast = { x: e.clientX, y: e.clientY }; pTime = now; return; }
      const dt = now - pTime || 16;
      pTime = now;
      const dist = Math.hypot(e.clientX - pLast.x, e.clientY - pLast.y);
      pLast = { x: e.clientX, y: e.clientY };
      const speed = dist / dt;                // px por ms
      const isShaking = speed > cfg.shake.pointerSpeed;
      const intensity = Math.min(1, speed / (cfg.shake.pointerSpeed * 3));
      accumulate(isShaking, intensity, dt);
    }

    return {
      start() { active = true; lastTime = 0; },
      stop() { active = false; },
      lock() { busy = true; held = 0; quietFrames = 0; if (onProgress) onProgress(0); },
      unlock() { busy = false; held = 0; quietFrames = 0; lastTime = 0; pLast = null; },
      attach(cbs) {
        onProgress = cbs.onProgress;
        onComplete = cbs.onComplete;
        onShakeTick = cbs.onShakeTick;
        window.addEventListener('devicemotion', handleMotion, { passive: true });
      },
      // Habilita el arrastre del mouse como "sacudida" (para computadora)
      attachPointer() {
        window.addEventListener('pointerdown', () => { dragging = true; pLast = null; }, { passive: true });
        window.addEventListener('pointerup',   () => { dragging = false; pLast = null; }, { passive: true });
        window.addEventListener('pointercancel', () => { dragging = false; pLast = null; }, { passive: true });
        window.addEventListener('pointermove', handlePointer, { passive: true });
      },
      reset() { held = 0; },
    };
  })();

  /* ============================================================
     2) GESTOR DE PANTALLAS + TRANSICIONES CINEMATOGRÁFICAS
     ============================================================ */
  const Screens = (function () {
    let current = 1;
    let animating = false;

    /* --- Auto-avance: cada pantalla, al terminar su animación, espera
       `dwellMs` y pasa sola a la siguiente. --- */
    let auto = false;
    let dwellMs = 4000;          // pausa tras terminar la animación (4 s)
    let advTimer = null;
    const TW_SPEED = 30;         // velocidad de la máquina de escribir (ms/letra)
    // En celular evitamos animar 'filter: blur' (re-desenfocar cada frame traba).
    const mobile = !!(XV.support && XV.support.touch);

    const $ = sel => document.querySelector(sel);
    const $$ = sel => Array.from(document.querySelectorAll(sel));
    const screenEl = n => document.querySelector(`.screen[data-screen="${n}"]`);

    /* --- Animaciones de entrada por elemento (varía según data-anim) ---
       El orden de aparición se controla con data-delay (segundos); si no
       existe, se usa un escalonado por posición. Así, en la Pantalla 1,
       "MIS 15 AÑOS" y el nombre aparecen PRIMERO. --- */
    function animateIn(screen) {
      const hasG = (typeof gsap !== 'undefined');
      const items = Array.from(screen.querySelectorAll('.reveal'));
      items.forEach((el, i) => {
        if (!hasG) {
          // Sin GSAP: mostrar directamente (mejora progresiva)
          el.style.opacity = 1; el.style.transform = 'none'; el.style.filter = 'none';
          return;
        }
        const type = el.dataset.anim || 'up';
        gsap.killTweensOf(el);
        let from;
        if (type === 'pop')        from = { opacity: 0, scale: 0.7 };
        else if (type === 'crown') from = { opacity: 0, y: -40, scale: 0.6, rotation: -8 };
        else /* up */              from = { opacity: 0, y: 34 };

        const to = {
          opacity: 1, x: 0, y: 0, scale: 1, rotation: 0,
          duration: 1.2, delay: el.dataset.delay != null ? parseFloat(el.dataset.delay) : (0.25 + i * 0.18),
          ease: 'power3.out',
        };
        // El desenfoque solo en escritorio (en celular pesa demasiado).
        if (!mobile) {
          from.filter = (type === 'up') ? 'blur(6px)' : 'blur(12px)';
          to.filter = 'blur(0px)';
        }
        gsap.fromTo(el, from, to);
      });

      // Efectos especiales por pantalla
      const n = +screen.dataset.screen;
      if (n === 1) revealNameByLetter(screen);
      if (n === 2) typewriter(screen);

      // Programa el cambio automático a la siguiente pantalla.
      scheduleAutoAdvance(screen);
    }

    /* Calcula cuánto dura la animación de entrada de una pantalla (ms),
       para esperar a que TERMINE antes de la pausa de 4 s. */
    function entranceMs(screen) {
      const n = +screen.dataset.screen;
      let maxEnd = 0.4;
      screen.querySelectorAll('.reveal').forEach((el, i) => {
        const delay = el.dataset.delay != null ? parseFloat(el.dataset.delay) : (0.25 + i * 0.18);
        if (delay + 1.2 > maxEnd) maxEnd = delay + 1.2;   // +1.2 s de duración
      });
      let ms = maxEnd * 1000;
      if (n === 1) ms = Math.max(ms, 650 + 22 * 80 + 400);          // nombre letra por letra
      if (n === 2) {                                                 // máquina de escribir
        const p = screen.querySelector('[data-typewriter]');
        const len = p ? (p.dataset.typewriter || '').length : 0;
        ms = Math.max(ms, len * TW_SPEED + 600);
      }
      return ms;
    }

    /* Programa el auto-avance: entrada + pausa, luego a la siguiente. */
    function scheduleAutoAdvance(screen) {
      clearTimeout(advTimer);
      if (!auto) return;
      const wait = entranceMs(screen) + dwellMs;
      advTimer = setTimeout(next, wait);
    }

    /* --- PANTALLA 1: nombre letra por letra con luz dorada recorriéndolo --- */
    function revealNameByLetter(screen) {
      const title = screen.querySelector('.name-title');
      const line = title.querySelector('.name-line');
      const text = title.dataset.letters || '';
      line.innerHTML = '';
      const chars = [];
      // Agrupa las letras por palabra: cada palabra se mantiene entera al
      // saltar de línea (evita que la "o" de Villalvazo quede separada).
      const words = text.split(' ');
      words.forEach((word, wi) => {
        const wspan = document.createElement('span');
        wspan.className = 'name-word';
        for (const ch of word) {
          const span = document.createElement('span');
          span.className = 'char';
          span.textContent = ch;
          wspan.appendChild(span);
          chars.push(span);
        }
        line.appendChild(wspan);
        if (wi < words.length - 1) line.appendChild(document.createTextNode(' '));
      });
      // Si GSAP está disponible, la luz "enciende" cada letra en secuencia.
      // Si no, las letras ya están visibles (mejora progresiva).
      const animate = (typeof gsap !== 'undefined')
        && document.documentElement.classList.contains('js-anim');
      if (animate) {
        chars.forEach((c, i) => {
          setTimeout(() => c.classList.add('lit'), 650 + i * 80);
        });
      }
      // Pequeños destellos alrededor del nombre y del mega-título
      setTimeout(() => sprinkle(title), 650);
      const mega = screen.querySelector('.mega-title');
      if (mega) setTimeout(() => sprinkle(mega), 250);
    }

    /* --- PANTALLA 2: máquina de escribir --- */
    let twTimer = null;
    function typewriter(screen) {
      const p = screen.querySelector('[data-typewriter]');
      if (!p) return;
      const full = p.dataset.typewriter;
      p.innerHTML = '<span class="tw-body"></span><span class="tw-caret">|</span>';
      const body = p.querySelector('.tw-body');
      let i = 0;
      clearInterval(twTimer);
      twTimer = setInterval(() => {
        if (i >= full.length) {
          clearInterval(twTimer);
          const caret = p.querySelector('.tw-caret');
          if (caret) gsap.to(caret, { opacity: 0, duration: 1, delay: 1 });
          return;
        }
        body.textContent += full[i];
        // Cada pocas letras, un pequeño destello (letras iluminándose)
        if (i % 12 === 0) XV.Particles.emitMagic(0.15);
        i++;
      }, TW_SPEED);
    }

    /* --- Pequeños destellos alrededor de un elemento (sparkles) --- */
    function sprinkle(el) {
      const r = el.getBoundingClientRect();
      for (let k = 0; k < 10; k++) {
        setTimeout(() => {
          XV.Particles.burst(
            r.left + Math.random() * r.width,
            r.top + Math.random() * r.height,
            4
          );
        }, k * 120);
      }
    }

    /* --- Transición mágica hacia otra pantalla ---
       El contenido central desaparece con humo dorado + escala + blur,
       estalla en partículas, y entra la siguiente pantalla. */
    function goTo(n) {
      if (animating || n === current) return;
      clearTimeout(advTimer);       // evita solapes con el auto-avance

      const outEl = screenEl(current);
      const inEl = screenEl(n);

      // Respaldo sin GSAP: intercambio simple e inmediato
      if (typeof gsap === 'undefined') {
        outEl.classList.remove('is-active');
        inEl.classList.add('is-active');
        current = n;
        animateIn(inEl);
        onArrive(n);
        return;
      }

      animating = true;
      const inner = outEl.querySelector('.screen__inner');
      const cx = window.innerWidth / 2, cy = window.innerHeight / 2;

      // Estela de humo dorado que envuelve el contenido saliente
      XV.Particles.burst(cx, cy, 200);
      XV.Sound.play('snd-sparkle', { volume: 0.5 });

      const tl = gsap.timeline({
        onComplete: () => {
          outEl.classList.remove('is-active');
          animating = false;
          onArrive(n);
        },
      });

      // SALIDA: el contenido asciende, se agranda, se difumina y se disuelve
      const outVars = {
        opacity: 0, scale: 1.28, y: -34,
        duration: 0.85, ease: 'power2.inOut',
        onUpdate: () => XV.Particles.emitMagic(0.4),   // polvo dorado continuo
      };
      if (!mobile) outVars.filter = 'blur(14px)';
      tl.to(inner, outVars, 0);

      // Punto medio: intercambio de pantallas con un nuevo destello
      tl.add(() => {
        const nextInner = inEl.querySelector('.screen__inner');
        gsap.set(nextInner, { opacity: 0 });
        gsap.set(inEl, { opacity: 1, visibility: 'visible' });
        inEl.classList.add('is-active');
        outEl.classList.remove('is-active');
        current = n;

        XV.Particles.burst(cx, cy, 170);

        // Restablecer la pantalla saliente para futuras visitas
        gsap.set(outEl, { opacity: 0, visibility: 'hidden' });
        gsap.set(inner, { opacity: 1, scale: 1, y: 0, filter: mobile ? 'none' : 'blur(0px)' });

        // ENTRADA: emerge desde el destello, nítida y elegante
        const inFrom = { opacity: 0, scale: 0.92, y: 24 };
        const inTo = { opacity: 1, scale: 1, y: 0, duration: 1.1, ease: 'expo.out' };
        if (!mobile) { inFrom.filter = 'blur(12px)'; inTo.filter = 'blur(0px)'; }
        gsap.fromTo(nextInner, inFrom, inTo);
        animateIn(inEl);
      }, '+=0.04');
    }

    /* Al llegar a una pantalla: sonidos temáticos opcionales */
    function onArrive(n) {
      if (n === 5) XV.Sound.play('snd-bells', { volume: 0.5 });   // campanas (iglesia)
      if (n === 6) XV.Sound.play('snd-sparkle', { volume: 0.4 }); // fuegos artificiales
    }

    /* Avanza a la siguiente pantalla; si es la última, vuelve a la 1 */
    function next() {
      const n = current >= cfg.totalScreens ? 1 : current + 1;
      goTo(n);
    }

    function init() {
      // Animar la primera pantalla al iniciar
      animateIn(screenEl(1));
    }

    /* Activa el cambio automático de pantallas (pausa en ms tras la animación). */
    function startAuto(ms) {
      auto = true;
      if (typeof ms === 'number') dwellMs = ms;
      scheduleAutoAdvance(screenEl(current));
    }

    /* Pausa temporal del auto-avance (p. ej. mientras se llena el formulario). */
    function holdAuto() { clearTimeout(advTimer); }
    /* Reanuda el auto-avance en la pantalla actual. */
    function resumeAuto() { scheduleAutoAdvance(screenEl(current)); }

    return {
      init, next, goTo, animateIn, startAuto, holdAuto, resumeAuto,
      get current() { return current; },
      get animating() { return animating; },
    };
  })();

  XV.Shake = Shake;
  XV.Screens = Screens;
})();
