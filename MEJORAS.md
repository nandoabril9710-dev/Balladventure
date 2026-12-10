# Gota Vector 0.6 — versión mejorada

Abre `src/main/assets/index.html` en Chrome o Edge para jugar sin instalar dependencias. Todo funciona localmente y sin red.

## Cambios
- Pistas con paneles, circuitos y bordes expuestos más legibles; fondo con retícula y viñeta, relés flotantes y meta holográfica.
- Gota con reflejos, halo de contacto y sombra; interfaz y menús renovados con mejor jerarquía visual.
- Botón táctil de freno compatible con un segundo dedo mientras guías la gota.
- WASD o flechas para moverse; Espacio o Mayús para frenar; E para interactuar; Escape para pausar; R para reiniciar.
- Pausa automática al perder foco o enviar el juego al fondo. Limpieza de entradas para evitar movimiento involuntario.
- Se conservan los nueve circuitos, guardado, estrellas, balizas e inclinación opcional.

## Comprobaciones realizadas
- Recorrido automatizado de los nueve sectores: masa, relés, cápsulas, balizas y finalización.
- Cámara y presupuesto de canvas en cuatro estados de control.
- Eventos táctiles reales mediante Chrome en 320×580, 360×640, 393×852, 430×932 y 800×430: toque, arrastre, freno, cancelación, interacciones y pausa.
- Pruebas sintéticas de calibración, ruido, señales y seguridad del sensor.

La comprobación se realizó en navegador de escritorio con emulación táctil. Falta validar sensores y rendimiento en un teléfono físico. No se generó APK: este entorno no dispone del JDK y SDK Android requeridos. Consulta LEEME.md para compilación Android.
