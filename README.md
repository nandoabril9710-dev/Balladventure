# Gota Vector 0.8 — Kinetic Worlds 3D

Juego offline de habilidad y puzles físicos para Android. Mercurio deformable, cámara frontal elevada y escenarios tridimensionales originales. Incluye cuatro experimentos de iniciación y doce niveles de campaña, repartidos en tres mundos.

[Descargar APK](https://github.com/nandoabril9710-dev/Balladventure/releases/latest)

## Jugar

Apoya un dedo en una zona libre y arrastra: ese punto se convierte en el centro de un joystick analógico flotante. Derecha siempre es derecha en pantalla; la cámara sigue al jugador sin girar sus ejes. Suelta para desacelerar y mantén **Freno** con un segundo dedo para maniobrar. Pulsa el botón de acción al acercarte a cápsulas, balizas, relés, descubrimientos y salida.

Teclado: WASD/flechas, Espacio o Mayús para frenar, E para interactuar, Escape para pausa, R para reiniciar. En Opciones: calidad alta/rendimiento/adaptable, sensibilidad, movimiento de cámara reducido, sonido e inclinación calibrable. Android permite vertical y horizontal; Atrás y cambio a segundo plano pausan el experimento.

## Campaña

| Mundo | Experimentos | Ideas principales |
|---|---|---|
| Iniciación | Primer contacto; Cambiar de tacto; El precio del puente; Ritmo y memoria | Control, pendiente, mesa móvil, hielo/gel, relé y baliza |
| Jardines cinéticos | Pétalos en equilibrio; La mesa que escucha; Danza de los brazos; El jardín suspendido | Equilibrio, curvas, barras giratorias y puentes de masa |
| Fábrica de mareas | La corriente cambia; Freno de cristal; Las puertas respiran; Turno de mareas | Corrientes reversibles, inercia, ciclos y desvíos |
| Observatorio prisma | Mesas flotantes; Contrapesos de luz; Órbitas cruzadas; La máquina imposible | Mesas ascendentes, balancines y combinación final |

Los niveles se desbloquean al completar el anterior. Las estrellas premian completar, conservar masa y tiempo. Los descubrimientos son objetivos opcionales de exploración. Las balizas guardan masa, cápsulas, descubrimientos y mecanismos; recuperarse añade ocho segundos.

## Capturas y demostración

![Jardines cinéticos](docs/media/gardens.png)

![Observatorio prisma](docs/media/prism.png)

[Demostración breve del juego real (WebM)](docs/media/gameplay.webm). Grabada con entradas programadas sobre la simulación y renderizador WebGL en un navegador con GPU por software; su fluidez no representa el rendimiento de un teléfono.

## Tecnología

Three.js 0.160.1 incluido localmente (licencia MIT en `src/main/assets/vendor/THREE-LICENSE.txt`). WebGL con cámara en perspectiva, geometría volumétrica, materiales PBR, iluminación, sombras y entorno de reflexión procedural. No se descargan recursos durante el juego. Se eligió esta versión fijada para conservar la distribución clásica offline y compatibilidad WebGL con WebView; no depende de un CDN.

La simulación es propia e independiente del render: altura y gravedad 3D, colisiones con mecanismos, plataformas dinámicas, masa y gotas balísticas. Un contorno de 32 nodos con resortes amortiguados controla la deformación superficial; las gotas pueden desprenderse y reunirse por contacto. Es una aproximación jugable de cuerpo líquido, no un solver volumétrico de Navier–Stokes/SPH. Las plataformas usan superficies de altura; no hay túneles con múltiples pisos superpuestos en esta campaña.

La calidad adaptable selecciona límites por capacidad del dispositivo y reduce sombras/resolución tras cuadros lentos sostenidos. La resolución del canvas se limita a 1450 px en el lado mayor. Las estadísticas de `renderer.stats` indican llamadas, triángulos y coste CPU de envío; no son una medición de FPS en Android.

## Guardado y actualización

Mismo identificador Android y misma firma de prueba en caché que 0.7: puede actualizar esa versión si la firma sigue disponible. La migración lee `gota-vector-v01`, conserva historial anterior y desbloquea la entrada a la nueva campaña si se completó el tutorial previo; las medallas antiguas no se asignan a niveles distintos. La progresión nueva se guarda en `gota-vector-3d-v1`. No desinstales primero si quieres conservar el guardado.

## Verificación

```
node tests/physics3d-smoke.cjs
node tests/routes3d.cjs
node tests/tilt-smoke.cjs
node tests/3d-browser.cjs /ruta/a/chrome /ruta/absoluta/index.html captura.png
```

Los dieciséis recorridos se completan mediante controles continuos, sin teletransportación ni cambios de masa. También se verifican colisiones, superficies dinámicas, conservación de masa, balizas, estabilidad, WebGL, cámara en tres formatos, controles táctiles reales y freno multitáctil, pausa y resultado/progresión. La escena inicial usa alrededor de 15.000 triángulos; las escenas probadas de campaña rondan 20.000. Las cifras son de la versión de prueba, no garantías de rendimiento móvil.

Pendiente: sensor físico, temperatura, duración de batería y rendimiento sostenido en distintos teléfonos Android. Los doce niveles son recorridos completos con desafíos combinables; el balance fino necesita sesiones humanas de juego.

## Compilar

JDK 21, Android SDK plataforma 36 y build-tools 36.0.0. Define `JAVA_HOME` y `ANDROID_SDK_ROOT` y ejecuta `bash build.sh`. Salida: `out/Gota_Vector_0.8_Android.apk`.

Cada cambio en `main` ejecuta pruebas, compila, verifica firma/alineación y publica el APK en Releases. Android 8.0 o superior con WebView actualizado y soporte WebGL. También puedes abrir `src/main/assets/index.html` en Chrome/Edge sin servidor.
