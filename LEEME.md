# Arquitectura 0.9 / Numa Naturaleza

- `physics3d.js`: salto variable, buffer/coyote, cuerpo de agua, colisiones por volúmenes y alturas superpuestas, plataformas móviles, gotas y checkpoints. Índice espacial para el mapa largo.
- `controls3d.js`: joystick libre, un único pulgar para salto/freno deslizante, teclado, mando y sensores.
- `renderer3d.js`: naturaleza procedural WebGL, personaje expresivo, masa visual, sombras y cámara frontal.
- `levels3d.js`: un mapa continuo, regiones internas, 46 saltos, checkpoints y rutas principal/opcionales de prueba.
- `app3d.js`: estados, audio acuático, guardado de pozas, preferencias y telemetría local exportable con observaciones humanas.
- `tilt.js`: calibración y filtrado.
- `vendor/three.min.js`: motor 3D fijado y licencia local.
- `MainActivity.java`: WebView offline, pausa, sensores y orientación vertical/horizontal.

El guardado `numa-nature-v1` contiene una sesión recuperable desde checkpoint y el registro local. El historial anterior permanece en su clave y se conserva como referencia; no se mezclan medallas ni posiciones entre mapas incompatibles.

Consulta README.md para jugar y compilar, y docs/NATURALEZA.md para auditoría, mapa y evidencia de pruebas.
