/* ============================================================
   SCENE · Flores de las esquinas (intro cinematográfica)
            + parallax vivo del fondo (sin alterar la imagen).
   ============================================================ */
(function () {
  'use strict';
  const cfg = XV.config;

  /* ============================================================
     FLORES · cada esquina es un ramillete de rosas + hojas + ramitas.
     Entran flotando desde fuera de la pantalla y se acomodan.
     ============================================================ */
  const Flowers = (function () {
    // Ruta de la imagen real de flores (marfil + hojas doradas)
    const FLOWER_SRC = 'imagenes/flores.png';

    // Cada esquina: desde dónde entra volando la imagen en la intro.
    const CORNERS = [
      { cls: 'corner-tl', from: { x: -260, y: -220 } },
      { cls: 'corner-tr', from: { x:  260, y: -220 } },
      { cls: 'corner-bl', from: { x: -260, y:  220 } },
      { cls: 'corner-br', from: { x:  260, y:  220 } },
    ];

    const clusters = [];

    // Construye una esquina con la imagen real de flores.
    // El espejo/rotación se aplica a la <img> interior para no chocar
    // con las animaciones de GSAP en el contenedor exterior.
    function buildCluster(corner) {
      const wrap = document.createElement('div');
      wrap.className = 'flower-cluster will-anim ' + corner.cls;

      const img = document.createElement('img');
      img.className = 'flower-img';
      img.src = FLOWER_SRC;
      img.alt = '';
      img.decoding = 'async';

      wrap.appendChild(img);
      document.getElementById('flowers-layer').appendChild(wrap);
      return wrap;
    }

    /* Intro: las flores entran flotando desde fuera y se colocan.
       Devuelve una promesa que se resuelve al terminar. */
    function intro() {
      return new Promise(resolve => {
        const tl = gsap.timeline({ onComplete: resolve });
        clusters.forEach((wrap, i) => {
          const corner = CORNERS[i];
          gsap.set(wrap, {
            x: corner.from.x, y: corner.from.y,
            opacity: 0, scale: 0.6, rotation: corner.from.x < 0 ? -25 : 25,
          });
          tl.to(wrap, {
            x: 0, y: 0, opacity: 1, scale: 1, rotation: 0,
            duration: 2.4,
            ease: 'power3.out',
          }, i * 0.35);
        });

        // Al asentarse, empieza la "respiración" continua (unos pocos píxeles)
        tl.add(() => startBreathing(), '-=0.6');
      });
    }

    // Respiración sutil e infinita de cada ramillete
    function startBreathing() {
      clusters.forEach((wrap, i) => {
        gsap.to(wrap, {
          y: '+=6', rotation: (i % 2 ? 1.4 : -1.4),
          duration: rand(3.5, 5), ease: 'sine.inOut',
          yoyo: true, repeat: -1, delay: i * 0.4,
        });
      });
    }

    function rand(a, b) { return a + Math.random() * (b - a); }

    function init() {
      CORNERS.forEach(c => clusters.push(buildCluster(c)));
    }

    return { init, intro };
  })();

  /* ============================================================
     PARALLAX · el fondo NO cambia, pero cobra vida.
     Reacciona al giro del dispositivo y al movimiento del puntero.
     Movimiento muy lento y sutil (unos pocos píxeles).
     ============================================================ */
  const Parallax = (function () {
    const amount = cfg.parallax.amount;
    let tx = 0, ty = 0, cx = 0, cy = 0;
    const atmosphere = () => document.getElementById('atmosphere');

    function loop() {
      // Suavizado (lerp) para un movimiento perezoso y elegante
      cx += (tx - cx) * 0.04;
      cy += (ty - cy) * 0.04;
      document.body.style.setProperty('--bg-x', cx.toFixed(2) + 'px');
      document.body.style.setProperty('--bg-y', cy.toFixed(2) + 'px');
      const atm = atmosphere();
      if (atm) atm.style.transform = `translate3d(${(-cx * 1.8).toFixed(2)}px, ${(-cy * 1.8).toFixed(2)}px, 0)`;
      requestAnimationFrame(loop);
    }

    function onPointer(e) {
      const nx = (e.clientX / window.innerWidth  - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      tx = nx * amount;
      ty = ny * amount;
    }

    function onOrient(e) {
      if (e.gamma == null || e.beta == null) return;
      tx = Math.max(-1, Math.min(1, e.gamma / 30)) * amount;
      ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30)) * amount;
    }

    function init() {
      window.addEventListener('pointermove', onPointer, { passive: true });
      window.addEventListener('deviceorientation', onOrient, { passive: true });
      requestAnimationFrame(loop);
    }

    return { init };
  })();

  XV.Flowers  = Flowers;
  XV.Parallax = Parallax;
})();
