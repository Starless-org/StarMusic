# Plan: Star Music nativo, sin webview

> Copia este archivo entero como prompt, o pide: «Ejecuta la Fase 0 de
> `docs/plans/native-ui.md`». Se trabaja **una fase por vez**. Cada fase
> termina en un PR contra `develop` y en números medidos, y la siguiente
> empieza cuando el dueño los aprueba.

## Tu tarea

Reescribir la interfaz de Star Music en Rust nativo, sin webview, con un solo
objetivo por encima de todos los demás: **la app más liviana y más rápida que
se pueda hacer**, sin perder el diseño de `DESIGN.md` ni una sola función.

Antes de editar:

1. Lee `AGENTS.md`, `PRODUCT.md` y `DESIGN.md`.
2. Carga `.agent/skills/star-music/SKILL.md`.
3. Crea una rama desde `develop` por cada PR.
4. Al terminar cada fase, muestra los números contra las metas y **espera
   aprobación**.

No hagas builds de release, releases ni tags sin preguntar (`AGENTS.md`). Un
número que no salió de una medición no se escribe en ningún lado.

## Lo que ya decidió el dueño

| Tema | Decisión |
|---|---|
| Migrar | **Sí.** El 21 de diciembre de 2026, después de optimizar el webview (#238, #239, #241) y compararlo con Spotifast: la app no convence en un equipo modesto. |
| Prioridad | Rendimiento máximo: arranque, memoria, CPU en reposo, fluidez en un PC débil. |
| Alcance | Reescribir toda la interfaz. El tamaño no es un freno. |
| Diseño | El de `DESIGN.md`: vidrio, superficies, movimiento, la columna de tiempos. Se porta, no se rediseña. |
| Funciones | Paridad completa antes de retirar el webview. Nada se pierde en el camino. |

**Abierto, para decidir en la Fase 6:** Android. Hoy compila con Tauri
(`docs/android.md`); la interfaz nativa puede llegar ahí más tarde, o el
teléfono puede quedarse con el webview hasta entonces.

## Metas

Fijadas ahora, antes de escribir una línea, para que no se ajusten al
resultado. «Muy pocos» es el perfil del panel de desarrollo (ver
[Cómo se mide](#cómo-se-mide)); en la app nativa se simula de verdad, sin el
freno de DevTools que gastaba un núcleo por su cuenta.

| | Normal | Muy pocos |
|---|---|---|
| Arranque en frío hasta la ventana con la biblioteca del caché | < 250 ms | < 700 ms |
| Memoria total, biblioteca abierta y música sonando | < 110 MB | < 110 MB |
| CPU con la ventana quieta y sin música | 0% (ningún cuadro) | 0% |
| CPU con música y la ventana quieta | < 0,5% | < 2% |
| CPU con la ventana minimizada o tapada, con música | sólo el audio | sólo el audio |
| Desplazar una playlist de 5 000 canciones | 60 fps (o la tasa del monitor), sin un cuadro vacío | 60 fps, sin un cuadro vacío |
| Peor cuadro al abrir una pantalla | < 16 ms | < 50 ms |
| Cambiar el ancho de un panel, mover un slider | ningún cuadro > 16 ms | ningún cuadro > 33 ms |
| Ejecutable | < 25 MB | |
| Instalador MSI | < 15 MB | |

Referencias: Spotifast declara 100–250 MB; el cliente oficial, 600 MB a más de
1 GB. El «antes» honesto es la release actual, medida en la Fase 0 (abajo): **la
build de desarrollo exageraba entre 2,5 y 20 veces**, y varias de estas metas ya
las cumple el webview en Normal.

## La pila

| Capa | Elección | Por qué |
|---|---|---|
| Ventana y eventos | `winit`, a través de `eframe` | lo que usa egui; maneja DPI, teclado, IME y accesibilidad |
| Interfaz | **egui**, modo inmediato | dibuja lo que se ve y nada más; no hay árbol que montar al desplazarse. Spotifast prueba el resultado en este mismo dominio, con librespot |
| Render | `wgpu` (DirectX 12) **o** `glow` (OpenGL): se decide midiendo en la Fase 1 | los dos son backends de eframe y se cambian con un feature. `glow` da un binario menor; DirectX 12 evita los drivers OpenGL flojos de las gráficas integradas viejas, que son justo los PC débiles |
| Accesibilidad | AccessKit (incluido en egui) | lector de pantalla con los nombres y estados de cada control |
| Imágenes | `zune-jpeg` y `png` para decodificar, `fast_image_resize` (SIMD) para escalar | decodificar y escalar es lo más caro de una lista con portadas |
| Texto | el motor de egui (`ab_glyph`), con DM Sans, Syne y DM Mono embebidas | las tres fuentes de `DESIGN.md`; las de escrituras CJK se cargan del sistema sólo cuando hacen falta |
| Audio | el que ya existe | ya no pasa por el webview; no se toca |
| Asignador | `mimalloc`, si la Fase 1 mide que gana | menos fragmentación en un proceso que vive todo el día |

**Lo que se descartó y por qué:** Slint no trae desenfoque del fondo y su
licencia pide revisión; Iced y Blitz todavía cambian de API o no tienen el
desenfoque; GPUI no corre en Android y su API es la de Zed. Un motor propio
sobre `wgpu`, `taffy` y `parley` daría más control, pero meses de base antes de
la primera pantalla. egui es el camino con la prueba ya hecha; si en la Fase 1
no alcanza las metas con el vidrio puesto, este plan se detiene ahí y se
replantea, con los números en la mano.

## La arquitectura

```
crates/
  star-core/     todo lo que hoy está en src-tauri/src, sin Tauri:
                 sesión, player, spclient, DJ, radio, jam, ecualizador, voz,
                 permisos, ajustes, historial, log, reporte, amigos
  star-ui/       la interfaz en egui: pantallas, componentes, tema, vidrio,
                 movimiento, imágenes, i18n
  star-app/      el binario: ventana, bandeja, instancia única, teclas
                 multimedia, inicio con Windows, actualizador, crash
  star-perf/     las mediciones: arranque, memoria, cuadros, desplazamiento
src-tauri/       el adaptador de hoy, cada vez más delgado, hasta borrarse
```

**Un solo dueño del estado, y la interfaz nunca espera.** `star-core` corre en
su propio runtime de tokio y es el dueño de todo el estado. La interfaz lee una
**foto** inmutable (`Arc<Snapshot>`) que el núcleo reemplaza cuando algo cambia,
y le manda **comandos** por un canal. Nada del hilo de la interfaz hace red,
disco ni decodificación: lo que tarda pasa en el núcleo o en un hilo de trabajo,
y avisa con `request_repaint` cuando termina. Un cuadro nunca bloquea.

**Cada parte de la foto lleva un número de generación.** La interfaz recalcula
lo derivado (la lista ordenada y filtrada, la cola visible, la biblioteca
organizada) sólo cuando cambia la generación de lo que lo alimenta, no en cada
cuadro. Es la misma lección de `playbackPosition` y `scrollEdges`, llevada a
toda la app: lo que cambia seguido no invalida lo que no cambió.

**Los 92 comandos de hoy pasan a ser funciones del núcleo.** El adaptador de
Tauri los llama durante la migración; la interfaz nativa, después. Así las dos
interfaces conviven sobre el mismo núcleo y `develop` siempre publica una que
anda.

## Cómo se consigue cada meta

### Cuadros: no dibujar nada que no haga falta

- **Sin cuadros en reposo.** egui sólo pinta cuando llega un evento o alguien
  lo pide. Una animación pide el siguiente cuadro mientras dura y deja de
  pedirlo cuando termina; nada pide cuadros «por las dudas».
- **La posición de la canción no pide 60 cuadros por segundo.** Los números de
  la columna de tiempos cambian una vez por segundo y la barra de progreso
  avanza un píxel cada tantos cientos de milisegundos: se repinta cuando el
  valor redondeado al píxel o al segundo cambia, no antes. Con una canción de
  tres minutos en una barra de 400 px, eso son dos cuadros por segundo.
- **El pulso del volumen y la marca de la fila que suena** (las dos únicas
  animaciones en bucle de `DESIGN.md`) corren a la tasa del monitor con la
  ventana enfocada, a la mitad sin foco o en ahorro de energía, y en cero con
  la ventana minimizada, tapada o la pantalla bloqueada. Es el presupuesto de
  energía de Spotifast, y se lee del sistema, no de un ajuste.
- **«Reducir movimiento» de Windows se respeta**: cada animación salta a su
  final.

### Listas: sólo las filas que se ven, cada una barata

- **Filas virtuales de altura fija.** Se calcula qué filas tocan la pantalla y
  sólo esas se dibujan; con 5 000 canciones el costo es el de las 15 visibles.
  No hay «ventana» que montar ni hueco que rellenar: el problema del video de
  diciembre deja de existir por construcción.
- **El texto de una fila se compone una vez.** egui guarda en caché el
  resultado de componer un texto (`Galley`); los nombres se componen la
  primera vez que se ven y después se reusan. Los anchos de columna se
  calculan cuando cambia el ancho del panel, no por fila.
- **Ordenar y filtrar va al núcleo**, una vez por cambio, con la clave de orden
  precalculada (el colador una vez por canción, no una vez por comparación).
- **El menú de una fila no existe hasta que se abre.** En modo inmediato esto
  viene solo.

### Imágenes: el mismo píxel, una sola vez

- **Se pide el tamaño en que se pinta.** El servidor de portadas ofrece 64, 300 y
  640 px (`lib/thumbnail.ts` lo documenta); se pide el menor que cubra la caja
  a la densidad de la pantalla.
- **Caché en disco, por contenido**, escrito de forma atómica: una portada se
  descarga una vez en la vida de la instalación.
- **Decodificar y escalar fuera del hilo de la interfaz**, con SIMD, al tamaño
  exacto en píxeles, en escalones (36, 48, 160, 300…) para no subir la misma
  portada en diez tamaños.
- **Lo decodificado se suelta apenas está en la GPU.** Lo que queda es la
  textura, con un tope en bytes (64 MB, como Spotifast) y desalojo por uso.
- **Mientras llega la buena, una suave.** La miniatura de 64 px hace de
  borrador de la portada grande: nunca un cuadro vacío.

### El vidrio: casi gratis, porque el fondo está quieto

`DESIGN.md` ya lo dice: lo que está detrás del vidrio es estático (el resplandor
gris o la imagen de la persona). Eso cambia el costo por completo:

- **El fondo se desenfoca una vez**, en la GPU, para cada nivel de esmerilado
  del slider (12, 22, 24 px), cuando cambia la imagen, el tamaño de la ventana
  o el slider —no en cada cuadro—. Una superficie de vidrio dibuja el fondo ya
  desenfocado en sus coordenadas de pantalla, con su base y su borde encima.
  Cuesta lo mismo que pintar una imagen.
- **Los menús, los diálogos y la hoja de ajustes flotan sobre contenido que sí
  cambia.** Para esos, y sólo mientras están abiertos, un desenfoque real del
  cuadro de abajo: una copia a un cuarto de resolución y un desenfoque *dual
  Kawase* de dos pasadas, que a 24 px cuesta una fracción de milisegundo.
- **La sombra (`lift`) es una textura de nueve partes** generada una vez, no un
  desenfoque por cuadro.
- **La saturación y el oscurecido** (`saturate(160%)`, `brightness(0.72)`) van en
  el mismo shader que muestrea el fondo: cero pasadas extra.

### Arranque: la ventana antes que la red

- **La biblioteca del último inicio se muestra al instante**, desde una foto en
  disco por cuenta (`postcard`, sólo metadatos), y el núcleo pregunta a Spotify
  por detrás. Es lo que hace Spotifast con `account_cache.rs`; una foto de otra
  cuenta, vieja o rota se ignora.
- **Nada que no se ve se carga al arrancar**: las fuentes CJK, el DJ, Amigos, el
  ecualizador y los ajustes se inicializan la primera vez que se abren.
- **Las fuentes y los íconos van embebidos** y se rasterizan a demanda, en el
  atlas de egui.
- **El primer cuadro se mide** en cada PR (ver abajo); un PR que lo empeora más
  de un 10% no entra sin decir por qué.

### Memoria: un proceso, y nada duplicado

- Un proceso en vez de ocho: sin renderer, GPU ni red de Chromium.
- Las portadas existen una vez, como textura; las fotos de la biblioteca son
  `Arc` compartidas entre el núcleo y la interfaz, no copias serializadas a JSON.
- Los textos de la biblioteca (nombres, artistas) se guardan una vez
  (`Arc<str>`), no por cada fila que los muestra.

### Audio, red y disco

- **El audio no cambia**, pero sí lo que lo rodea: sin un webview compitiendo
  por la CPU, el hilo del audio deja de quedarse sin turno en un PC de dos
  núcleos. Su prioridad se sube al nivel de audio de Windows (MMCSS, «Pro
  Audio») en vez de subir todo el proceso.
- **Un solo cliente HTTP** con conexiones reusadas y HTTP/2, para portadas,
  letras y el DJ.
- **Escrituras de ajustes agrupadas**: un slider no escribe el archivo en cada
  paso, sino cuando la mano se detiene, y fuera del hilo de la interfaz.

### Compilación

- Release: `lto = "fat"`, `codegen-units = 1`, `opt-level = 3`, `strip`,
  `panic = "unwind"` (el motivo está en `AGENTS.md` y no cambia).
- Desarrollo: dependencias en `opt-level = 2` (#241), para que lo que se mide en
  desarrollo se parezca a la release.
- **PGO** (optimización guiada por perfil, con `cargo-pgo`) en la Fase 7, con
  un recorrido grabado de la app: abrir, navegar, desplazar, reproducir. Se
  queda sólo si mide ganancia.
- `x86-64-v2` como CPU mínima, si la Fase 7 mide que vale la pena: es lo que
  tiene cualquier PC de los últimos quince años.

## Cómo se mide

**`star-perf`** es parte del repositorio desde la Fase 1 y corre contra la
build de release:

- arranque en frío y en caliente hasta el primer cuadro con datos;
- memoria privada y conjunto de trabajo con un recorrido fijo;
- tiempos de cuadro (peor, percentil 99, media) al desplazar 5 000 filas,
  cambiar el ancho de un panel, abrir cada pantalla y mover el slider de
  opacidad, con eventos de entrada sintéticos;
- CPU en reposo durante un minuto, con y sin música.

**El PC débil se simula de verdad.** En vez del freno de DevTools, un *Job
Object* de Windows con tope de CPU (`JOBOBJECT_CPU_RATE_CONTROL`) y afinidad a
dos núcleos: el sistema le da al proceso un porcentaje de la CPU y nada más,
como en una máquina lenta. «Muy pocos» queda como 25% de la CPU en dos núcleos;
se calibra en la Fase 1 contra un PC modesto real si hay uno a mano.

**`puffin`** en las builds de desarrollo para ver qué cuesta cada cuadro, función
por función. En release no se compila.

**La CI mide en cada PR** que toque `star-ui` o `star-core`: corre `star-perf`
en la build que ya hace y falla si una meta se rompe. Los números de un runner
de GitHub no son los de un PC, así que la CI compara contra su propia línea
base, no contra la tabla de arriba.

## Lo que se porta

Cada fila es una pantalla o una pieza con su paridad comprobada contra la app de
hoy, lado a lado.

| Pieza | Hoy | Nota |
|---|---|---|
| Inicio y su editor | `HomeScreen`, `HomeEditor`, `MediaCard`, `PlaylistTile` | arrastrar para ordenar, las X de edición |
| Biblioteca | `LibrarySidebar`, `LibraryControls`, `ArchivedPlaylists`, `MobileLibrary` | carpetas, orden, fijados, riel colapsado, ancho en vivo |
| Playlist, álbum, artista, encontrada | `PlaylistScreen`, `PlaylistTrackList`, `NumberedTrackList`, `TrackList`, `AlbumScreen`, `ArtistScreen`, `FoundPlaylistScreen` | orden, filtros, edición, borrar, portada |
| Diálogos de playlist | `PlaylistDetailsDialog`, `NewPlaylistDialog`, `RemovePlaylistDialog`, `PlaylistPicker`, `AddToPlaylistButton` | |
| Me gusta y su portada | `LikedCover`, `LikedCoverChoices`, `LikedCoverDialog` | |
| Búsqueda | `SearchScreen`, `SearchMenu`, `RecentSearches` | filtros y recientes |
| Menús | `MenuPanel`, `TrackMenu`, `PlaylistMenu`, `Select` | clic derecho donde está el mouse, submenús |
| Reproductor y cola | `PlayerBar`, `QueuePanel`, `SmoothSlider` | la barra que llega con la música, el pulso, la columna de tiempos |
| Letras | `LyricsPanel` | sincronizadas y modo cine |
| DJ, radio, jam | `DjArtwork`, `JamPanel` | la voz ya es de Rust |
| Ajustes | `SettingsPanel`, `EqualizerPanel`, `Toggle`, `ConsentDialog`, `SoloistDialog` | la referencia visual de `DESIGN.md`; `PeekSlider` y `ComparePill` |
| Amigos | `FriendsScreen`, `FriendsSection`, `FriendsSky` | sigue siendo sólo de desarrollo hasta su propio plan |
| Sesión | `AuthGate` | OAuth en el navegador, la puerta que se desvanece |
| Ventana | `TopBar`, `WindowControls`, `Ground`, `CursorGlow`, `PanelResizeHandle` | sin decoraciones, zona de arrastre |
| Reportes y avisos | `FeedbackPanel`, `CrashPrompt`, `UpdateAlert` | |
| Desarrollo | `DevPanel` | detrás de `cfg(debug_assertions)` |
| Teléfono | `MobileTabBar`, `PhoneTrackRow` | con Android, en la Fase 6 |

**El texto:** `lib/i18n.ts` pasa a un archivo de cadenas en los dos idiomas
(`i18n/strings.toml`) que un `build.rs` convierte en una estructura de Rust.
Una cadena que falta en un idioma **no compila**, que es más fuerte que la
regla 5 de hoy.

**El tema:** los tokens de `index.css` (colores, radios, espaciados, las
opacidades del vidrio) pasan a un módulo `theme.rs`, con el tema claro y el
oscuro, y `DESIGN.md` se actualiza para nombrar ese archivo en vez del CSS.

## Lo que Tauri da hoy y se repone

- **El actualizador.** El de Tauri verifica una firma *minisign* sobre el
  instalador y lee `latest.json`. El nativo hace lo mismo **con la misma llave y
  el mismo formato de manifiesto**, y conserva los dos canales y las trampas de
  `docs/updates.md`. Por eso la última versión con Tauri se actualiza a la
  primera nativa como a cualquier otra: el plugin ve un MSI firmado con su
  llave y lo instala. Esa es la prueba más importante de toda la migración.
- **El instalador MSI** (WiX directo o `cargo-wix`), con el mismo `UpgradeCode`,
  para que la nativa reemplace a la de Tauri en vez de instalarse al lado.
- **Instancia única**, con un mutex con nombre y un pipe para pasarle a la
  primera copia lo que traía la segunda. La trampa de las dos sesiones que se
  pelean las claves sigue valiendo.
- **La bandeja, traer la ventana al frente tras el login, la ventana sin
  decoraciones** con su zona de arrastre y el ajuste de Windows 11 (esquinas,
  sombra, *snap layouts*).
- **El filtro de crash nativo y el hook de panic**, que ya son de Rust;
  `log_frontend_error` deja de existir porque no hay frontend aparte.
- **Los ajustes y el log se quedan donde están** (`%LOCALAPPDATA%\Star Music`):
  la versión nativa abre la sesión y las preferencias de la de Tauri sin pedir
  nada.

## Fases

Cada fase es uno o más PR pequeños contra `develop`, y ninguna deja la app
publicada sin funcionar.

### Fase 0 — El «antes» (hecha el 21 de diciembre de 2026)

Una release de la carpeta de trabajo de ese día (con #238, #239, #240 y las
miniaturas pequeñas, sin #243), `star-music.exe` de 23,9 MB, medida por CDP y con
los contadores de CPU de cada proceso. **Qué se midió y con qué trampas:** un
solo equipo (12 núcleos, pantalla de 180 Hz), la cuenta del dueño, tres arranques,
una playlist de 173 canciones. «Muy pocos» es el freno de CPU de DevTools a 6x
más afinidad a dos núcleos; ese freno hace girar un núcleo del renderer por su
cuenta (por eso el plan lo reemplaza por un Job Object), así que sobreestima.

| | Meta | Medido hoy (release, webview) |
|---|---|---|
| Ventana con el primer pintado | — | 720–770 ms |
| Biblioteca visible | < 250 ms (Normal) | **2,7–2,8 s**: pide todo a la red, no hay foto en caché |
| Memoria, reposo, 7 procesos | < 110 MB | **452 MB** de conjunto de trabajo, 308 MB privados |
| Memoria con música | < 110 MB | 510–553 MB (325–351 MB privados) |
| CPU en reposo, sin música | 0% | 0,5–0,6% de un núcleo |
| CPU con música | < 0,5% | **58–75% de un núcleo**; la GPU sola, 40–50% |
| Desplazar 173 canciones, Normal | 60 fps sin cuadros vacíos | 137 fps, ninguna tarea larga, saltos largos listos en 17–22 ms |
| Desplazar, Muy pocos | 60 fps | ~102 fps, 6–8 tareas largas (1,1–1,5 s), peor cuadro 256–272 ms; saltos 160–195 ms |
| Ejecutable | < 25 MB | 23,9 MB |

**Lo que dicen estos números, sin adornos:**

- **El desplazamiento ya no es un problema en Normal**, y en «Muy pocos» es ~2,5
  veces mejor que en la build de desarrollo (script 420–530 ms contra 1 100 ms).
  Lo que se veía en el video del 21 de diciembre era en gran parte la build de
  desarrollo.
- **Lo más caro con música era un punto de 8 px.** Un bucle suave dentro del panel
  de la cola, que desenfoca lo que tiene detrás, mantenía la GPU al 45–50% de un
  núcleo con la app abierta, en pausa o no; ocultarlo la dejó en 0,2%, y el mismo
  bucle a pasos, en 0,4%. Los anillos del pulso del volumen costaban otro tanto.
  Con ambos corregidos el árbol entero bajó de 72% a 18% de un núcleo. Es #243:
  una mejora del webview que ninguna reescritura necesitaba esperar, y una
  advertencia para la interfaz nativa: **cualquier cosa que se repinta a la tasa
  de la pantalla encima de un fondo desenfocado cuesta lo mismo en egui**, y el
  presupuesto de cuadros del plan (sin cuadros en reposo, pasos en las marcas) se
  aplica igual.
- **Donde el webview no alcanza** y la reescritura sí gana: la **memoria** (452 MB
  contra 110), el **arranque con la biblioteca** (2,7 s contra 250 ms; en parte es
  la foto en caché, que se puede hacer ya en el webview) y el comportamiento en un
  PC débil de verdad, que esta simulación no mide bien.

**Fase 0, segunda tanda: con #239 y #243 puestos** (otra release, de una mezcla
local de las dos ramas, medida igual, con música; «Muy pocos» es el freno 6x más
dos núcleos). Se midió también `develop` + #243 sin #239 para separar qué hizo cada
una.

| Con música | `develop` + #243 | #239 + #243 |
|---|---|---|
| CPU del árbol, Normal | 16–17% de un núcleo | 17–25% |
| GPU, Normal | 8–15% | 4–37% (según el golpe del bajo), media ~18% |
| Desplazar, Normal | 132 fps, ninguna tarea larga | 117 fps, 3 tareas largas, script 204 ms |
| Saltos largos, Normal | 22–49 ms | 32–39 ms |
| Desplazar, Muy pocos | 63 fps, 24–25 tareas largas (3,3–3,9 s), script 2,6–3,1 s | **78–83 fps, 11–16 tareas largas (1,1–1,5 s), script 0,56–0,65 s** |
| Saltos largos, Muy pocos | 295–510 ms | **98–187 ms** |
| Reposo con música, Muy pocos, 10 s | 125 fps, 20 tareas largas, script 2,7 s | **163 fps, ninguna tarea larga, script 0,23 s** |
| Pausada, con canción actual | — | ~5% de un núcleo |

Lo que dice, sin adornos:

- **#243 es la mejora de la música**: de 58–75% a 17–25% de un núcleo, y la GPU
  de 40–50% a una media de ~18%. Con los anillos del volumen ocultos la GPU baja
  a una media de ~10%, así que los anillos, ya a pasos, siguen costando casi la
  mitad de lo que queda. No se miró a ojo en movimiento: las barras a unos siete
  cuadros por segundo y los anillos de cinco pasos pueden verse escalonados.
- **#239 es la mejora de «Muy pocos»**: con música, el trabajo de JavaScript
  en reposo baja unas doce veces (2,7 s a 0,23 s) y el desplazamiento unas cinco
  (2,6–3,1 s a 0,56–0,65 s). Es la causa del «se entrecorta con música» que se
  veía en el desarrollo: sin #239 cada medio segundo se redibujaba la app entera.
- **No mejoró, e incluso se movió para peor, el arranque ni la memoria**: tres
  arranques dieron primer pintado 0,92–1,35 s (antes 0,72–0,77 s) y biblioteca
  2,7–3,3 s; la memoria fue 507–651 MB de conjunto de trabajo según el momento
  (452 MB antes, en reposo). Es ruido de una máquina compartida con otras apps y
  de que el arranque recién abierto sigue bajando portadas durante un minuto, no
  una regresión demostrada; pero tampoco es una mejora, y es justo el hueco que
  la reescritura tiene que cerrar.
- **Sobra una mejora pequeña**: la marca de la canción actual sigue «respirando»
  con la música en pausa (~5% de un núcleo). Pararla cuando está en pausa es
  trivial y no hace falta esperar a la reescritura.

**Consecuencia para el plan.** La decisión de migrar es del dueño y se mantiene.
Pero la Fase 1 pasa a tener una puerta más honesta: no «¿egui llega a las metas?»
sino **«¿egui llega a las metas de memoria y arranque que el webview no puede, sin
perder el desplazamiento que ya tiene?»**. Y dos mejoras del webview se pueden
hacer sin esperar: la foto de la biblioteca en caché para el arranque y #243.

### Fase 1 — La base, y la prueba de las metas

1. `star-core`: mover el backend a un crate sin Tauri, módulo por módulo, con
   `cargo test --lib` verde en cada PR. `src-tauri` queda como adaptador.
2. `star-ui` y `star-app` con la ventana, el tema, las fuentes, el vidrio
   (fondo desenfocado una vez y desenfoque real para lo que flota), las
   imágenes, i18n y el movimiento con resortes.
3. `star-perf` y el simulador de PC débil (el simulador ya existe como script en `native/perf/`; el crate `star-perf` no).
4. Una pantalla de prueba: la barra del reproductor sonando de verdad, una
   playlist de 5 000 canciones con portadas, un menú abierto encima.
5. Medir `glow` contra `wgpu`, y `mimalloc` contra el asignador del sistema.

**Avance (21 de diciembre de 2026, PR #244, `native/`):** un prototipo egui con
`glow`, vidrio desenfocado de verdad (una tarjeta flotante con un desenfoque Kawase
en la GPU), 5 000 canciones con JPEG reales decodificados fuera del hilo y las tres
fuentes embebidas llega, en esta máquina, a: 198–258 ms al primer cuadro, 89 MB en
reposo, 0% de CPU en reposo y 0,47% sonando, un ejecutable de 6,7 MB y ningún cuadro
tardío al desplazar. `wgpu` perdió (151 MB, 663 ms) y `mimalloc` no ganó. Eso
cumple la tabla en la columna normal.

**El PC débil, medido** (`native/perf/weak-pc.ps1`: Job Object con afinidad a dos
núcleos y tope duro de CPU; no limita la GPU): con dos núcleos al 25%, el primer
cuadro tarda 261–517 ms (meta: 700), sonando gasta 0,31% de un núcleo (meta: 2%), la
memoria es la misma (93 MB) y el cuadro medio al desplazar es de 5,7–6,6 ms, con de uno
a cuatro cuadros pasados de 16 ms. Al 17%, equivalente al «very low» de hoy, el primer
cuadro tarda 378–703 ms (una vez, 3 ms por encima de la meta). Dos cosas que la
tabla no esconde: el peor cuadro es el primero y crece con el tope (hasta 750 ms en
una corrida), y el reposo **no** dio siempre 0% con el tope puesto (de 0,00 a 6,09%
en ventanas de 10 s); la causa probable es el cargador de portadas, pero no se
comprobó. Falta lo que más pesa para la puerta: una GPU débil de verdad, varias
superficies de vidrio a la vez, el audio en el mismo proceso, la red real y `wgpu`
con vidrio. El detalle y lo que no dice está en `native/README.md`.

**Puerta:** las metas de la tabla, en las dos columnas. Si no se cumplen con
egui, este plan se detiene y se replantea con esos números.

### Fase 2 — El recorrido de todos los días

Sesión y login, biblioteca, playlist, reproductor, cola, búsqueda. Con esto la
app nativa sirve para escuchar música. Sale como **build de desarrollo
separada** (`star-native`), al lado de la de Tauri, para usarla a diario.

### Fase 3 — Todo lo demás de la interfaz

Inicio y su editor, álbum, artista, letras, DJ, radio, jam, los diálogos de
playlist, Me gusta, menús completos, ajustes con el ecualizador y los permisos,
reportes, el panel de desarrollo.

### Fase 4 — La plataforma

Bandeja, instancia única, inicio con Windows, teclas multimedia, ventana, crash,
actualizador y MSI. **La prueba que decide:** una instalación de la última
versión con Tauri se actualiza sola a la nativa y conserva la sesión, los
ajustes y la biblioteca.

### Fase 5 — Paridad y beta

Recorrer la tabla de [Lo que se porta](#lo-que-se-porta) lado a lado con la app
de Tauri. Sale como prerelease (`x.y.0-beta.n`) por el canal de desarrollo, se
usa al menos una semana, y después como versión pública. Recién entonces se
borran `src/`, Vite, React y `src-tauri`, y se actualizan `AGENTS.md`,
`DESIGN.md`, el README y el skill.

### Fase 6 — Android

Decidir con un teléfono en la mano: egui en Android sobre el mismo núcleo, o
el webview sólo para el teléfono por un tiempo. `docs/android.md` dice qué
medir.

### Fase 7 — El último tramo

PGO, `x86-64-v2`, tamaño del binario, el asignador, y una pasada con `puffin`
por cada pantalla buscando el cuadro más caro. Cada cambio se queda sólo si
mide ganancia.

## Lo que cambia en las reglas del repo

- **Regla 1** se cumple por construcción: no hay webview.
- **Regla 5:** el texto vive en `i18n/strings.toml`, y falta de un idioma no
  compila.
- **Regla 6:** `tauri.conf.json` desaparece en la Fase 5. La versión pasa a
  vivir en `package.json` (que se queda para los scripts y para star),
  `Cargo.toml` y `Cargo.lock`; `bun run version` y star se actualizan en el
  mismo PR.
- **La puerta de las herramientas de desarrollo** pasa a ser sólo
  `cfg(debug_assertions)`.
- **Las trampas del webview dejan de aplicar** cuando se borre: el
  `-webkit-backdrop-filter`, la CSP, el `rid` del updater en la tabla del
  webview, la clave de React. Se quitan de `AGENTS.md` en la Fase 5, no antes.
- **Las trampas del backend siguen todas**: el audio, la sesión que no se
  revive, el watchdog del player, las claves negadas, Soloist, el DJ.

## Riesgos

| Riesgo | Cómo se cubre |
|---|---|
| egui no llega al aspecto de `DESIGN.md` | la Fase 1 pinta el vidrio, los resortes y la barra antes de portar nada más, y el dueño los ve |
| La actualización de Tauri a nativa falla y deja gente atrás | misma llave, mismo manifiesto, mismo `UpgradeCode`; se prueba en la Fase 4 con una instalación real antes de publicar |
| Dos interfaces durante meses se desincronizan | las dos leen el mismo `star-core`; una función nueva se escribe en el núcleo una vez |
| Drivers gráficos viejos | `wgpu` con DirectX 12 y, si falla, un respaldo por software (WARP) medido en la Fase 1 |
| Accesibilidad peor que la del navegador | AccessKit, y una pasada con Narrador por pantalla en la Fase 5 |
| Texto complejo (árabe, CJK) en letras y nombres | fuentes del sistema cargadas a demanda; letras en coreano y japonés en la lista de paridad |

## Lo que no se hace

- No se copia código ni aspecto de Spotifast. Se toma la técnica, no la
  interfaz: es otra app con otro diseño.
- No se mueve el audio. Ya está donde tiene que estar.
- No se borra el webview hasta que la nativa salió como versión pública.
- No se prometen cifras en la landing ni en las notas que no salieron de una
  release medida.
