/* ============================================================
   MAIN · Arranque y orquestación de toda la experiencia
   Sin portada: la Pantalla 1 aparece directamente con sus efectos.
   ============================================================ */
(function () {
  'use strict';

  const cfg = XV.config;
  const hint = document.getElementById('shake-hint');
  const hintBar = hint.querySelector('.shake-hint__progress i');

  let started = false;
  let shakeWired = false;

  /* Registrar el plugin de rutas de GSAP (mariposas) */
  if (window.gsap && window.MotionPathPlugin) {
    gsap.registerPlugin(MotionPathPlugin);
  }

  /* ------------------------------------------------------------
     Subsistemas visuales: arrancan de inmediato.
     ------------------------------------------------------------ */
  XV.Particles.init();
  XV.Particles.start();
  XV.Flowers.init();
  XV.Butterflies.init();
  XV.Parallax.init();

  /* ------------------------------------------------------------
     Permiso de movimiento (iOS 13+ lo exige tras un gesto del usuario).
     Como no hay portada, lo pedimos en la PRIMERA interacción táctil.
     ------------------------------------------------------------ */
  function requestMotionPermission() {
    if (XV.support.motionPermission) {
      return DeviceMotionEvent.requestPermission()
        .then(state => state === 'granted')
        .catch(() => false);
    }
    return Promise.resolve(XV.support.motion);
  }

  function armMotionOnFirstGesture() {
    // Android / navegadores sin permiso explícito: se conecta directo.
    if (XV.support.motion && !XV.support.motionPermission) {
      wireShake();
      return;
    }
    // iOS: al primer toque pedimos permiso y desbloqueamos el audio.
    const onFirst = () => {
      XV.Sound.unlock();
      requestMotionPermission().then(granted => {
        if (granted) wireShake();
      });
      window.removeEventListener('pointerdown', onFirst);
      window.removeEventListener('touchend', onFirst);
    };
    window.addEventListener('pointerdown', onFirst, { once: false });
    window.addEventListener('touchend', onFirst, { once: false });
  }

  /* ------------------------------------------------------------
     Cablear la sacudida: progreso + partículas + avance de pantalla
     ------------------------------------------------------------ */
  function wireShake() {
    if (shakeWired) return;
    shakeWired = true;
    XV.Shake.attach({
      onProgress(p) { hintBar.style.width = (p * 100) + '%'; },
      onShakeTick(intensity) { XV.Particles.emitMagic(intensity); },
      onComplete() { triggerAdvance(); },
    });
    XV.Shake.start();
    showHintSoon();
  }

  function triggerAdvance() {
    if (XV.Screens.animating) return;
    XV.Shake.lock();
    hint.classList.remove('is-visible');
    XV.Screens.next();
    setTimeout(() => {
      XV.Shake.unlock();
      hintBar.style.width = '0%';
      showHintSoon();
    }, 2400);
  }

  /* Muestra la indicación de sacudir tras unos segundos de lectura */
  let hintTimer = null;
  function showHintSoon() {
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hint.classList.add('is-visible'), 4200);
  }

  /* ------------------------------------------------------------
     Secuencia de apertura cinematográfica (automática)
     ------------------------------------------------------------ */
  function beginExperience() {
    if (started) return;
    started = true;

    // Si GSAP está disponible, activamos el modo animado (oculta el contenido
    // para animarlo). Si no, el contenido permanece visible por defecto.
    if (typeof gsap !== 'undefined') {
      document.documentElement.classList.add('js-anim');
    }

    // 1) La Pantalla 1 aparece DE INMEDIATO, con sus animaciones y texto.
    //    Envuelto en try/catch: si algo fallara, el contenido se muestra igual.
    try {
      XV.Screens.init();
    } catch (err) {
      forceRevealScreen1();
    }

    // 2) Las flores entran flotando hacia las esquinas (alrededor del contenido).
    try { XV.Flowers.intro(); } catch (e) {}

    // 3) Navegación por sacudida en el celular.
    try { armMotionOnFirstGesture(); } catch (e) {}

    // 4) En COMPUTADORA: arrastrar el mouse rápido de lado a lado simula la sacudida.
    try {
      if (window.matchMedia('(pointer: fine)').matches) {
        XV.Shake.attachPointer();
        wireShake();
        const t = hint.querySelector('.shake-hint__text');
        if (t) t.textContent = 'Arrastra el mouse rápido de lado a lado para continuar';
        showHintSoon();
      }
    } catch (e) {}

    // 5) Teclado como apoyo extra (mantener Espacio ~1.6 s).
    try { setupFallback(false); } catch (e) {}

    // 6) Red de seguridad: si por lo que sea la Pantalla 1 quedó oculta,
    //    la revelamos sí o sí a los 2 segundos.
    setTimeout(() => {
      const s1 = document.querySelector('.screen[data-screen="1"]');
      if (!s1) return;
      const mega = s1.querySelector('.mega-title');
      if (mega && parseFloat(getComputedStyle(mega).opacity) < 0.05) forceRevealScreen1();
    }, 2000);
  }

  /* Muestra la Pantalla 1 y todo su contenido sin depender de animaciones. */
  function forceRevealScreen1() {
    document.documentElement.classList.remove('js-anim');
    const s1 = document.querySelector('.screen[data-screen="1"]');
    if (!s1) return;
    s1.classList.add('is-active');
    s1.style.opacity = '1';
    s1.style.visibility = 'visible';
    s1.querySelectorAll('.reveal').forEach(el => {
      el.style.opacity = '1'; el.style.transform = 'none'; el.style.filter = 'none';
    });
    // Asegura que el nombre exista y sea visible
    const line = s1.querySelector('.name-title .name-line');
    const title = s1.querySelector('.name-title');
    if (line && !line.children.length && title) {
      line.textContent = title.dataset.letters || '';
    }
    s1.querySelectorAll('.name-title .char').forEach(c => { c.style.opacity = '1'; c.style.transform = 'none'; });
  }

  /* ------------------------------------------------------------
     FALLBACK de previsualización (equipos sin acelerómetro):
     mantener presionada la barra espaciadora / doble toque ~2 s.
     ------------------------------------------------------------ */
  let fallbackReady = false;
  function setupFallback(updateHintText) {
    if (updateHintText) {
      const t = hint.querySelector('.shake-hint__text');
      if (t) t.textContent = 'Mantén el espacio o toca sin soltar para continuar';
      showHintSoon();
    }
    if (fallbackReady) return;
    fallbackReady = true;

    let holding = false, holdStart = 0, raf = 0;
    const holdLoop = () => {
      const p = Math.min(1, (performance.now() - holdStart) / cfg.shake.holdMs);
      hintBar.style.width = (p * 100) + '%';
      XV.Particles.emitMagic(0.6);
      if (p >= 1) { holding = false; triggerAdvance(); return; }
      if (holding) raf = requestAnimationFrame(holdLoop);
    };
    const startHold = () => {
      if (holding || XV.Screens.animating) return;
      holding = true; holdStart = performance.now();
      raf = requestAnimationFrame(holdLoop);
    };
    const endHold = () => { holding = false; cancelAnimationFrame(raf); if (!XV.Screens.animating) hintBar.style.width = '0%'; };

    window.addEventListener('keydown', e => {
      if ((e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault(); startHold();
      }
    });
    window.addEventListener('keyup', e => {
      if (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'Enter') endHold();
    });

    // Toque sostenido SOLO en dispositivos sin acelerómetro
    // (para no interferir con la navegación por sacudida en móviles reales).
    if (!XV.support.motion) {
      let touchTimer = null;
      document.addEventListener('touchstart', () => { touchTimer = setTimeout(startHold, 260); }, { passive: true });
      document.addEventListener('touchend', () => { clearTimeout(touchTimer); endHold(); });
    }
  }

  /* Botones "no funcionales": solo feedback visual de destellos */
  document.querySelectorAll('[data-noop]').forEach(btn => {
    btn.addEventListener('click', () => {
      const r = btn.getBoundingClientRect();
      XV.Particles.burst(r.left + r.width / 2, r.top + r.height / 2, 60);
    });
  });

  /* ------------------------------------------------------------
     Arranque
     ------------------------------------------------------------ */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', beginExperience);
  } else {
    beginExperience();
  }
})();
