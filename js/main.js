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
    try { XV.Screens.startAuto(cfg.autoAdvanceMs); } catch (e) {}

    // 3b) Formulario con invitados dinámicos + envío + música de fondo.
    try { setupGuestFields(); } catch (e) {}
    try { setupRsvpSubmit(); } catch (e) {}
    try { setupMusic(); } catch (e) {}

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
     FORMULARIO · genera campos "Invitado N" según el número escrito,
     y pausa el auto-avance mientras se está llenando.
     ------------------------------------------------------------ */
  function setupGuestFields() {
    const countInput = document.getElementById('guest-count');
    const list = document.getElementById('guest-list');
    const form = document.querySelector('.rsvp');
    if (!countInput || !list) return;

    function render() {
      let n = parseInt(countInput.value, 10);
      if (isNaN(n) || n < 0) n = 0;
      if (n > 15) { n = 15; countInput.value = '15'; }
      // Conserva lo ya escrito al cambiar la cantidad.
      const prev = Array.from(list.querySelectorAll('input')).map(i => i.value);
      list.innerHTML = '';
      for (let i = 1; i <= n; i++) {
        const field = document.createElement('label');
        field.className = 'field guest-field';
        field.innerHTML =
          '<span class="field__label">Invitado ' + i + '</span>' +
          '<input type="text" autocomplete="off" placeholder="Nombre del invitado ' + i + '">';
        if (prev[i - 1]) field.querySelector('input').value = prev[i - 1];
        list.appendChild(field);
      }
    }
    countInput.addEventListener('input', render);
    countInput.addEventListener('change', render);

    // Mientras se escribe en el formulario, no cambiar de pantalla.
    if (form) {
      form.addEventListener('focusin', () => { try { XV.Screens.holdAuto(); } catch (e) {} });
      form.addEventListener('focusout', () => {
        setTimeout(() => {
          if (!form.contains(document.activeElement)) {
            try { XV.Screens.resumeAuto(); } catch (e) {}
          }
        }, 250);
      });
    }
  }

  /* ------------------------------------------------------------
     ENVÍO DEL RSVP · manda nombre, n.º de invitados y nombres de
     invitados a la hoja de Google (vía Apps Script). Fire-and-forget
     con mode:'no-cors' (Apps Script no habilita CORS de lectura).
     ------------------------------------------------------------ */
  function setupRsvpSubmit() {
    const form = document.querySelector('.rsvp');
    const btn = document.getElementById('rsvp-submit');
    const status = document.getElementById('rsvp-status');
    if (!form || !btn) return;

    function showStatus(msg, kind) {
      if (!status) return;
      status.textContent = msg;
      status.className = 'rsvp-status' + (kind ? ' is-' + kind : '');
    }

    btn.addEventListener('click', () => {
      const nombre = (form.querySelector('input[name="nombre"]').value || '').trim();
      const numInvitados = (form.querySelector('#guest-count').value || '0').trim() || '0';
      const invitados = Array.from(form.querySelectorAll('.guest-field input'))
        .map(i => i.value.trim()).filter(Boolean);

      if (!nombre) { showStatus('Por favor escribe tu nombre completo', 'err'); return; }

      // Feedback visual de destellos.
      const r = btn.getBoundingClientRect();
      XV.Particles.burst(r.left + r.width / 2, r.top + r.height / 2, 80);

      // Sin endpoint configurado aún: agradece pero no envía.
      if (!cfg.sheetEndpoint) {
        showStatus('¡Gracias por confirmar! 💛', 'ok');
        return;
      }

      // Envío a la hoja de Google.
      XV.Screens.holdAuto();          // no cambiar de pantalla durante el envío
      showStatus('Enviando…', '');
      btn.disabled = true;

      const data = new URLSearchParams();
      data.append('nombre', nombre);
      data.append('numInvitados', numInvitados);
      data.append('invitados', invitados.join(', '));

      fetch(cfg.sheetEndpoint, { method: 'POST', mode: 'no-cors', body: data })
        .then(() => { showStatus('¡Confirmación enviada! Gracias 💛', 'ok'); })
        .catch(() => { showStatus('No se pudo enviar. Revisa tu conexión.', 'err'); btn.disabled = false; });
    });
  }

  /* ------------------------------------------------------------
     MÚSICA DE FONDO · botón flotante + arranque en el primer gesto
     (los navegadores bloquean el autoplay con sonido).
     ------------------------------------------------------------ */
  function setupMusic() {
    const audio = document.getElementById('bg-music');
    const btn = document.getElementById('music-btn');
    if (!audio || !btn) return;
    audio.volume = 0.55;
    let playing = false;

    function play() {
      const p = audio.play();
      if (p && p.then) {
        p.then(() => { playing = true; btn.classList.add('playing'); })
         .catch(() => { playing = false; btn.classList.remove('playing'); });
      }
    }
    function pause() { audio.pause(); playing = false; btn.classList.remove('playing'); }

    btn.addEventListener('click', e => { e.stopPropagation(); playing ? pause() : play(); });

    // Intento de autoplay; si el navegador lo bloquea, arranca en el
    // primer toque en cualquier parte (salvo el propio botón).
    play();
    const onFirst = e => {
      if (btn.contains(e.target)) return;
      play();
      window.removeEventListener('pointerdown', onFirst);
    };
    window.addEventListener('pointerdown', onFirst);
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
