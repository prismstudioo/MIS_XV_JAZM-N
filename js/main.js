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
  let motionGranted = false;

  function requestMotionPermission() {
    if (XV.support.motionPermission) {
      return DeviceMotionEvent.requestPermission()
        .then(state => state === 'granted')
        .catch(() => false);
    }
    return Promise.resolve(XV.support.motion && XV.support.secure);
  }

  /* Prepara TODAS las formas de avanzar:
     - Celular: agitar (acelerómetro). En iOS se pide permiso al primer toque.
     - Respaldo universal: mover el dedo / mouse rápido de lado a lado.
     - PC: además, mantener la barra espaciadora. */
  function setupNavigation() {
    // 1) Sacudida real del teléfono (necesita contexto seguro https)
    if (XV.support.motion && XV.support.secure) {
      if (XV.support.motionPermission) {
        enableIOSPermission();          // iOS 13+ exige permiso tras un gesto
      } else {
        motionGranted = true;
        wireShake();                    // Android: directo
      }
    }

    // 2) SOLO en computadora: arrastrar el mouse rápido simula la sacudida.
    //    En el celular NO se usa el dedo: la pantalla cambia únicamente al AGITAR.
    if (!XV.support.touch) {
      XV.Shake.attachPointer();
      setupFallback(false);             // teclado como apoyo extra en PC
    }
    wireShake();                        // garantiza callbacks + escucha (guardado)

    updateHintText();
  }

  /* iOS: pide permiso del sensor en el primer toque (o al tocar la pista). */
  function enableIOSPermission() {
    const ask = () => {
      XV.Sound.unlock();
      requestMotionPermission().then(granted => {
        motionGranted = !!granted;
        if (granted) wireShake();
        updateHintText();
      });
      window.removeEventListener('pointerdown', ask);
      hint.removeEventListener('click', ask);
    };
    window.addEventListener('pointerdown', ask, { once: true });
    // La pista de sacudir también activa el sensor si la tocan.
    hint.style.pointerEvents = 'auto';
    hint.style.cursor = 'pointer';
    hint.addEventListener('click', ask);
  }

  /* Texto de la indicación según el dispositivo. */
  function updateHintText() {
    const t = hint.querySelector('.shake-hint__text');
    if (!t) return;
    // Computadora: arrastre del mouse. Celular: SIEMPRE sacudir.
    t.textContent = XV.support.touch
      ? 'Agita el teléfono para continuar'
      : 'Arrastra el mouse rápido de lado a lado para continuar';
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

    // 2b) Cuenta regresiva hacia la fecha del evento.
    try { startCountdown(); } catch (e) {}

    // 3) Prepara la navegación: agitar (celular) + arrastre (dedo/mouse) + teclado.
    try { setupNavigation(); } catch (e) {}

    // 6) Red de seguridad: si por lo que sea la Pantalla 1 quedó oculta,
    //    la revelamos sí o sí a los 2 segundos.
    setTimeout(() => {
      const s1 = document.querySelector('.screen[data-screen="1"]');
      if (!s1) return;
      const mega = s1.querySelector('.mega-title');
      if (mega && parseFloat(getComputedStyle(mega).opacity) < 0.05) forceRevealScreen1();
    }, 2000);
  }

  /* ------------------------------------------------------------
     CUENTA REGRESIVA hacia la fecha del evento (Pantalla 3).
     Un solo temporizador de 1 s que actualiza 4 números.
     ------------------------------------------------------------ */
  function startCountdown() {
    const box = document.getElementById('countdown');
    if (!box) return;
    const target = new Date(cfg.eventDate).getTime();
    const dEl = box.querySelector('[data-cd="days"]');
    const hEl = box.querySelector('[data-cd="hours"]');
    const mEl = box.querySelector('[data-cd="mins"]');
    const sEl = box.querySelector('[data-cd="secs"]');
    const pad = n => (n < 10 ? '0' + n : '' + n);

    function tick() {
      let diff = target - Date.now();
      if (diff < 0) diff = 0;
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      if (dEl) dEl.textContent = pad(d);
      if (hEl) hEl.textContent = pad(h);
      if (mEl) mEl.textContent = pad(m);
      if (sEl) sEl.textContent = pad(s);
    }
    tick();
    setInterval(tick, 1000);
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
     PRECARGA · espera a que carguen las imágenes y las fuentes
     antes de revelar la experiencia (que "cargue bien toda la página").
     ------------------------------------------------------------ */
  function preload() {
    const loaderBar = document.querySelector('.loader__bar i');
    const assets = ['imagenes/fondo.png', 'imagenes/flores.png'];
    let done = 0;
    const total = assets.length + 1; // +1 por las fuentes
    const bump = () => {
      done++;
      if (loaderBar) loaderBar.style.width = Math.min(100, (done / total) * 100) + '%';
    };

    const imgPromises = assets.map(src => new Promise(res => {
      const im = new Image();
      im.onload = im.onerror = () => { bump(); res(); };
      im.src = src;
    }));

    const fontsP = (document.fonts && document.fonts.ready)
      ? document.fonts.ready.then(() => bump()).catch(() => bump())
      : Promise.resolve(bump());

    // No esperar más de 5 s aunque algo tarde (evita quedarse en la carga).
    const safety = new Promise(res => setTimeout(res, 5000));

    return Promise.race([Promise.all([...imgPromises, fontsP]), safety]);
  }

  function hideLoader() {
    const loader = document.getElementById('loader');
    if (!loader) return;
    const bar = loader.querySelector('.loader__bar i');
    if (bar) bar.style.width = '100%';
    loader.classList.add('is-hidden');
    setTimeout(() => { if (loader.parentNode) loader.parentNode.removeChild(loader); }, 1000);
  }

  /* ------------------------------------------------------------
     Arranque: precargar → ocultar loader → iniciar la experiencia
     ------------------------------------------------------------ */
  function boot() {
    preload().then(() => {
      hideLoader();
      beginExperience();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
