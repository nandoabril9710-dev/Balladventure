# Balladventure · Gota Vector 0.7 / Liquid Lab

Juego de habilidad cenital: inclina una gota de metal líquido, conserva su masa y supera nueve circuitos. Diseño y recursos propios; Mercury Meltdown Remix sirve como referencia de sensación y materiales.

## Descargar APK

Entra en [Releases](https://github.com/nandoabril9710-dev/Balladventure/releases/latest) y descarga `Gota_Vector_0.7_Android.apk`. Android 8.0 o superior. Cada cambio en `main` compila, verifica y publica automáticamente; también se puede ejecutar **Actions → Compilar APK Android → Run workflow**.

La firma de prueba se conserva mediante caché de Actions. Mientras esa firma siga disponible, 0.7 actualiza la compilación 0.6 de este repositorio y conserva el progreso. Una versión firmada con otra clave requiere desinstalarse primero.

## Controles libres

- Apoya el dedo en cualquier zona libre: ahí se establece el centro de un joystick flotante.
- Arrastra en cualquier dirección para inclinar; más distancia aplica más aceleración. Derecha siempre mueve a la derecha y arriba siempre mueve hacia arriba.
- El toque estático es neutro. Soltar desacelera. Mantén **Freno** con un segundo dedo para maniobras precisas.
- Cerca de objetos, pulsa el objeto o su botón contextual.
- Teclado: WASD/flechas, Espacio/Mayús para frenar, E para interactuar, Escape para pausa, R para reiniciar.
- Inclinación opcional en Pausa; se calibra sin girar los ejes según la pista.

## Liquid Lab

Cámara cenital sin transformación isométrica, superficies cerámicas biseladas, marcadores físicos, rampas con dirección de caída, sombras de contacto y mercurio cromado con reflejos de estudio. El contorno usa un modelo amortiguado de tensión superficial; responde a velocidad, aceleración y derrames. Las gotas pequeñas se pueden recuperar por contacto antes de caer; la masa entregada a relés es irreversible.

La implementación usa Canvas 2D y física propia a pasos subdivididos, sin dependencias ni red. No es una simulación volumétrica Navier–Stokes ni un motor 3D. La prioridad de esta versión es legibilidad, control y rendimiento móvil.

## Jugar y comprobar

Abre `src/main/assets/index.html` en Chrome/Edge. No hace falta instalar dependencias.

```
node tests/tilt-smoke.cjs
node tests/touch-layout.cjs /ruta/a/chrome /ruta/absoluta/index.html
node tests/render-smoke.cjs /ruta/a/chrome /ruta/absoluta/index.html captura.png
```

Las pruebas recorren nueve circuitos, verifican balizas, relés, cápsulas y masa, y comprueban cámara y entradas táctiles reales en vertical y horizontal. Los sensores y rendimiento sostenido requieren comprobación en teléfono físico.

## Compilar

JDK 21 y Android SDK con plataforma 36 y build-tools 36.0.0. Define `JAVA_HOME` y `ANDROID_SDK_ROOT`, ejecuta `bash build.sh`. El APK firmado queda en `out/Gota_Vector_0.7_Android.apk`.
