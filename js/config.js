/* ============================================================
   CONFIG · Ajustes centrales de la experiencia
   Modifica aquí sin tocar la lógica.
   ============================================================ */
window.XV = window.XV || {};

XV.config = {
  /* --- Navegación por sacudida --- */
  shake: {
    threshold: 9,       // sensibilidad: aceleración mínima para contar como "sacudida"
    holdMs: 1100,       // tiempo que debe sostenerse la sacudida (~1.1 s)
    pointerSpeed: 0.9,  // arrastre rápido del dedo/mouse (px/ms) para contar como sacudida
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
  totalScreens: 8,

  /* --- Cambio automático de pantalla: pausa (ms) tras terminar la animación --- */
  autoAdvanceMs: 7000,

  /* --- Fecha del evento para la cuenta regresiva (hora local) --- */
  eventDate: '2026-10-03T18:00:00',

  /* --- Confirmaciones (RSVP) → Google Sheet ---
     Pega aquí la URL de tu "aplicación web" de Google Apps Script.
     (Ver el archivo GOOGLE-SHEET-INSTRUCCIONES.txt). Si queda vacío,
     el botón agradece pero NO guarda nada todavía. --- */
  sheetEndpoint: 'https://script.google.com/macros/s/AKfycbzrd6p9Cujo0SfnbEHI1YX1QC8rXk1J5i3PTL7WQrc5Q_vAVz_BzhA8iZtEILGAyaU6/exec',
};

/* Detección de capacidades */
XV.support = {
  motion: typeof DeviceMotionEvent !== 'undefined',
  motionPermission: typeof DeviceMotionEvent !== 'undefined'
      && typeof DeviceMotionEvent.requestPermission === 'function',
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  // Los sensores de movimiento SÓLO funcionan en contexto seguro (https).
  secure: window.isSecureContext !== false,
  touch: (('ontouchstart' in window) || navigator.maxTouchPoints > 0),
};
