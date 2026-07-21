/* ============================================================
   MAIN · Arranque y orquestación de toda la experiencia
   Sin portada: la Pantalla 1 aparece directamente con sus efectos.
   ============================================================ */
(function () {
  'use strict';

  const cfg = XV.config;

  let started = false;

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

    // 3) Las pantallas cambian SOLAS: al terminar su animación esperan unos
    //    segundos y pasan a la siguiente (sin sacudir ni tocar).
    try { XV.Sound.unlock(); } catch (e) {}
    try { XV.Screens.startAuto(cfg.autoAdvanceMs); } catch (e) {}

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
