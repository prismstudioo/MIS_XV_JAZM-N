# Invitación XV Años · Jazmín Villalvazo Lara

Experiencia digital de lujo con navegación por **sacudida del teléfono**.

## Cómo abrirla

- **En el celular (recomendado):** súbela a un hosting (Netlify, Vercel, GitHub Pages)
  o ábrela con un servidor local. La navegación por sacudida necesita `https://`
  en iPhone para pedir permiso de sensores.
- **Para previsualizar en la computadora:** abre `index.html`. Como no hay
  acelerómetro, puedes avanzar manteniendo presionada la **barra espaciadora**
  (o Enter / flecha derecha) unos 2 segundos. Es solo un apoyo de previsualización.

## Navegación

No hay botones ni scroll. El usuario **agita el teléfono ~2 segundos** para pasar
de pantalla. Mientras sacude, brota polvo mágico dorado; al cumplirse el tiempo, el
contenido central desaparece y aparece la siguiente pantalla. El fondo, las flores,
las mariposas y las partículas permanecen siempre vivos.

## Estructura del código

```
index.html            Estructura + sprite SVG (corona, flores, mariposas, iglesia, salón, regalo)
css/style.css         Toda la estética (paleta esmeralda/oro inspirada en el fondo)
js/config.js          Ajustes: sensibilidad de sacudida, densidad de partículas, etc.
js/effects.js         Partículas en canvas + mariposas + sistema de sonido
js/scene.js           Intro de flores en las esquinas + parallax del fondo
js/navigation.js      Detección de sacudida + transiciones entre pantallas
js/main.js            Orquestación y arranque
js/lib/               GSAP local (funciona sin internet)
imagenes/fondo.png    FONDO PRINCIPAL — fijo, nunca se modifica
imagenes/flores.png   Flores de las esquinas (versión limpia, sin marca de agua)
audio/                Coloca aquí los mp3 (ver audio/LEEME.txt)
```

## Personalización rápida

- **Textos:** edítalos directamente en `index.html` (cada pantalla está comentada).
- **Sensibilidad de la sacudida:** `js/config.js` → `shake.threshold` y `shake.holdMs`.
- **Cantidad de mariposas / partículas:** `js/config.js`.
- **Sonidos:** ver `audio/LEEME.txt`.

## Requisitos de conexión

Las **fuentes** (Cinzel, Great Vibes, etc.) se cargan desde Google Fonts, así que
la primera carga necesita internet. GSAP ya está incluido localmente.
