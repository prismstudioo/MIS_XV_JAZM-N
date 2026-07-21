/* ============================================================
   CONFIG · Ajustes centrales de la experiencia
   Modifica aquí sin tocar la lógica.
   ============================================================ */
window.XV = window.XV || {};

XV.config = {
  /* --- Navegación por sacudida --- */
  shake: {
    threshold: 12,      // sensibilidad: aceleración mínima para contar como "sacudida"
    holdMs: 1600,       // tiempo que debe sostenerse la sacudida (~1.6 s)
    pointerSpeed: 1.0,  // computadora: velocidad de arrastre (px/ms) para contar como sacudida
  },

  /* --- Densidad de efectos (ajusta rendimiento) --- */
  particles: {
    ambientCount: 60,   // polvo dorado ambiental
    maxMagic: 900,      // tope de partículas mágicas durante la sacudida
  },

  butterflies: {
    back: 3,            // mariposas detrás del contenido
    front: 3,           // mariposas delante del contenido
  },

  /* --- Parallax del fondo (muy sutil, en px) --- */
  parallax: { amount: 14 },

  /* --- Total de pantallas --- */
  totalScreens: 7,
};

/* Detección de capacidades */
XV.support = {
  motion: typeof DeviceMotionEvent !== 'undefined',
  motionPermission: typeof DeviceMotionEvent !== 'undefined'
      && typeof DeviceMotionEvent.requestPermission === 'function',
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
};
