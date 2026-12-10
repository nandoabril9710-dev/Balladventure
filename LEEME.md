# Arquitectura 0.8 / Kinetic Worlds 3D

- `physics3d.js`: simulación pura, cinemática compartida, superficies, masa, gotas y progresión física.
- `controls3d.js`: teclado, joystick flotante, freno multitáctil y sensores, sin dependencia del render.
- `renderer3d.js`: escena WebGL real, cámara en perspectiva, materiales y recursos procedurales, calidad adaptable.
- `levels3d.js`: cuatro tutoriales y doce niveles diseñados mediante plataformas continuas y rutas de prueba.
- `app3d.js`: interfaz, estados, audio, guardado y migración, reloj físico fijo a 120 Hz.
- `tilt.js`: calibración y filtrado de sensores.
- `vendor/three.min.js`: motor fijado con licencia MIT local.
- `MainActivity.java`: envoltorio Android offline con sensores, pausa y pantalla completa.

`index.html` carga únicamente estos módulos de la versión 3D. Las versiones 2D anteriores permanecen en el historial Git y en sus Releases.

Consulta README.md para controles, campaña, comprobaciones, aproximaciones físicas y compilación.
