# Gota Vector 0.5 · Ciudad suspendida

Prototipo privado para Android, sin red, pagos ni anuncios. Funciona en modo vertical. El APK de prueba actualiza **Gota Vector 0.4** conservando el progreso. Si vienes de una prueba anterior a 0.4, se instala aparte.

## Jugar

Toca cualquier zona libre para avanzar un poco hacia ese punto. Mantén pulsado o desliza para guiar la gota; al soltar, desacelera. Al acercarte a un relé, cápsula, baliza o meta, toca el objeto o el botón que aparece encima. El menú **Pausa** conserva el reinicio y la inclinación opcional; no hay joystick en pantalla.

Los seis circuitos originales forman el tutorial. Supera «El colector» y toca **Abrir campaña**.
- **Azoteas de cobre**: rampas, puentes y las primeras balizas. Frena antes de bajar.
- **Pulmón de la ciudad**: toma la vuelta segura o prueba el atajo entre ráfagas que cambian de dirección.
- **Núcleo prisma**: combina dos relés, dos recuperaciones de masa y puentes estrechos.

Las balizas azules son obligatorias. Tras una caída, puedes volver a la última con la masa, cápsulas y relés de ese momento; recuperarte añade 8 s al cronómetro. Los checkpoints son de la partida en curso. El minimapa muestra la gota en blanco y las balizas en cian o verde. Para el control por inclinación, mantén quieto el teléfono al centrarlo. El toque sigue funcionando como alternativa. En navegador de escritorio: flechas/WASD, Mayús para frenar, E para interactuar y R para reiniciar.

## Código y pruebas

- `src/main/assets/index.html`: entrada offline; `campaign.js`: circuitos y elevación; `iso.js`: proyección isométrica; `game.js`: física y progresión; `tilt.js`: calibración y filtrado.
- La posición usa coordenadas x, y, z. El relieve comparte su perfil con la aceleración por gravedad; la gota y los fragmentos se dibujan a su altura. El render proyecta geometría sobre Canvas 2D; no usa un motor WebGL ni simula un líquido completo.
- Compilación: JDK 21, plataforma Android 36 y build-tools 36.0.0. Define `JAVA_HOME` y `ANDROID_SDK_ROOT`, ejecuta `./build.sh`. El APK de prueba no es un release. Guarda la clave de prueba localmente para firmar futuras actualizaciones; el ZIP no incluye claves.
- `tests/run-browser-tests.sh /ruta/a/chrome-headless-shell`: todos los circuitos, física de rampas y derrames, atajo, viento, relés y restauración de balizas, menú, guardado, cámara, tap, arrastre, frenado y activación contextual por eventos táctiles en cinco pantallas.
- `node tests/tilt-smoke.cjs`: calibración y señales sintéticas. Estas pruebas no sustituyen probar en un teléfono real.
