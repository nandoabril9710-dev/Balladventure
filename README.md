# Numa 0.9 — El corazón del manantial

Una aventura de plataformas 3D offline para Android protagonizada por una pequeña bola de agua. **Un único nivel continuo de Naturaleza**, con raíces, arroyos, copas, cueva y cascada. Sustituye la colección anterior de experimentos cortos.

[Descargar APK](https://github.com/nandoabril9710-dev/Balladventure/releases/latest) · [Mapa y decisiones de diseño](docs/NATURALEZA.md)

## Rodar, saltar y sentir el agua

Numa se deforma por aceleración, frenado, giro, salto e impacto. Su masa queda retrasada al cambiar de dirección; al aterrizar, el cuerpo se expande y oscila. Tiene mirada anticipatoria, parpadeo y expresiones de salto, esfuerzo y recepción.

- **Pulgar de movimiento:** apoya en una zona libre y arrastra en cualquier dirección.
- **Pulgar de acción:** mantén Salto para alcanzar más altura; suelta para un salto corto. Desliza hacia Freno con ese mismo pulgar al aterrizar. No hacen falta tres dedos.
- **Teclado:** WASD/flechas, Espacio salta, Mayús frena, E interactúa, R vuelve a la poza, Escape pausa.
- **Mando:** stick izquierdo, A salta, B frena. La integración está implementada; falta probar distintos mandos físicos.
- **Opciones:** sensibilidad, botones a izquierda o derecha, cámara con movimiento reducido, sonido, calidad adaptable e inclinación calibrable.

El salto incluye 0,12 s de margen al abandonar un borde y 0,13 s de memoria antes de aterrizar. El control aéreo es limitado; el freno no detiene mágicamente el vuelo. La cámara conserva sus ejes y muestra la siguiente recepción desde una perspectiva frontal elevada.

## Una sola travesía

El trazado principal ronda **850 metros**, con **46 huecos que exigen saltar**, nueve regiones y diez pozas. Hay brotes opcionales, miradores y pasos alternativos que se abren al explorar. No es un selector de mininiveles.

1. Arroyo de los primeros pasos.
2. El tejido de raíces.
3. El cauce impaciente.
4. Escalera del bosque.
5. Las copas que respiran.
6. Dos caminos de piedra.
7. La caída del agua.
8. Cornisas del retorno.
9. El corazón del manantial.

Las pozas se activan al acercarte y guardan el recorrido, brotes y pasos abiertos. Son puntos de descanso opcionales: llegar al manantial no exige volver atrás por una poza omitida. Reponen al menos 75% de agua; la meta requiere 35%. Puedes continuar desde la última poza después de cerrar el juego. Caer no añade una penalización artificial de tiempo y R permite reintentar inmediatamente. Una caída al vacío se detecta antes de esperar a tocar el fondo del valle.

**Objetivo de diseño:** 15–25 minutos en una primera partida, sin contar reintentos. **Todavía no está medido con personas.** El controlador automatizado conservador recorre la ruta principal en aproximadamente 8 minutos y 40 segundos; no es una medida de diversión ni una predicción de duración humana.

## Capturas y demostración

![Numa en la ribera](docs/media/nature-start.png)

![Las copas](docs/media/nature-canopy.png)

![La cueva](docs/media/nature-cave.png)

[Demostración animada de salto y aterrizaje (GIF)](docs/media/nature-gameplay.gif). La animación reúne fotogramas reales del motor con entradas programadas. Su cadencia de presentación no representa los FPS de un teléfono.

## Ayuda a ajustar el recorrido

Pausa → **Registro de aventura** muestra tiempo activo, saltos, caídas, reintentos y tiempos por región. Incluye coordenadas de los eventos para localizar problemas. Puedes escribir qué tramo te gustó, te aburrió o te bloqueó y copiar/exportar el JSON. Todo se guarda localmente; no se envía automáticamente.

Si el WebView no permite descargar el JSON, usa **Seleccionar registro** y copia el texto. Para una prueba humana útil, registra dispositivo, modo de control y una primera partida; distingue tiempo de avance y tiempo de repetición usando los eventos del registro.

## Tecnología y límites honestos

Se conserva Three.js 0.160.1 incluido localmente, con su licencia MIT. La arquitectura separa controles, simulación, personaje/render, nivel y presentación/guardado. No hay solicitudes de red durante el juego.

La física usa integración fija a 120 Hz, soporte en varias alturas, barridos de aterrizaje y techo, volúmenes laterales y transporte de plataformas móviles. El contorno de agua tiene 32 nodos amortiguados, deformación vertical y desfase de masa; las gotas desprendidas pueden reunirse por contacto. Es una aproximación de cuerpo líquido jugable, **no un fluido volumétrico SPH/Navier–Stokes**. El agua visual usa transparencia y reflejos PBR; no simula óptica completa por trazado de rayos.

Las consultas físicas usan un índice espacial; se validó contra búsqueda exhaustiva. La calidad adaptable limita resolución y sombras. Las cifras de `renderer.stats.frameMs` miden envío CPU, no tiempo GPU. No se ha medido aún temperatura, batería ni rendimiento sostenido en Android físico.

La naturaleza se genera con geometría y materiales originales. Las colisiones priorizan estabilidad; vegetación y detalles decorativos no constituyen superficies transitables.

## Pruebas

```
node tests/nature-physics.cjs
node tests/nature-route.cjs --all-branches
node tests/tilt-smoke.cjs
node tests/nature-browser.cjs /ruta/a/chrome /ruta/absoluta/index.html captura.png
python tests/make-demo.py captura-frames docs/media/nature-gameplay.gif
```

La creación del GIF requiere Pillow; el juego y las pruebas físicas no lo necesitan. El capturador guarda fotogramas reales en `captura-frames` para montar la demostración.

Se comprueban salto variable, margen de borde, memoria de salto, ausencia de impulsos infinitos, techos y paredes, pisos superpuestos, transporte móvil, agua y reposición de checkpoints. La ruta principal se recorre mediante entradas continuas, sin teletransportar ni editar masa. El navegador comprueba WebGL, cámara, salto/freno con dos dedos, tres tamaños de pantalla y guardado/reanudación.

Falta prueba humana para validar dificultad, diversión y duración. El registro local está preparado para recoger esa evidencia y ajustar los puntos problemáticos.

## Android y compilación

Android 8.0 o superior con WebView actualizado y WebGL. Mantiene paquete y firma de prueba en caché para actualizar 0.8; si se pierde esa firma, la actualización deja de ser compatible. No desinstales antes si quieres conservar los datos.

Numa usa `numa-nature-v1`: conserva preferencias e historial de 0.8, pero inicia una aventura nueva; los checkpoints de mapas distintos no se reinterpretan como avance del bosque.

JDK 21, Android SDK plataforma 36 y build-tools 36.0.0. Define `JAVA_HOME` y `ANDROID_SDK_ROOT`, ejecuta `bash build.sh`. Salida: `out/Gota_Vector_0.9_Android.apk`. GitHub Actions ejecuta pruebas, compila, verifica firma y alineación y publica APK, capturas y demostración.
