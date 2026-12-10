# Evidencia de verificación — Numa 0.9

## Simulación continua

Todos los recorridos cambian únicamente entradas; no editan posición, velocidad ni cantidad de agua. Cada variante añade su desvío entre el prefijo y el sufijo completos y exige recogida/activación y regreso a la meta.

| Ruta | Tiempo simulado | Agua final | Saltos / pozas |
|---|---:|---:|---:|
| Principal | 520,3 s | 99,9% | 46 / 10 |
| Semilla inicial | 531,2 s | 99,9% | 46 / 10 |
| Helechos | 529,0 s | 99,9% | 46 / 10 |
| Puente de regreso | 527,4 s | 99,9% | 46 / 10 |
| Piedra del cauce | 527,4 s | 99,9% | 46 / 10 |
| Nido de las copas | 529,0 s | 99,9% | 46 / 10 |
| Mirador de orquídeas | 527,3 s | 99,9% | 46 / 10 |
| Cueva superior y relé | 570,2 s | 99,9% | 46 / 10 |
| Cornisa del arcoíris | 527,7 s | 99,9% | 46 / 10 |
| Jardín del rocío | 527,7 s | 99,9% | 46 / 10 |

La cornisa del arcoíris se corrigió después de detectar un escalón que impedía volver desde el brote. Los 46 centros de hueco se comprobaron sin soporte a su altura. El trazado principal mide 853,04 m y usa 184 plataformas.

## Física y controles

Pruebas correctas de salto corto/mantenido, coyote, buffer, ausencia de salto infinito, aterrizaje superior, techo, pared, transporte de hoja móvil, deformación, masa, recarga de poza y recuperación rápida. El índice espacial se comparó con búsqueda exhaustiva en 3500 consultas y 420 plataformas; todas coincidieron.

Chrome con emulación táctil real: 430×932, 900×500 y 1024×900. Correctos joystick neutro, salto con segundo dedo, deslizamiento de ese mismo dedo a Freno, liberación, pausa nativa, checkpoint persistente y reanudación. Render WebGL y cámara en perspectiva activos.

Se revisaron capturas iniciales y de copas, cueva y cascada. Se corrigió vegetación que ocultaba al personaje. La demostración GIF se ensambló a partir de 37 fotogramas reales de la simulación, con comprobación de movimiento. La cadencia es de presentación, no un benchmark.

## Límites

No se realizó una primera partida humana completa ni se midieron FPS, temperatura, batería o sensores en un teléfono físico. Los tiempos de la tabla corresponden a un controlador automático conservador, no a personas ni a un speedrun óptimo. El objetivo humano de 15–25 minutos sigue pendiente de medición.

Para recoger evidencia: Pausa → Registro de aventura; anota dispositivo/control, añade observaciones y comparte el JSON local. La diversión, la fatiga y la claridad deben evaluarse con esas partidas, además de las pruebas técnicas.
