# Gota Vector 0.7 · Liquid Lab

Consulta README.md para descargar el APK, jugar, controles y compilación.

## Arquitectura

- `src/main/assets/index.html` y `style.css`: interfaz responsive offline.
- `game.js`: controles analógicos libres, física, tensión superficial, derrames, reabsorción, progresión, sonido y checkpoints.
- `iso.js`: nombre histórico del archivo; el renderer actual es completamente cenital. Conserva nombres internos para compatibilidad, sin proyección isométrica.
- `campaign.js`: mapas y altura continua para gravedad en rampas.
- `tilt.js`: calibración y filtrado de inclinación.
- `MainActivity.java`: WebView Android, sensores, pantalla completa y pausa nativa.
- `.github/workflows/android.yml`: compilación, firma de prueba, verificación y publicación del APK.

No se necesitan servicios externos, pagos, anuncios ni red para jugar. Se conserva la clave de guardado y la campaña original de nueve sectores.
