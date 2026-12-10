# Cambios 0.7 / Liquid Lab

## Control

Se elimina la transformación entre direcciones de pantalla e isometría. El arrastre es relativo al inicio del contacto, independiente del jugador y la cámara. Zona muerta 7 px y rango analógico 64 px. Tocar no aplica movimiento; soltar desacelera. Freno con segundo dedo, teclado y sensor opcional.

## Gráficos

Renderer cenital reconstruido: laboratorio luminoso, pistas de porcelana, biseles y sombras, bordes coral, cápsulas y balizas físicas, rampas señalizadas, reflejos cromados y joystick flotante visible durante el contacto. Recursos procedurales originales. Canvas limitado a 1450 px por lado y DPR máximo 2; escenarios estáticos cacheados.

## Física

Contorno con tensión superficial amortiguada y acoplamiento entre muestras, conservación aproximada de área, deformación por movimiento y contacto con borde. El derrame usa el contorno. Pequeñas gotas desprendidas se pueden reabsorber antes de caer, sin recuperar masa de relés ni duplicar masa. El cálculo de derrota contempla masa recuperable.

## Android

Versión 0.7.0, versionCode 7. Pausa nativa al enviar a segundo plano o pulsar Atrás. Firma de prueba mantenida en caché para actualizar 0.6 del mismo repositorio.

## Validación

Pruebas de sensor, recorrido de nueve circuitos, cámara en varios formatos, movimientos cardinales y diagonales mediante eventos táctiles, zona muerta, toque neutro, liberación, freno, cancelación, balizas, cápsulas, relés y recuperación de masa. Capturas revisadas de navegador con emulación móvil. Falta probar sensor real, temperatura y rendimiento sostenido en Android físico.
