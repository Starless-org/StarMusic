# Plan: una interfaz nativa para Star Music

> Copia este archivo entero como prompt, o pide: «Ejecuta la Fase 0 de
> `docs/plans/native-ui.md`». Se trabaja **una fase por vez**, y cada fase
> termina en una decisión del dueño, no en la siguiente fase.

## Tu tarea

Decidir con números si Star Music deja el webview y pasa a una interfaz nativa
en Rust —egui, como Spotifast, u otra—, y si los números lo justifican, hacer la
migración sin que la app deje de funcionar ni un día.

Antes de editar:

1. Lee `AGENTS.md`, `PRODUCT.md`, `DESIGN.md` y `docs/android.md`.
2. Carga `.agent/skills/star-music/SKILL.md`.
3. Crea una rama desde `develop`. Cada fase es uno o más PR contra `develop`.
4. Al terminar cada fase, muestra los números y **espera aprobación**.

No hagas builds sin preguntar (`AGENTS.md`): varias fases necesitan una build de
release, y cada una se pide antes. Lo que se afirma se **mide**; no se supone.

## En corto

| | |
| --- | --- |
| Recomendación | **No reescribir todavía.** Primero medir la build de release; después separar el núcleo de Tauri, que sirve en cualquier caso; recién ahí una prueba con egui de una pantalla, contra números fijados de antemano |
| Candidato nativo | egui con `glow`, el mismo camino que Spotifast con la misma dependencia de audio (librespot) |
| Lo que se juega | 30 000 líneas de TypeScript y React en 59 componentes; el vidrio de `DESIGN.md`; Android, que hoy sale gratis con Tauri |
| Lo que no cambia | el backend: 26 000 líneas de Rust, el audio, la sesión, `spclient`, los permisos |
| Primera decisión | tras la Fase 0: si la release ya cumple en «Muy pocos», la Fase 3 no se hace |

## Por qué existe este plan

Con el perfil «Muy pocos» del panel de desarrollo (CPU a 6x, dos núcleos) la app
se volvía casi inusable. Lo que se arregló en diciembre de 2026 (#238, #239,
#241) y lo que se midió, **en la build de desarrollo**:

| | antes | después |
|---|---|---|
| Inicio quieto con música | 2,3 fps | ~76 fps |
| JavaScript al desplazar una playlist de 173 canciones | 2,2–3,1 s | ~1,1 s |
| Salto largo hasta ver las filas | 0,3–0,8 s | 0,15–0,35 s |
| Memoria (desarrollo, 8 procesos) | 768 MB | sin medir después |

Lo que queda es estructural: montar filas es construir DOM, y el webview son
varios procesos de Chromium. Spotifast declara 100–250 MB; el cliente oficial,
600 MB a más de 1 GB. `PRODUCT.md` promete arranque en menos de un segundo y
poca memoria: el webview es lo que más pesa sobre las dos promesas.

**Advertencia:** el modo desarrollo de React es varias veces más pesado que la
release, y el perfil de 6x también gasta un núcleo del renderer él solo (medido:
una página en blanco con el freno puesto usa el 94% de un núcleo). Ninguna cifra
de arriba es la de la app que instala la gente. Por eso la Fase 0 va primero.

## Lo que hace rápido a Spotifast

Leído de [crmne/spotifast](https://github.com/crmne/spotifast) (código y guías,
sin compilarlo):

- **No hay motor de navegador.** Rust con egui y OpenGL (`glow`, no `wgpu`, por
  el tamaño del binario).
- **Dibuja lo que se ve y nada más.** egui es de modo inmediato: cada cuadro
  pinta lo que está en pantalla. No hay árbol que montar al desplazarse, y por
  eso no existe el hueco en blanco que se veía acá.
- **Repinta cuando algo cambia.** `request_repaint_after` en vez de un bucle; los
  visualizadores tienen su propio límite de cuadros por segundo.
- **Portadas al tamaño en que se pintan**, con un caché de 64 MB en memoria y
  otro en disco. (Copiado acá en #239.)
- **Dependencias optimizadas en desarrollo** (`opt-level = 2`). (Copiado acá en
  #241.)
- **Cuidado en lo caro**: por ejemplo, el orden de la biblioteca busca la
  posición de cada fila una vez por orden, no una vez por comparación.

## Opciones

| | Memoria y arranque | Vidrio (`backdrop-filter`) | Animación | Android | Costo de migrar | Riesgo |
|---|---|---|---|---|---|---|
| **Seguir en Tauri + React** | el techo del webview | nativo, ya hecho | motion, ya hecho | ya funciona (`docs/android.md`) | ninguno | la promesa de memoria queda lejos |
| **egui (glow)** | el mejor medido en este dominio | a mano: un shader de desenfoque sobre la textura de fondo | a mano, cuadro a cuadro | posible, poco usado | reescribir toda la UI | estilo: egui se ve «de herramienta» sin trabajo propio |
| **Slint** | muy bueno | no incluido; renderer propio | declarativa, incluida | sí | reescribir en `.slint` | licencia (gratuita con atribución para escritorio, revisar) |
| **Iced** | muy bueno | no incluido | limitada | experimental | reescribir, arquitectura Elm | API todavía cambia |
| **GPUI (Zed)** | muy bueno | desenfoque disponible | buena | no | reescribir | API inestable, pensada para Zed |
| **Blitz / Dioxus nativo** | bueno | en desarrollo | en desarrollo | sí | parcial (HTML/CSS) | inmaduro |

**Por qué egui y no otro:** es el único con una app del mismo dominio, con
librespot, que ya prueba los números en Windows, macOS y Linux. La parte difícil
—el vidrio— es un problema conocido (pintar el fondo, desenfocarlo en una
textura, componer encima) y se resuelve una vez.

## Lo que Tauri da hoy y habría que reponer

Una lista cerrada; cada punto es trabajo de una migración:

- **El actualizador firmado** (`tauri-plugin-updater` y toda la lógica de
  canales de `docs/updates.md`). Es lo más caro de reponer y lo más peligroso de
  hacer mal.
- **Instancia única** (`tauri-plugin-single-instance`, ver la trampa de las dos
  copias en `AGENTS.md`).
- **La bandeja** (`tray.rs`), **traer la ventana al frente** tras el login, y la
  ventana sin decoraciones con su zona de arrastre.
- **El instalador MSI** y el ícono de desarrollo (`tauri.dev.conf.json`).
- **Android**, que hoy compila con el mismo frontend.
- **El limpiado de crash y `log_frontend_error`**: el lado del webview desaparece.

Lo que **no** se repone porque ya está en Rust: el audio, la sesión, `spclient`,
el DJ y la radio, el ecualizador, las teclas multimedia, Discord, los permisos
(`consent.rs`) y el reporte.

## Fases

### Fase 0 — Medir la release (pedir la build)

Una build de release de `develop` con #238, #239 y #241 adentro. Medir en
«Normal» y en «Muy pocos»:

- arranque en frío hasta la ventana interactiva;
- memoria total (todos los procesos) con la biblioteca abierta y música;
- fps quieto con música, desplazando una playlist larga, y cambiando el ancho de
  la cola;
- el salto largo hasta ver filas.

**Decisión:** si la release cumple en «Muy pocos» (60 fps quieto, desplazamiento
sin hueco visible, menos de 300 MB), se sigue en la Fase 1 y se cierra este plan
con la Fase 2 como mejora de arquitectura. Si no, se sigue igual hasta la Fase 3.

### Fase 1 — Lo que todavía se puede ganar en el webview

Acotada a dos semanas de trabajo, cada punto medido antes y después:

- portadas grandes (tarjetas de Inicio, encabezados) al tamaño en que se pintan,
  como las filas;
- las listas que todavía no pasan por `useRowWindow` (cola larga, resultados de
  búsqueda, Me gusta);
- animaciones que no sean `transform` u `opacity`;
- `App.tsx` (casi 4 000 líneas) partido en pantallas que no se vuelvan a dibujar con
  el estado de las otras.

### Fase 2 — Un núcleo sin Tauri (sirve en cualquier caso)

Sacar de `src-tauri/src` un crate `star-core` que no dependa de Tauri: la sesión,
el player, `spclient`, el DJ, la radio, los permisos y los ajustes, con funciones
y un canal de eventos en vez de `#[tauri::command]` y `emit`. `lib.rs` queda como
un adaptador delgado.

Esto **no cambia nada para el usuario** y es el requisito de cualquier
interfaz nativa. También ordena los 92 comandos actuales. Va en varios PR
pequeños, con `cargo test --lib` verde en cada uno.

### Fase 3 — La prueba con egui

Un binario aparte, `star-native`, sobre `star-core`, que haga **sólo**:

- la barra del reproductor con su portada, la posición y el volumen;
- una playlist de mil canciones, con portadas y desplazamiento;
- una superficie de vidrio sobre el fondo de la persona, según `DESIGN.md`.

Números que deciden, fijados ahora y no después de ver el resultado:

| | tiene que |
|---|---|
| Arranque en frío | < 500 ms hasta la ventana interactiva |
| Memoria con música y la playlist abierta | < 150 MB |
| Desplazamiento en «Muy pocos» | sin un cuadro vacío; 60 fps |
| Vidrio | que el dueño no lo distinga del actual a un metro de la pantalla |

**Decisión:** si los cuatro se cumplen, Fase 4. Si falla el vidrio, decidir si
`DESIGN.md` cambia o se sigue en el webview. Si fallan los números, se queda el
webview y este plan se cierra con lo aprendido escrito acá.

### Fase 4 — Migrar por pantallas

Las dos interfaces conviven sobre `star-core` y `develop` siempre publica una que
anda. Orden: reproductor y cola → playlist y biblioteca → Inicio → búsqueda →
letras → Ajustes → DJ, jam y Amigos → login. Después, el actualizador, la
bandeja, la instancia única y el instalador, cada uno con su propio PR y su
prueba. El webview se borra recién cuando la nativa cubre todo y pasó una
versión pública.

Android se decide aparte: o egui en Android, o el webview sigue sólo ahí.

## Lo que no se hace

- No reescribir de una vez. Una rama de meses que no se puede publicar es como se
  pierden las reescrituras.
- No copiar código ni aspecto de Spotifast: es otra app con otro diseño. Se toma
  la técnica, no la interfaz.
- No mover el audio. Ya está fuera del webview y se queda donde está.
- No prometer en la landing ni en las notas una cifra que no salió de una release.
