# Naturaleza 0.9: una aventura continua

## Qué cambió en el diseño

Los dieciséis mapas anteriores repetían islas circulares grandes unidas por corredores. Las rutas automatizadas se completaban aproximadamente en 20–50 segundos: poca extensión y pocas decisiones, no una medición de tiempo humano. Los rotores estaban desplazados del eje principal y resultaban fáciles de evitar. Las transiciones solapadas permitían cruzar sin dominar una mecánica aérea. Cambiar solamente el material visual no habría corregido esa estructura.

Ahora `LabLevels` contiene **una única aventura**, `nature-01`: nueve regiones internas conectadas, sin selección de niveles. La ruta principal tiene **853,04 unidades de recorrido**, **46 saltos**, **10 balizas**, **117 puntos de validación** y una única meta al final. Sus **184 plataformas** combinan tierra, roca, troncos oblicuos, hojas móviles, agua con corriente y superficies húmedas; no hay una cuadrícula visible ni una cadena repetida de discos.

El objetivo de primera partida humana es de **15–25 minutos**, todavía sin medir. El controlador de validación completa la ruta principal mediante entradas físicas en **520,3 segundos —8 min 40 s—**, conserva 99,9% del agua, realiza los 46 saltos y activa las diez balizas. Este resultado es un límite técnico de recorrido, no una estimación de la experiencia humana ni una afirmación de dificultad validada.

## Mapa de la aventura construida

| Región | Entrada aproximada (x,z,y) | Problema central | Saltos |
| --- | --- | --- | --- |
| Arroyo del despertar | (0,2,0) | Subida, primera grieta, tronco diagonal y hoja viva | 3 |
| El tejido de raíces | (7,-60,-1) | Paso bajo, cambios de eje y terrazas de raíces | 5 |
| El cauce impaciente | (x=-23, z=-136, y=2.2) | Corrientes laterales y recepciones oblicuas entre orillas | 6 |
| Escalera del bosque | (x=12, z=-212, y=0.8) | Ascenso continuo por raíces, troncos y roca | 6 |
| Las copas que respiran | (x=-17, z=-289, y=8.1) | Hojas móviles, diagonales y cambio de ritmo | 6 |
| Dos caminos de piedra | (x=32, z=-371, y=7.25) | Piso inferior y pasarela superior en el mismo espacio x/z | 4 |
| La caída del agua | (x=4, z=-464, y=2.6) | Descenso por roca húmeda y cornisas de recepción | 5 |
| Cornisas del retorno | (x=22, z=-539, y=-4.45) | Zigzag ascendente, saltos altos cortos y troncos estrechos | 6 |
| El corazón del manantial | (x=-6, z=-621, y=2.55) | Combinación final de habilidades conocidas y remanso | 5 |

La meta está aproximadamente en **(8.84,-696.62)**. La distancia recorrida supera el avance en z porque las trayectorias se curvan, cruzan el cauce y alternan diagonales. No se añadieron pasillos vacíos para alargar un cronómetro.

```mermaid
flowchart TD
 A[Arroyo · 3 saltos] --> B[Raíces · 5 saltos]
 B --> C[Cauce · 6 saltos]
 C --> D[Ascenso al bosque · 6 saltos]
 D --> E[Copas · 6 saltos]
 E --> F[Cueva: camino inferior · 4 saltos]
 F --> G[Cascada: descenso · 5 saltos]
 G --> H[Cornisas: ascenso · 6 saltos]
 H --> I[Manantial · 5 saltos y única meta]
 B -. semilla y relé gratuito .-> B1[Mirador de helechos y puente de regreso]
 D -. exploración .-> D1[Nido en las copas]
 F -. rampa lateral continua .-> F1[Pasarela superior: semilla y relé gratuito]
 F1 -. regreso por la rampa .-> F
```

## Progresión y margen de error

El slice aprobado se conserva en sus diecinueve primeros puntos: ribera, subida, grieta de 1,20, tronco oblicuo de 1,65 de ancho, checkpoint, hoja móvil y dos grietas de 1,60/1,80. Su antigua meta temporal se retiró; ese remanso da paso al resto de la aventura. No puede ganarse al llegar al final del antiguo slice.

Después se alternan saltos horizontales, pequeñas subidas, recepciones más bajas, cambios de dirección y superficies vivas. Los huecos están entre 1,0 y 1,8 unidades en el recorrido construido; las subidas aéreas son de 0 a 0,55 unidades. Las diferencias mayores de altura se recorren por pendientes continuas. El espacio previo al salto permite conservar impulso y apuntar en su eje.

Las diez balizas reponen hasta un mínimo de 75% del agua, y la meta exige 35%. Los apoyos amplios de descanso se sitúan después de las recepciones, sin ensanchar hacia atrás ni rellenar la grieta. Una pérdida en el borde enseña cuidado sin condenar toda una aventura larga. La ruta de validación no usa esa reposición para ocultar derrames: su masa final fue 99,9%.

## Exploración y superposición real

Nueve rutas opcionales persistentes aparecen en `level.branchRoutes`: helechos, puente de regreso, piedra del cauce, nido, orquídeas, cueva superior, cornisa del arcoíris y jardín del rocío. Cada una registra `fromIndex`, una secuencia `waypoints` que vuelve a la ruta principal, y las semillas o mecanismos esperados. El ramal original de la semilla junto al primer salto también permanece. La cornisa del arcoíris usa una unión plana para permitir regresar sin chocar con un escalón lateral.

Los dos relés opcionales tienen `cost:0`; abren un puente de regreso en las raíces y una pasarela opcional superior en la cueva. El ramal superior probado regresa por la rampa original: no se presenta como un atajo directo al siguiente tramo. No sustituyen balizas obligatorias ni saltan regiones enteras. La ruta principal se completa sin explorar.

La cueva tiene suelo y pasarela superior superpuestos en x/z, con una separación de altura real. Una rampa lateral y un enlace de roca permiten subir; no hay teletransporte ni suelo que eleve al jugador al atravesar el techo. Las plataformas superiores tienen `overhang:true` y espesor `h:.6`, para que la representación no dibuje cimientos macizos que oculten el corredor inferior. Los objetos superiores se anclan a su plataforma y altura explícitas.

## Contrato y comprobaciones

- `level.route` contiene `{x,z,jump?,hold?,interact?}`. `jump:true` se coloca en recepción; el controlador empieza a mantener salto una vez al salir del punto anterior y conserva el impulso de aproximación. `hold:.2` produce el arco sostenido.
- El controlador cambia solamente entradas. No altera posición, velocidad, agua, soportes ni estado de progreso.
- Los 46 centros de grieta se comprobaron sin soporte a su altura; no hay corredores ni ramales que las rellenen accidentalmente. `level.gaps` registra los bordes, separación y desnivel. Una plataforma de lanzamiento sobre una subida prolonga la misma pendiente: no introduce un escalón vertical delante del jugador.
- `tests/nature-route.cjs` completa el recorrido principal y comprueba que la victoria solo llega al último punto, tras todos los saltos y todas las balizas.
- Las variantes opcionales se validan insertando su secuencia entre el prefijo y el sufijo de la ruta principal; no se inicia al jugador artificialmente en la rama. Se completaron **helechos: 529,0 s**, con semilla recogida, y **cueva superior: 570,2 s**, con semilla, relé gratuito activado, regreso por la rampa y meta final. Ambas terminaron con 99,9% del agua. La pasada ampliada completó también los otros seis ramales. En particular, **cornisa del arcoíris: 527,7 s** y **jardín del rocío: 527,7 s**, ambos con semilla, regreso y meta final, terminaron con 99,9% de agua. Los nueve ramales tienen una pasada física completa registrada, incluida la semilla inicial (531,2 s con regreso y meta).
- La física usa búsqueda espacial por celdas. En la pasada principal registrada: 184 plataformas, 68 celdas, unos 6,08 candidatos por consulta y un máximo de 14.

Falta una prueba humana táctil completa para medir duración, fatiga, lectura de las recepciones y dificultad. Las capturas de entrada, problema central y salida de cada región complementan las rutas automáticas; no reemplazan esa prueba.
