# Changelog

El formato sigue [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) y
Star Music usa [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and Star Music adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> [!NOTE]
> **0.3.0 es el primer build que alguien pudo descargar.** 0.1.0 y 0.2.0 solo
> existieron en la máquina donde se construyó.
>
> **0.3.0 is the first build anyone could download.** 0.1.0 and 0.2.0 existed only
> on the machine where Star Music was built.
>
> **0.1.0 y 0.2.0 se reconstruyeron a partir de las fechas de los archivos**, no
> de un registro: Star Music se construyó de una sola sentada y hasta 0.3.0 no tenía
> control de versiones. Son exactos sobre *qué existía*; *qué versión lo introdujo*
> es una inferencia. Desde 0.3.0 hay repositorio y etiqueta, así que `git log`
> reemplaza esa inferencia por un dato.
>
> **0.1.0 and 0.2.0 were reconstructed from file timestamps**, not from a record.
> They are exact about what existed; which version introduced it is an inference.
> From 0.3.0 there is a repository and a tag, so `git log` replaces the inference
> with a fact.
>
> La app muestra estos mismos changelogs dentro de Ajustes → Diagnóstico, en el
> idioma que el usuario eligió. The app shows these same notes inside
> Settings → Diagnostics, in whichever language the user picked.

---

## [Sin publicar]

### New / Nuevo

- **La búsqueda se puede filtrar.** Los resultados traen ahora canciones, artistas, álbumes y playlists, con pastillas para ver sólo lo que buscas. Cada artista, álbum o playlist se abre en su propia pantalla. Si buscas un artista, aparece primero con sus canciones; en cualquier otra búsqueda van primero las canciones y después las playlists. / **Search can be filtered.** Results now bring songs, artists, albums and playlists, with pills to show only what you are after. Every artist, album or playlist opens on its own page. Searching for an artist puts them first with their songs; any other search leads with songs, then playlists.

- **Tus búsquedas recientes quedan a mano.** Las últimas 10 canciones que buscaste y reprodujiste aparecen al tocar el buscador vacío. Una búsqueda en la que no reproduces nada no se guarda, y la lista queda sólo en este equipo. / **Your recent searches stay close.** The last 10 songs you searched for and played show up when you open the empty search field. A search where you play nothing is not kept, and the list stays on this computer.

- **Puedes eliminar playlists y cambiarles el nombre con clic derecho.** En el menú de una playlist, "Eliminar playlist" la quita de tu biblioteca después de confirmarlo; en una de otra persona dice "Quitar de tu biblioteca". Y "Editar los detalles" ahora también está al hacer clic derecho en la barra lateral y en Inicio. / **You can delete playlists and rename them with a right-click.** In a playlist's menu, "Delete playlist" takes it out of your library after you confirm; on somebody else's it says "Remove from your library". And "Edit details" is now also there when you right-click in the sidebar and on Home.

- **Puedes elegir el color de la app.** En Ajustes → Personalización, "Color de la app" tiñe el fondo, el vidrio y la luz de atrás con el tono que quieras. El texto se sigue leyendo igual con cualquiera, y "Neutro" vuelve al de siempre. / **You can choose the app's colour.** In Settings → Customisation, "App colour" tints the background, the glass and the light behind it with any hue. Text stays just as readable with any of them, and "Neutral" brings back the usual one.

- **La portada de Me gusta es tuya.** Pulsa la portada de la lista, o ve a Ajustes, y elige uno de seis diseños o una foto tuya. La que viene es un corazón sólido sobre el color principal. Se guarda en este equipo y no cambia nada en tu cuenta. / **The Liked Songs cover is yours.** Press the list's artwork, or go to Settings, and pick one of six designs or a photo of yours. The default is a solid heart on the main colour. It is saved on this computer and changes nothing on your account.

### Fixed / Corregido

- **Desplazarse por una playlist larga ya no redibuja cada fila, y cruzar el borde de arriba tampoco redibuja la app.** En un equipo modesto el trabajo de JavaScript al desplazarse bajó unas catorce veces, y al saltar lejos aparecen primero las canciones a la vista, con el resto marcado como filas en vez de un hueco vacío. Las miniaturas de las filas se piden en 64 px en vez de 300. / **Scrolling a long playlist no longer redraws every row, and crossing its top edge no longer redraws the app.** On a modest computer the JavaScript work of scrolling dropped about fourteen-fold, and after a long jump the songs in view arrive first, with the rest ruled as rows instead of an empty gap. Row thumbnails are fetched at 64px instead of 300.

- **Mover la opacidad de las superficies cuesta mucho menos en equipos modestos.** Donde aplicar la opacidad es lento, la ventana se actualiza cuando la mano se detiene. / **Moving the surface opacity costs far less on modest computers.** Where applying the opacity is slow, the window updates when your hand rests.

- **La app responde mejor mientras suena música, sobre todo en equipos modestos.** Cada medio segundo se redibujaba entera sólo para mover la barra de progreso. / **The app responds better while music plays, above all on modest computers.** It redrew itself whole twice a second just to move the progress bar.

- **Ajustes → Personalización → Apariencia quedó ordenado.** Ya no hay un hueco bajo "Tema", las muestras de color van debajo de su descripción y las portadas de Me gusta caben en una sola fila. / **Settings → Customisation → Appearance is tidy again.** The gap under "Theme" is gone, the colour swatches sit under their description and the Liked Songs covers fit in one row.

- **La lista ya no se corta en seco bajo la barra de arriba.** Con el vidrio por encima del mínimo, al desplazarte las canciones se desvanecen arriba igual que abajo. / **The list no longer ends in a hard cut under the top bar.** With the glass above its minimum, scrolled songs now fade out at the top as they do at the bottom.

- **Los álbumes muestran todas sus canciones, en el orden del disco.** Antes sólo aparecían las que salían al buscar el nombre del álbum. / **Albums show all their songs, in the record's order.** Before, only the ones that came up when searching the album's name appeared.

- **Abrir un artista desde Inicio o desde los resultados ahora lo muestra.** Antes la pantalla no cambiaba. / **Opening an artist from Home or from the results now shows it.** The screen used to stay as it was.

- **"Canciones que te gustan" aparece primero en todos los menús para agregar una canción.** Antes sólo estaba en la barra de reproducción: desde el menú de una canción no había cómo guardarla. / **"Liked Songs" comes first in every menu for adding a song.** It used to be only in the player bar: from a song's own menu there was no way to save it.

- **Guardar una canción en las que te gustan vuelve a funcionar.** El botón contestaba "No se pudo guardar la canción en las que te gustan" porque el pedido salía en un formato que Spotify no acepta. / **Saving a song to Liked Songs works again.** The button answered "Couldn't save the song to Liked Songs" because the request went out in a format Spotify does not accept.

- **La ventana sólo ejecuta el código de la app y sólo carga las imágenes que necesita.** Si alguna vez un texto que viene de afuera —el nombre de una playlist o de alguien en un jam— lograra colarse como código, no podría correr ni mandar datos a ningún lado. No cambia nada de lo que ves. / **The window only runs the app's own code and only loads the images it needs.** If text that comes from outside —the name of a playlist or of someone in a jam— ever managed to slip in as code, it could not run or send data anywhere. Nothing you see changes.

## [0.8.0] - 2026-12-03

### New / Nuevo

- **La música tiene ecualizador.** En Ajustes → Audio, diez bandas de graves a agudos, presets como Bass Boost o Voces, y perfiles propios con el nombre que quieras. Se oye mientras mueves la banda y se guarda en este equipo, así que sigue ahí después de cerrar sesión. Al subir bandas, la app baja el volumen general para que el sonido no se sature. La voz del DJ no pasa por el ecualizador. / **Music has an equalizer.** In Settings → Audio, ten bands from bass to treble, presets like Bass Boost or Vocals, and profiles of your own under any name. You hear it while you move a band, and it is saved on this device, so it stays after you sign out. When you boost bands, the app lowers the overall level so the sound does not clip. The DJ's voice does not go through the equalizer.

- **Puedes mostrar en Discord lo que suena, si lo permites.** En Ajustes → Cuenta → Conexiones, un interruptor abre un permiso que dice qué sale —título, artista, álbum, portada y por dónde va la canción—, a quién —la app de Discord de tu computadora y quien vea tu estado— y cuándo. El estado nombra la canción y el artista, lleva la portada con el ícono de Star Music y un botón a su página, que Discord no te muestra a ti. Viene apagado, nada va a Star Music, y apagarlo borra el estado en el acto. Con la canción en pausa no se muestra nada. Por ahora, sólo en Windows. / **You can show what's playing on Discord, if you allow it.** In Settings → Account → Connections, a switch opens a permission that says what leaves —title, artist, album, cover and how far in the song is—, who gets it —the Discord app on your computer and anyone who sees your status— and when. The status names the song and the artist, carries the cover with the Star Music icon and a button to its page, which Discord does not show to you. It starts off, nothing goes to Star Music, and turning it off clears the status at once. Nothing shows while the song is paused. Windows only, for now.

- **Lo que escuchas puede contar en tu cuenta, si lo permites.** En Ajustes → Cuenta → Conexiones, un interruptor abre un permiso que dice qué sale —cada canción que escuchas más de 30 segundos, desde qué playlist, cuándo empezó y cuánto sonó, con el identificador de este dispositivo—, a quién —tu cuenta de Spotify— y cuándo. Viene apagado y nada va a Star Music. Spotify no publica cómo se reporta una escucha: si deja de aceptarlo, las canciones dejan de contar sin que la app se rompa. / **What you listen to can count on your account, if you allow it.** In Settings → Account → Connections, a switch opens a permission that says what leaves —each song you listen to for more than 30 seconds, which playlist it came from, when it started and how long it played, with this device's identifier—, who gets it —your Spotify account— and when. It starts off and nothing goes to Star Music. Spotify doesn't publish how a listen is reported: if it stops accepting it, songs stop counting without the app breaking.

- **Puedes reproducir una playlist desde la biblioteca.** Con la biblioteca desplegada, cada playlist tiene su botón, y en la que está sonando pausa y reanuda donde ibas, sin tener que abrirla. / **You can play a playlist from the library.** With the library expanded, each playlist has its own button, and on the one that is playing it pauses and resumes where you were, without opening it.

- **Puedes ajustar el ancho de la biblioteca y la cola.** Arrastra su borde interior, o usa las flechas con el borde enfocado. El ancho se recuerda al volver a abrir la app. / **You can resize the library and the queue.** Drag their inner edge, or use the arrow keys with the edge focused. The width is remembered when you open the app again.

- **La app recuerda cómo la dejaste.** El idioma, el modo aleatorio, la repetición, la biblioteca y la cola —abiertas o cerradas, y su ancho— siguen igual después de reiniciar, y también después de cerrar sesión. La ventana vuelve con su tamaño, en su monitor y maximizada si lo estaba; si esa pantalla ya no está, aparece en una que sí. / **The app remembers how you left it.** Language, shuffle, repeat, the library and the queue —open or closed, and their width— stay the same after a restart, and after signing out too. The window comes back at its size, on its monitor and maximized if it was; if that screen is gone, it shows up on one that is there.

### Fixed / Corregido

- **Elegir una canción conserva el ciclo aleatorio de la playlist.** La canción elegida suena y las pendientes mantienen su orden; lo ya escuchado no vuelve a mezclarse salvo que lo elijas. / **Choosing a song preserves the playlist's shuffle cycle.** The selected song plays and pending tracks keep their order; songs already heard are not shuffled back in unless explicitly selected.

- **Los accesos de Inicio se esmerilan como el resto de las tarjetas.** Con la opacidad de las superficies subida, la imagen de fondo se veía nítida a través de ellos mientras "Tu semana" y las listas sí la difuminaban. / **Home's shortcuts frost like the rest of the cards.** With the surfaces' opacity turned up, the background picture showed sharp through them while "Your week" and the song lists blurred it.

- **Los controles de arriba de una playlist se ven sobre cualquier imagen.** Aleatorio, los tres puntos, la búsqueda y el orden llevan ahora el mismo vidrio esmerilado que la lista de canciones; antes quedaban sueltos sobre el fondo, o en el caso de aleatorio, como un hueco oscuro. / **The controls above a playlist show over any picture.** Shuffle, the three dots, search and the order now wear the same frosted glass as the song list; they used to sit bare on the background, or in shuffle's case, as a dark hole.

- **Los controles deslizantes siguen al cursor exacto.** Al hacer clic o arrastrar, el pulgar del volumen y de los controles de Ajustes quedaba unos píxeles corrido. / **Sliders follow the pointer exactly.** Clicking or dragging left the thumb of the volume and of the sliders in Settings a few pixels off.

- **Espacio pausa y reanuda aunque acabes de hacer clic en una canción.** La fila de la canción se quedaba con la tecla y la volvía a poner desde el principio. Enter sigue reproduciendo la canción enfocada. / **Space pauses and resumes even right after clicking a song.** The song's row kept the key and started the song over. Enter still plays the focused song.

- **Escape ya no cierra la biblioteca ni la cola.** Sólo cierra Ajustes; los paneles que dejaste abiertos se quedan como están. / **Escape no longer closes the library or the queue.** It only closes Settings; the panels you left open stay as they are.

- **El ícono de silenciado usa tu color de acento.** / **The mute icon uses your accent colour.**

- **Dos ajustes guardados a la vez ya no se pisan.** Cambiar el volumen y otra preferencia al mismo tiempo podía perder uno de los dos. / **Two settings saved at once no longer overwrite each other.** Changing the volume and another preference at the same time could lose one of them.

- **Desde una beta, la release final se ofrece como actualización y no como volver atrás.** La comparación de versiones leía `0.7.0-beta.5` como más nueva que `0.7.0`, así que Ajustes decía «Volver a la 0.7.0» a quien estaba avanzando hacia ella. Ahora una beta es anterior a su release, y el botón dice «Actualizar». / **From a beta, the final release is offered as an update, not as going back.** The version comparison read `0.7.0-beta.5` as newer than `0.7.0`, so Settings said "Go back to 0.7.0" to someone moving toward it. A beta now comes before its release, and the button says "Update".

## [0.8.0-beta.1] - 2026-12-03

### New / Nuevo

- **La música tiene ecualizador.** En Ajustes → Audio, diez bandas de graves a agudos, presets como Bass Boost o Voces, y perfiles propios con el nombre que quieras. Se oye mientras mueves la banda y se guarda en este equipo, así que sigue ahí después de cerrar sesión. Al subir bandas, la app baja el volumen general para que el sonido no se sature. La voz del DJ no pasa por el ecualizador. / **Music has an equalizer.** In Settings → Audio, ten bands from bass to treble, presets like Bass Boost or Vocals, and profiles of your own under any name. You hear it while you move a band, and it is saved on this device, so it stays after you sign out. When you boost bands, the app lowers the overall level so the sound does not clip. The DJ's voice does not go through the equalizer.

- **Puedes mostrar en Discord lo que suena, si lo permites.** En Ajustes → Cuenta → Conexiones, un interruptor abre un permiso que dice qué sale —título, artista, álbum, portada y por dónde va la canción—, a quién —la app de Discord de tu computadora y quien vea tu estado— y cuándo. El estado nombra la canción y el artista, lleva la portada con el ícono de Star Music y un botón a su página, que Discord no te muestra a ti. Viene apagado, nada va a Star Music, y apagarlo borra el estado en el acto. Con la canción en pausa no se muestra nada. Por ahora, sólo en Windows. / **You can show what's playing on Discord, if you allow it.** In Settings → Account → Connections, a switch opens a permission that says what leaves —title, artist, album, cover and how far in the song is—, who gets it —the Discord app on your computer and anyone who sees your status— and when. The status names the song and the artist, carries the cover with the Star Music icon and a button to its page, which Discord does not show to you. It starts off, nothing goes to Star Music, and turning it off clears the status at once. Nothing shows while the song is paused. Windows only, for now.

- **Lo que escuchas puede contar en tu cuenta, si lo permites.** En Ajustes → Cuenta → Conexiones, un interruptor abre un permiso que dice qué sale —cada canción que escuchas más de 30 segundos, desde qué playlist, cuándo empezó y cuánto sonó, con el identificador de este dispositivo—, a quién —tu cuenta de Spotify— y cuándo. Viene apagado y nada va a Star Music. Spotify no publica cómo se reporta una escucha: si deja de aceptarlo, las canciones dejan de contar sin que la app se rompa. / **What you listen to can count on your account, if you allow it.** In Settings → Account → Connections, a switch opens a permission that says what leaves —each song you listen to for more than 30 seconds, which playlist it came from, when it started and how long it played, with this device's identifier—, who gets it —your Spotify account— and when. It starts off and nothing goes to Star Music. Spotify doesn't publish how a listen is reported: if it stops accepting it, songs stop counting without the app breaking.

- **Puedes reproducir una playlist desde la biblioteca.** Con la biblioteca desplegada, cada playlist tiene su botón, y en la que está sonando pausa y reanuda donde ibas, sin tener que abrirla. / **You can play a playlist from the library.** With the library expanded, each playlist has its own button, and on the one that is playing it pauses and resumes where you were, without opening it.

- **Puedes ajustar el ancho de la biblioteca y la cola.** Arrastra su borde interior, o usa las flechas con el borde enfocado. El ancho se recuerda al volver a abrir la app. / **You can resize the library and the queue.** Drag their inner edge, or use the arrow keys with the edge focused. The width is remembered when you open the app again.

- **La app recuerda cómo la dejaste.** El idioma, el modo aleatorio, la repetición, la biblioteca y la cola —abiertas o cerradas, y su ancho— siguen igual después de reiniciar, y también después de cerrar sesión. La ventana vuelve con su tamaño, en su monitor y maximizada si lo estaba; si esa pantalla ya no está, aparece en una que sí. / **The app remembers how you left it.** Language, shuffle, repeat, the library and the queue —open or closed, and their width— stay the same after a restart, and after signing out too. The window comes back at its size, on its monitor and maximized if it was; if that screen is gone, it shows up on one that is there.

### Fixed / Corregido

- **Elegir una canción conserva el ciclo aleatorio de la playlist.** La canción elegida suena y las pendientes mantienen su orden; lo ya escuchado no vuelve a mezclarse salvo que lo elijas. / **Choosing a song preserves the playlist's shuffle cycle.** The selected song plays and pending tracks keep their order; songs already heard are not shuffled back in unless explicitly selected.

- **Los accesos de Inicio se esmerilan como el resto de las tarjetas.** Con la opacidad de las superficies subida, la imagen de fondo se veía nítida a través de ellos mientras "Tu semana" y las listas sí la difuminaban. / **Home's shortcuts frost like the rest of the cards.** With the surfaces' opacity turned up, the background picture showed sharp through them while "Your week" and the song lists blurred it.

- **Los controles de arriba de una playlist se ven sobre cualquier imagen.** Aleatorio, los tres puntos, la búsqueda y el orden llevan ahora el mismo vidrio esmerilado que la lista de canciones; antes quedaban sueltos sobre el fondo, o en el caso de aleatorio, como un hueco oscuro. / **The controls above a playlist show over any picture.** Shuffle, the three dots, search and the order now wear the same frosted glass as the song list; they used to sit bare on the background, or in shuffle's case, as a dark hole.

- **Los controles deslizantes siguen al cursor exacto.** Al hacer clic o arrastrar, el pulgar del volumen y de los controles de Ajustes quedaba unos píxeles corrido. / **Sliders follow the pointer exactly.** Clicking or dragging left the thumb of the volume and of the sliders in Settings a few pixels off.

- **Espacio pausa y reanuda aunque acabes de hacer clic en una canción.** La fila de la canción se quedaba con la tecla y la volvía a poner desde el principio. Enter sigue reproduciendo la canción enfocada. / **Space pauses and resumes even right after clicking a song.** The song's row kept the key and started the song over. Enter still plays the focused song.

- **Escape ya no cierra la biblioteca ni la cola.** Sólo cierra Ajustes; los paneles que dejaste abiertos se quedan como están. / **Escape no longer closes the library or the queue.** It only closes Settings; the panels you left open stay as they are.

- **El ícono de silenciado usa tu color de acento.** / **The mute icon uses your accent colour.**

- **Dos ajustes guardados a la vez ya no se pisan.** Cambiar el volumen y otra preferencia al mismo tiempo podía perder uno de los dos. / **Two settings saved at once no longer overwrite each other.** Changing the volume and another preference at the same time could lose one of them.

- **Desde una beta, la release final se ofrece como actualización y no como volver atrás.** La comparación de versiones leía `0.7.0-beta.5` como más nueva que `0.7.0`, así que Ajustes decía «Volver a la 0.7.0» a quien estaba avanzando hacia ella. Ahora una beta es anterior a su release, y el botón dice «Actualizar». / **From a beta, the final release is offered as an update, not as going back.** The version comparison read `0.7.0-beta.5` as newer than `0.7.0`, so Settings said "Go back to 0.7.0" to someone moving toward it. A beta now comes before its release, and the button says "Update".

## [0.7.0] - 2026-11-21

### New / Nuevo

- **Puedes agregar la canción que suena a una playlist desde el reproductor.** Un botón junto al nombre de la canción abre la lista de tus playlists —con buscador—, "Nueva playlist" y "Canciones que te gustan"; las playlists archivadas quedan al final. / You can add the playing song to a playlist from the player. A button next to the song's name opens your playlists —searchable—, "New playlist" and "Liked Songs"; archived playlists come last.
- **Las cuentas a las que Spotify les niega el audio ya pueden escuchar.** A algunas cuentas Premium Spotify les niega las claves de audio, y Star Music no podía sonar para ellas. Ahora la app lo detecta al entrar y ofrece Spotify Soloist en tres pasos: descargar la versión oficial, pegar tu clave personal —que se guarda en el Administrador de credenciales de Windows— y emparejar una vez desde el teléfono. Las cuentas que suenan normal no ven nada de esto. Por ahora, con Soloist el DJ suena como una lista, sin su voz. / Accounts Spotify refuses audio to can listen now. Some Premium accounts get every audio key refused, and Star Music could not play for them. The app now notices at sign-in and offers Spotify Soloist in three steps: download the official build, paste your personal key —kept in the Windows Credential Manager— and pair once from your phone. Accounts that play normally see none of this. For now, under Soloist the DJ plays as a list, without its voice.
- **Se puede volver a buscar actualizaciones aunque haya una ofrecida.** Un botón al lado del de instalar, en Ajustes → General, vuelve a preguntar. La oferta queda en pantalla hasta que llega la respuesta, y no se borra si falla la red. / You can check for updates again while one is offered: a button next to the install button, in Settings → General, asks again. The offer stays on screen until the answer arrives, and a dropped network does not wipe it.
- **La identidad de la app empieza de cero.** Esta versión tiene un instalador, un dispositivo y un relay de reportes propios, así que se instala aparte de cualquier build anterior y hay que volver a iniciar sesión. / The app's identity starts fresh. This version has its own installer, device and report relay, so it installs beside any earlier build and you have to sign in again.
- **Puedes fijar y archivar playlists, sólo en tu equipo.** Las fijadas suben al principio de la biblioteca y las archivadas se esconden al final, sin tocar tu cuenta. / You can pin and archive playlists, on this computer only. Pinned ones rise to the top of the library and archived ones sink to the bottom, without touching your account.
- **La landing acredita a Starless.** El pie de página dice "Un proyecto de Starless · software libre" y los enlaces de descarga siempre llevan a la última release. / The landing credits Starless. The footer reads "A Starless project · open source" and the download links always lead to the latest release.

### Fixed / Corregido

- **La app ofrecía la 0.5.5 cuando ya había salido la 0.6.0.** Comprobaba una sola vez al arrancar, y como Star Music vive en la bandeja esa respuesta quedaba en pantalla durante días: quien venía de la prerelease tenía que instalar la 0.5.5 para recién ver la 0.6.0. Ahora vuelve a preguntar al abrir Ajustes y, sola, cada seis horas. / The app offered 0.5.5 after 0.6.0 was out. It checked once at launch, and since Star Music lives in the tray that answer stayed on screen for days: someone coming from the prerelease had to install 0.5.5 before being offered 0.6.0. It now asks again when Settings opens and, on its own, every six hours.
- **Apagar el modo aleatorio devuelve el orden de la playlist.** Antes el orden mezclado se quedaba, así que el interruptor no tenía un apagado de verdad. Ahora la canción que suena sigue sonando en su lugar, y lo que agregaste a la cola mientras estaba mezclado queda justo después. / Turning shuffle off brings the playlist's order back. The shuffled order used to stay, so the switch had no real off. The song that is playing keeps playing at its place, and what you queued while shuffled stays right after it.
- **Abrir otra playlist ya no vacía la cola.** La cola cambia sólo cuando pones algo a sonar, así que mirar otra lista ya no deja a la canción que suena sin nada detrás. / Opening another playlist no longer empties the queue. The queue changes only when you play something, so looking at another list no longer leaves the playing song with nothing behind it.
- **El botón de modo aleatorio se ve sobre una imagen de fondo clara.** Estaba suelto sobre la imagen y casi desaparecía con el vidrio bajo; ahora lleva el material de los menús. / The shuffle button is visible over a bright background picture. It sat bare on the picture and nearly vanished with the glass turned low; it now carries the menu material.
- **La fila de la cola ya no reserva el lugar de los tres puntos.** Aparecen, y el contenido se mueve para dejarles sitio, sólo al pasar el mouse o con el foco. / A queue row no longer reserves room for the three dots. They appear, and the content slides to make room, only on hover or focus.
- **El borde inferior del contenido vuelve a difuminarse.** Se veía un corte seco bajo la lista; ahora el fundido se mantiene dentro de la columna y tiene un piso opaco, con una prueba que lo vigila. / The content's bottom edge fades again. A hard cut showed under the list; the fade now stays inside the column and has an opaque floor, with a test guarding it.
- **Abrir y cerrar paneles y menús usa un solo reloj.** Todos comparten las mismas duraciones y curvas, así que ya no se sienten a ritmos distintos. / Opening and closing panels and menus use one clock. They all share the same durations and curves, so they no longer feel out of step.
- **El número de pista se esconde detrás del indicador de reproducción.** / The track number hides behind the playing indicator.

## [0.7.0-beta.5] - 2026-11-21

### New / Nuevo

- **Puedes agregar la canción que suena a una playlist desde el reproductor.** Un botón junto al nombre de la canción abre la lista de tus playlists —con buscador—, "Nueva playlist" y "Canciones que te gustan"; las playlists archivadas quedan al final. / You can add the playing song to a playlist from the player. A button next to the song's name opens your playlists —searchable—, "New playlist" and "Liked Songs"; archived playlists come last.
- **Las cuentas a las que Spotify les niega el audio ya pueden escuchar.** A algunas cuentas Premium Spotify les niega las claves de audio, y Star Music no podía sonar para ellas. Ahora la app lo detecta al entrar y ofrece Spotify Soloist en tres pasos: descargar la versión oficial, pegar tu clave personal —que se guarda en el Administrador de credenciales de Windows— y emparejar una vez desde el teléfono. Las cuentas que suenan normal no ven nada de esto. Por ahora, con Soloist el DJ suena como una lista, sin su voz. / Accounts Spotify refuses audio to can listen now. Some Premium accounts get every audio key refused, and Star Music could not play for them. The app now notices at sign-in and offers Spotify Soloist in three steps: download the official build, paste your personal key —kept in the Windows Credential Manager— and pair once from your phone. Accounts that play normally see none of this. For now, under Soloist the DJ plays as a list, without its voice.
- **Se puede volver a buscar actualizaciones aunque haya una ofrecida.** Un botón al lado del de instalar, en Ajustes → General, vuelve a preguntar. La oferta queda en pantalla hasta que llega la respuesta, y no se borra si falla la red. / You can check for updates again while one is offered: a button next to the install button, in Settings → General, asks again. The offer stays on screen until the answer arrives, and a dropped network does not wipe it.
- **La identidad de la app empieza de cero.** Esta versión tiene un instalador, un dispositivo y un relay de reportes propios, así que se instala aparte de cualquier build anterior y hay que volver a iniciar sesión. / The app's identity starts fresh. This version has its own installer, device and report relay, so it installs beside any earlier build and you have to sign in again.
- **Puedes fijar y archivar playlists, sólo en tu equipo.** Las fijadas suben al principio de la biblioteca y las archivadas se esconden al final, sin tocar tu cuenta. / You can pin and archive playlists, on this computer only. Pinned ones rise to the top of the library and archived ones sink to the bottom, without touching your account.
- **La landing acredita a Starless.** El pie de página dice "Un proyecto de Starless · software libre" y los enlaces de descarga siempre llevan a la última release. / The landing credits Starless. The footer reads "A Starless project · open source" and the download links always lead to the latest release.

### Fixed / Corregido

- **La app ofrecía la 0.5.5 cuando ya había salido la 0.6.0.** Comprobaba una sola vez al arrancar, y como Star Music vive en la bandeja esa respuesta quedaba en pantalla durante días: quien venía de la prerelease tenía que instalar la 0.5.5 para recién ver la 0.6.0. Ahora vuelve a preguntar al abrir Ajustes y, sola, cada seis horas. / The app offered 0.5.5 after 0.6.0 was out. It checked once at launch, and since Star Music lives in the tray that answer stayed on screen for days: someone coming from the prerelease had to install 0.5.5 before being offered 0.6.0. It now asks again when Settings opens and, on its own, every six hours.
- **Apagar el modo aleatorio devuelve el orden de la playlist.** Antes el orden mezclado se quedaba, así que el interruptor no tenía un apagado de verdad. Ahora la canción que suena sigue sonando en su lugar, y lo que agregaste a la cola mientras estaba mezclado queda justo después. / Turning shuffle off brings the playlist's order back. The shuffled order used to stay, so the switch had no real off. The song that is playing keeps playing at its place, and what you queued while shuffled stays right after it.
- **Abrir otra playlist ya no vacía la cola.** La cola cambia sólo cuando pones algo a sonar, así que mirar otra lista ya no deja a la canción que suena sin nada detrás. / Opening another playlist no longer empties the queue. The queue changes only when you play something, so looking at another list no longer leaves the playing song with nothing behind it.
- **El botón de modo aleatorio se ve sobre una imagen de fondo clara.** Estaba suelto sobre la imagen y casi desaparecía con el vidrio bajo; ahora lleva el material de los menús. / The shuffle button is visible over a bright background picture. It sat bare on the picture and nearly vanished with the glass turned low; it now carries the menu material.
- **La fila de la cola ya no reserva el lugar de los tres puntos.** Aparecen, y el contenido se mueve para dejarles sitio, sólo al pasar el mouse o con el foco. / A queue row no longer reserves room for the three dots. They appear, and the content slides to make room, only on hover or focus.
- **El borde inferior del contenido vuelve a difuminarse.** Se veía un corte seco bajo la lista; ahora el fundido se mantiene dentro de la columna y tiene un piso opaco, con una prueba que lo vigila. / The content's bottom edge fades again. A hard cut showed under the list; the fade now stays inside the column and has an opaque floor, with a test guarding it.
- **Abrir y cerrar paneles y menús usa un solo reloj.** Todos comparten las mismas duraciones y curvas, así que ya no se sienten a ritmos distintos. / Opening and closing panels and menus use one clock. They all share the same durations and curves, so they no longer feel out of step.
- **El número de pista se esconde detrás del indicador de reproducción.** / The track number hides behind the playing indicator.

## [0.7.0-beta.4] - 2026-11-11

### New / Nuevo

- **Las cuentas a las que Spotify les niega el audio ya pueden escuchar.** A algunas cuentas Premium Spotify les niega las claves de audio, y Star Music no podía sonar para ellas. Ahora la app lo detecta al entrar y ofrece Spotify Soloist en tres pasos: descargar la versión oficial, pegar tu clave personal —que se guarda en el Administrador de credenciales de Windows— y emparejar una vez desde el teléfono. Las cuentas que suenan normal no ven nada de esto. Por ahora, con Soloist el DJ suena como una lista, sin su voz. / Accounts Spotify refuses audio to can listen now. Some Premium accounts get every audio key refused, and Star Music could not play for them. The app now notices at sign-in and offers Spotify Soloist in three steps: download the official build, paste your personal key —kept in the Windows Credential Manager— and pair once from your phone. Accounts that play normally see none of this. For now, under Soloist the DJ plays as a list, without its voice.
- **Se puede volver a buscar actualizaciones aunque haya una ofrecida.** Un botón al lado del de instalar, en Ajustes → General, vuelve a preguntar. La oferta queda en pantalla hasta que llega la respuesta, y no se borra si falla la red. / You can check for updates again while one is offered: a button next to the install button, in Settings → General, asks again. The offer stays on screen until the answer arrives, and a dropped network does not wipe it.

### Fixed / Corregido

- **La app ofrecía la 0.5.5 cuando ya había salido la 0.6.0.** Comprobaba una sola vez al arrancar, y como Star Music vive en la bandeja esa respuesta quedaba en pantalla durante días: quien venía de la prerelease tenía que instalar la 0.5.5 para recién ver la 0.6.0. Ahora vuelve a preguntar al abrir Ajustes y, sola, cada seis horas. / The app offered 0.5.5 after 0.6.0 was out. It checked once at launch, and since Star Music lives in the tray that answer stayed on screen for days: someone coming from the prerelease had to install 0.5.5 before being offered 0.6.0. It now asks again when Settings opens and, on its own, every six hours.
- **Apagar el modo aleatorio devuelve el orden de la playlist.** Antes el orden mezclado se quedaba, así que el interruptor no tenía un apagado de verdad. Ahora la canción que suena sigue sonando en su lugar, y lo que agregaste a la cola mientras estaba mezclado queda justo después. / Turning shuffle off brings the playlist's order back. The shuffled order used to stay, so the switch had no real off. The song that is playing keeps playing at its place, and what you queued while shuffled stays right after it.
- **Abrir otra playlist ya no vacía la cola.** La cola cambia sólo cuando pones algo a sonar, así que mirar otra lista ya no deja a la canción que suena sin nada detrás. / Opening another playlist no longer empties the queue. The queue changes only when you play something, so looking at another list no longer leaves the playing song with nothing behind it.
- **El botón de modo aleatorio se ve sobre una imagen de fondo clara.** Estaba suelto sobre la imagen y casi desaparecía con el vidrio bajo; ahora lleva el material de los menús. / The shuffle button is visible over a bright background picture. It sat bare on the picture and nearly vanished with the glass turned low; it now carries the menu material.

## [0.7.0-beta.3] - 2026-11-11

### New / Nuevo

- **Las cuentas a las que Spotify les niega el audio ya pueden escuchar.** A algunas cuentas Premium Spotify les niega las claves de audio, y Star Music no podía sonar para ellas. Ahora la app lo detecta al entrar y ofrece Spotify Soloist en tres pasos: descargar la versión oficial, pegar tu clave personal —que se guarda en el Administrador de credenciales de Windows— y emparejar una vez desde el teléfono. Las cuentas que suenan normal no ven nada de esto. Por ahora, con Soloist el DJ suena como una lista, sin su voz. / Accounts Spotify refuses audio to can listen now. Some Premium accounts get every audio key refused, and Star Music could not play for them. The app now notices at sign-in and offers Spotify Soloist in three steps: download the official build, paste your personal key —kept in the Windows Credential Manager— and pair once from your phone. Accounts that play normally see none of this. For now, under Soloist the DJ plays as a list, without its voice.
- **Se puede volver a buscar actualizaciones aunque haya una ofrecida.** Un botón al lado del de instalar, en Ajustes → General, vuelve a preguntar. La oferta queda en pantalla hasta que llega la respuesta, y no se borra si falla la red. / You can check for updates again while one is offered: a button next to the install button, in Settings → General, asks again. The offer stays on screen until the answer arrives, and a dropped network does not wipe it.

### Fixed / Corregido

- **La app ofrecía la 0.5.5 cuando ya había salido la 0.6.0.** Comprobaba una sola vez al arrancar, y como Star Music vive en la bandeja esa respuesta quedaba en pantalla durante días: quien venía de la prerelease tenía que instalar la 0.5.5 para recién ver la 0.6.0. Ahora vuelve a preguntar al abrir Ajustes y, sola, cada seis horas. / The app offered 0.5.5 after 0.6.0 was out. It checked once at launch, and since Star Music lives in the tray that answer stayed on screen for days: someone coming from the prerelease had to install 0.5.5 before being offered 0.6.0. It now asks again when Settings opens and, on its own, every six hours.
- **Apagar el modo aleatorio devuelve el orden de la playlist.** Antes el orden mezclado se quedaba, así que el interruptor no tenía un apagado de verdad. Ahora la canción que suena sigue sonando en su lugar, y lo que agregaste a la cola mientras estaba mezclado queda justo después. / Turning shuffle off brings the playlist's order back. The shuffled order used to stay, so the switch had no real off. The song that is playing keeps playing at its place, and what you queued while shuffled stays right after it.
- **Abrir otra playlist ya no vacía la cola.** La cola cambia sólo cuando pones algo a sonar, así que mirar otra lista ya no deja a la canción que suena sin nada detrás. / Opening another playlist no longer empties the queue. The queue changes only when you play something, so looking at another list no longer leaves the playing song with nothing behind it.
- **El botón de modo aleatorio se ve sobre una imagen de fondo clara.** Estaba suelto sobre la imagen y casi desaparecía con el vidrio bajo; ahora lleva el material de los menús. / The shuffle button is visible over a bright background picture. It sat bare on the picture and nearly vanished with the glass turned low; it now carries the menu material.

## [0.7.0-beta.2] - 2026-11-11

### New / Nuevo

- **Las cuentas a las que Spotify les niega el audio ya pueden escuchar.** A algunas cuentas Premium Spotify les niega las claves de audio, y Star Music no podía sonar para ellas. Ahora la app lo detecta al entrar y ofrece Spotify Soloist en tres pasos: descargar la versión oficial, pegar tu clave personal —que se guarda en el Administrador de credenciales de Windows— y emparejar una vez desde el teléfono. Las cuentas que suenan normal no ven nada de esto. Por ahora, con Soloist el DJ suena como una lista, sin su voz. / Accounts Spotify refuses audio to can listen now. Some Premium accounts get every audio key refused, and Star Music could not play for them. The app now notices at sign-in and offers Spotify Soloist in three steps: download the official build, paste your personal key —kept in the Windows Credential Manager— and pair once from your phone. Accounts that play normally see none of this. For now, under Soloist the DJ plays as a list, without its voice.
- **Se puede volver a buscar actualizaciones aunque haya una ofrecida.** Un botón al lado del de instalar, en Ajustes → General, vuelve a preguntar. La oferta queda en pantalla hasta que llega la respuesta, y no se borra si falla la red. / You can check for updates again while one is offered: a button next to the install button, in Settings → General, asks again. The offer stays on screen until the answer arrives, and a dropped network does not wipe it.

### Fixed / Corregido

- **La app ofrecía la 0.5.5 cuando ya había salido la 0.6.0.** Comprobaba una sola vez al arrancar, y como Star Music vive en la bandeja esa respuesta quedaba en pantalla durante días: quien venía de la prerelease tenía que instalar la 0.5.5 para recién ver la 0.6.0. Ahora vuelve a preguntar al abrir Ajustes y, sola, cada seis horas. / The app offered 0.5.5 after 0.6.0 was out. It checked once at launch, and since Star Music lives in the tray that answer stayed on screen for days: someone coming from the prerelease had to install 0.5.5 before being offered 0.6.0. It now asks again when Settings opens and, on its own, every six hours.
- **Apagar el modo aleatorio devuelve el orden de la playlist.** Antes el orden mezclado se quedaba, así que el interruptor no tenía un apagado de verdad. Ahora la canción que suena sigue sonando en su lugar, y lo que agregaste a la cola mientras estaba mezclado queda justo después. / Turning shuffle off brings the playlist's order back. The shuffled order used to stay, so the switch had no real off. The song that is playing keeps playing at its place, and what you queued while shuffled stays right after it.
- **Abrir otra playlist ya no vacía la cola.** La cola cambia sólo cuando pones algo a sonar, así que mirar otra lista ya no deja a la canción que suena sin nada detrás. / Opening another playlist no longer empties the queue. The queue changes only when you play something, so looking at another list no longer leaves the playing song with nothing behind it.
- **El botón de modo aleatorio se ve sobre una imagen de fondo clara.** Estaba suelto sobre la imagen y casi desaparecía con el vidrio bajo; ahora lleva el material de los menús. / The shuffle button is visible over a bright background picture. It sat bare on the picture and nearly vanished with the glass turned low; it now carries the menu material.

## [0.7.0-beta.1] - 2026-11-11

### New / Nuevo

- **Las cuentas a las que Spotify les niega el audio ya pueden escuchar.** A algunas cuentas Premium Spotify les niega las claves de audio, y Star Music no podía sonar para ellas. Ahora la app lo detecta al entrar y ofrece Spotify Soloist en tres pasos: descargar la versión oficial, pegar tu clave personal —que se guarda en el Administrador de credenciales de Windows— y emparejar una vez desde el teléfono. Las cuentas que suenan normal no ven nada de esto. Por ahora, con Soloist el DJ suena como una lista, sin su voz. / Accounts Spotify refuses audio to can listen now. Some Premium accounts get every audio key refused, and Star Music could not play for them. The app now notices at sign-in and offers Spotify Soloist in three steps: download the official build, paste your personal key —kept in the Windows Credential Manager— and pair once from your phone. Accounts that play normally see none of this. For now, under Soloist the DJ plays as a list, without its voice.
- **Se puede volver a buscar actualizaciones aunque haya una ofrecida.** Un botón al lado del de instalar, en Ajustes → General, vuelve a preguntar. La oferta queda en pantalla hasta que llega la respuesta, y no se borra si falla la red. / You can check for updates again while one is offered: a button next to the install button, in Settings → General, asks again. The offer stays on screen until the answer arrives, and a dropped network does not wipe it.

### Fixed / Corregido

- **La app ofrecía la 0.5.5 cuando ya había salido la 0.6.0.** Comprobaba una sola vez al arrancar, y como Star Music vive en la bandeja esa respuesta quedaba en pantalla durante días: quien venía de la prerelease tenía que instalar la 0.5.5 para recién ver la 0.6.0. Ahora vuelve a preguntar al abrir Ajustes y, sola, cada seis horas. / The app offered 0.5.5 after 0.6.0 was out. It checked once at launch, and since Star Music lives in the tray that answer stayed on screen for days: someone coming from the prerelease had to install 0.5.5 before being offered 0.6.0. It now asks again when Settings opens and, on its own, every six hours.
- **Apagar el modo aleatorio devuelve el orden de la playlist.** Antes el orden mezclado se quedaba, así que el interruptor no tenía un apagado de verdad. Ahora la canción que suena sigue sonando en su lugar, y lo que agregaste a la cola mientras estaba mezclado queda justo después. / Turning shuffle off brings the playlist's order back. The shuffled order used to stay, so the switch had no real off. The song that is playing keeps playing at its place, and what you queued while shuffled stays right after it.
- **Abrir otra playlist ya no vacía la cola.** La cola cambia sólo cuando pones algo a sonar, así que mirar otra lista ya no deja a la canción que suena sin nada detrás. / Opening another playlist no longer empties the queue. The queue changes only when you play something, so looking at another list no longer leaves the playing song with nothing behind it.
- **El botón de modo aleatorio se ve sobre una imagen de fondo clara.** Estaba suelto sobre la imagen y casi desaparecía con el vidrio bajo; ahora lleva el material de los menús. / The shuffle button is visible over a bright background picture. It sat bare on the picture and nearly vanished with the glass turned low; it now carries the menu material.

## [0.6.0] — 2026-11-05 · prerelease

### New / Nuevo

- **El botón de reproducir se viste a tu gusto.** En Ajustes → Personalización, debajo del color principal: hueso, tu color principal, el color de la portada que suena —que cambia con cada canción— o vidrio esmerilado con tu color brillando debajo, una luz que se corre hacia donde está el mouse. / The play button has four looks in Settings → Customisation, under the main colour: bone, your main colour, the playing cover's colour, which changes with every song, or frosted glass with your colour glowing underneath, a light that leans toward the mouse.
- **La personalización se puede restablecer.** Un botón en Ajustes → Personalización devuelve el tema, el color, la opacidad, el fondo y los efectos a como vienen, y pide confirmación porque también quita tu imagen de fondo. / A button in Settings → Customisation takes the theme, the colour, the opacity, the background and the effects back to what ships, after asking first, because it also removes your picture.
- **Cada opción de Personalización se restablece por separado.** Una flecha aparece en la fila cuando su valor es distinto del que trae la app. / Each customisation option can be reset on its own: an arrow appears on its row when it differs from what ships.
- **Personalizar se hace mirando la app.** Al arrastrar un slider de Personalización, el panel se aparta y la app cambia mientras arrastras. Para el resto, mantén pulsado el botón de ver, o usa el ojo de cada fila para alternar la opción con el panel fuera de la vista. / Dragging a customisation slider moves the panel aside and the app changes as you drag; a hold-to-preview button and an eye on each row, which lets you flip the option with the panel away, cover the rest.
- **Las superficies se ven iguales, y se pueden cambiar.** La barra de arriba, la biblioteca, la cola, el reproductor, los accesos de Inicio y las listas de canciones ahora son un solo material. De base son vidrio esmerilado al 32 %, y Ajustes → Personalización → Apariencia → Opacidad de las superficies las lleva de transparentes a sólidas. Ese control reemplaza al de la opacidad de los menús, que ahora lo siguen; Ajustes y los diálogos no bajan del 55 %. / The surfaces and the song lists are now one material with one opacity slider, frosted at 32% by default; menus follow it too, and Settings and dialogs stay at 55% or more.
- **Tema claro.** En Ajustes → General → Tema: oscuro, claro o el del sistema. El claro es el mismo diseño con el fondo color hueso y el texto en negro noche; los textos de color se oscurecen para leerse bien sobre él, y el vidrio se vuelve un poco más sólido para que las portadas de atrás no lo tiñan. Los paneles se ven como hojas sobre un escritorio: más claros que el fondo, que es un tono papel más cálido, y con una sombra suave, así que la barra lateral, el contenido y el reproductor se distinguen. «Del sistema» cambia en el momento en que Windows cambia.
- **El fondo se puede personalizar.** En Ajustes → Personalización: la forma del resplandor —arriba, esquinas, centro o lateral—, un grano fino como de película, y una **imagen propia** detrás del vidrio, con controles para oscurecerla y difuminarla. La imagen se copia a `%LOCALAPPDATA%\Star Music`, así que sigue ahí aunque la original se borre y sobrevive al cierre de sesión.
- **El jam: la sesión compartida.** El botón está arriba a la derecha, junto a los amigos, y abre el panel de actividad de escucha. Desde ahí se puede **empezar un jam**, ver el **código para compartir** y quién está adentro, entrar a uno con un código y terminarlo. Un jam es una sesión y no una playlist: tiene dueño, invitados y un código, y no tiene nombre ni vive en la biblioteca. El código es toda la invitación —no hay una página que abrir ni un link que seguir—, así que lo que se copia es el código. El panel no lee la sesión al abrirse, a propósito: la única puerta que lee un jam también lo crea, y abrir el panel dejaría un jam abierto en la cuenta de alguien que sólo quería mirar.
- **El orden y la vista de las listas se recuerdan.** El orden —personalizado, título, agregado recientemente, artista o álbum—, su dirección y la vista —Lista o Compacta— se guardan en `%LOCALAPPDATA%\Star Music` y sobreviven al cierre de sesión y al reinicio. Antes se perdían al cambiar de lista, y la app siempre arrancaba en el orden por defecto.
- **Los reportes ya no llevan un token dentro de la app.** Para mandar un reporte de crash o un feedback, Star Music ahora habla con un relay propio en vez de usar la API de GitHub con una clave escrita en el binario: esa clave salía de la máquina de cada copia instalada. Ahora la copia no lleva ninguna. El relay abre el issue y devuelve el enlace, avisa cuando el mismo crash ya había sido reportado y suma el tuyo, y dice cuándo se pasó el límite de la hora.
- **La portada de fondo también en el teléfono.** Ajustes → Personalización → Portada de fondo funciona igual que en escritorio: siempre, o mientras ves las letras en el reproductor, que es de vidrio y deja ver la portada difuminada detrás. / Cover as background works on the phone too: always, or while the lyrics are open in the full player, whose glass lets the blurred cover show through.
- **El feedback dice de qué se trata.** El formulario de Ajustes → Diagnóstico pregunta ahora si lo que se está contando es un problema, una idea u otra cosa, y el tema viaja con el reporte.
- **El clic derecho abre el menú de lo que tocas.** Sobre una canción abre su menú justo donde está el mouse; sobre una playlist —en la barra lateral, en Inicio o en su encabezado— abre el de la playlist. En el resto de la app ya no aparece el menú del navegador, que ofrecía recargar la página; en los campos de texto se mantiene el de copiar y pegar. / Right-click opens the menu of what you click. On a song it opens its menu right at the mouse; on a playlist —in the sidebar, on Home or on its heading— it opens the playlist's. Elsewhere the browser's menu, which offered to reload the page, no longer appears; text fields keep copy and paste.
- **El cambio de tema se anima.** Al pasar de oscuro a claro, o al revés, el tema nuevo crece como un círculo desde donde tocaste hasta cubrir la ventana; si el cambio viene de Windows, sale del centro. Con el movimiento apagado, el cambio es instantáneo. / Switching theme is animated. Going from dark to light or back, the new theme grows as a circle from where you clicked until it covers the window; when Windows changes it, it grows from the centre. With motion off, the change is instant.
- **La biblioteca se puede ordenar por reproducido recientemente.** Es un quinto orden junto a los de nombre, creador y cantidad de canciones: primero las playlists que escuchaste hace menos, después las que nunca sonaron, por nombre. Se arma con el historial local de Star Music —lo que escuchas en esta app, en este equipo—, así que no ve lo que escuchas en otros clientes. / The library can be sorted by recently played. It is a fifth order beside name, creator and song count: the playlists you heard most recently first, then the ones that never played, by name. It is built from Star Music's local history —what you play in this app, on this machine— so it does not see what you play in other clients.

### Fixed / Corregido

- **El contenido vuelve a desvanecerse en los bordes, y los accesos de Inicio llegan esmerilados.** Con las superficies esmeriladas, la lista se cortaba en recto bajo la barra de arriba y sobre el reproductor; ahora se desvanece. Y al volver a Inicio, los accesos ya no se ven sin esmerilar durante un momento. / **The content fades at its edges again, and Home's shortcuts arrive frosted.** With frosted surfaces, the list was cut in a straight line under the top bar and above the player; it now fades. And going back Home no longer shows the shortcuts unfrosted for a moment.
- **Con una imagen de fondo clara, el texto ya se puede leer.** Los menús de búsqueda y de canción usan el mismo material que las superficies y siguen su opacidad; los subtítulos, las notas y las letras que van directo sobre la imagen tienen más presencia; y las pestañas de «Lo más escuchado» siguen la opacidad de las superficies. / **Text is readable over a bright background picture.** The search and song menus use the same material as the surfaces and follow their opacity; subtitles, notes and lyrics standing directly on the picture have more presence; and the "Most played" tabs follow the surface opacity.
- **Terminar la tarea de la app ya no se toma como un crash.** Cerrarla desde el Administrador de tareas, apagar el equipo o quedarse sin luz abría al volver un aviso para reportar un fallo que no existió. Ahora el aviso sale solo cuando la app falló de verdad y alcanzó a dejarlo escrito. / Ending the app's task no longer counts as a crash: the prompt only appears when the app really failed and managed to write it down.
- **La app iba a 30 fps con la música sonando.** El ecualizador de la fila que suena animaba `height` para siempre, así que la lista entera se volvía a calcular en cada cuadro mientras sonaba música; las barras de posición y de volumen animaban `width` y `left` en cada tic. Ahora animan `scaleY`, `scaleX` y `x`. Y cada cambio en la app —el volumen, la posición, un menú— volvía a dibujar todas las filas de la lista y de la cola, mil de ellas en «Canciones que te gustan»: ahora sólo se dibujan las que están cerca de la pantalla. Antes, cualquier cambio en una lista larga congelaba la ventana entre 300 y 700 milisegundos. Medido con la música sonando, ordenando una lista, moviendo el volumen y abriendo la cola: 60 fps.
- **Las primeras filas de una lista que carga tarde no se dibujaban.** «Canciones que te gustan» carga después de que se abre la pantalla, y la lista se quedaba en blanco: la ventana de filas medía el alto de la fila con dos filas ya dibujadas, y sin filas no había nada que medir. Hasta que lo hay, se dibuja el principio de la lista.
- **Cargar una playlist larga hacía veinte viajes de ida y vuelta.** Los datos de las canciones se pedían de a cincuenta, cada tanda esperando a la anterior, así que mil canciones eran veinte vueltas antes de que se pudiera dibujar la primera fila. Ahora las tandas van de a ocho en paralelo.
- **Los errores se leían en español aunque la app estuviera en inglés.** Las frases de los códigos de error vivían en `lib/spotify.ts`, sólo en español, así que una persona con la app en inglés leía cada error en español. Ahora están en `lib/i18n.ts` con los dos idiomas, y el tipo no compila si a un código le falta el inglés.
- **Los reportes no llegaban a ningún lado y el culpable era el relay.** La dirección del relay llega como variable del repositorio, y una variable que no existe llega como cadena vacía: `option_env!` la da como `Some("")`, que no es lo mismo que `None`. La app posteaba a `/report` —una URL sin host— y culpaba al relay por no contestar, cuando la verdad es que no había relay al que preguntarle.
- **El log dice ahora qué archivo de audio pide la clave.** `error audio key 0 1` es el servicio negando la clave para un archivo, no para la canción, y librespot nunca decía cuál. Ahora, cuando una pista empieza a cargar, el log escribe los formatos que ofrece, el que elige el orden de 160 kbps de librespot y, una vez por sesión, los atributos con los que se mandaron la cuenta. Y el ruido del demuxer —unas quinientas líneas por pista fallada— dejó de empujar todo lo demás fuera de los 48 KB que cabe en un reporte.
- **El volumen tardaba hasta medio segundo en cambiarse.** El mixer atenuaba el audio antes de encolarlo, así que el cambio esperaba a que la cola se vaciara: lo que ya estaba en la cola seguía sonando con el volumen viejo. Ahora el audio sale de la cola sin tocar y el volumen lo baja el mezclador muestra a muestra, así que el cambio se oye en la muestra siguiente.
- **Pausar no pausaba, y el botón de play preguntaba en el orden equivocado.** Lo que ya estaba encolado seguía sonando casi setecientos milisegundos después de pausar, así que la pausa parecía no obeyedida. Y el botón preguntaba «¿estoy sonando?» antes que «¿hay una canción cargada?»: desde el final de una canción o con el reproductor parado, librespot se niega, y la app se ponía en «sonando» sin que sonara nada. Ahora pregunta lo segundo, y el estado que la app cambia sola se lo dice al webview en vez de guardárselo.
- **La barra de posición peleaba con el mouse, y un seek tiraba la cola en la que aterrizaba.** La barra es un control nativo cuyo valor viene del backend dos veces por segundo, y cada actualización la devolvía a donde estaba: el cursor parecía clavado y la búsqueda nunca llegaba. Ahora, mientras la mano está sobre el control, el control dibuja lo que se le pidió, y la búsqueda se manda a mano y no por píxel. Y lo que estaba encolado es el audio del lugar anterior: sonaba encima de la posición nueva y el reproductor volvía a reportar la vieja. La cola ahora se descarta con una rampa corta, porque un corte seco en medio de una onda suena como un chasquido.
- **Las dos canciones del crossfade no se mezclaban: se pisaban.** La que entraba subía de volumen a lo largo de los doce segundos mientras la que salía se quedaba al máximo, así que el oído sólo oía la más fuerte, y la segunda sólo se oía cuando la primera había terminado. Ahora la que sale baja de a poco y la que entra sube con la potencia que queda: **la suma de las dos potencias siempre da uno**, así que la transición nunca suena más fuerte que una canción sola. Y la que entra arranca en su propio comienzo, y dura menos: con doce segundos de crossfade una pista de 3:21 dura 3:09, que es lo que dice la barra.
- **El slider de opacidad repintaba media ventana en cada paso.** Cada movimiento escribía la opacidad del vidrio en la raíz, y la leen todas las superficies de la app —el panel de Ajustes, la cola, los menús—, así que la mitad de la ventana se repintaba por cada paso del dedo. Ahora lo que se aplica a toda la ventana se aplica cuando el dedo se levanta: el número, el cursor y la leyenda contestan a la velocidad del dedo, y los menús cambian una vez, al soltar.
- **La pantalla de inicio de sesión desaparecía de golpe.** Cuando llegaba la sesión, la app estaba y la tarjeta no, sin nada en el medio. Ahora la puerta se desvanece sobre la app que ya está debajo, así que los dos son un movimiento solo. Y el botón ya no se apagaba sin más: dice qué está esperando —la aprobación en el browser, después el handshake con Spotify—, con un spinner, y se queda así hasta que la sesión está de verdad.
- **El panel de Ajustes volvía después de volver a iniciar sesión.** La puerta desmonta lo que tiene detrás cuando se cierra, pero el estado que decide qué se muestra vive arriba de la puerta, así que el panel de la sesión anterior volvía entero sobre la app nueva. Ahora, al cerrarse la sesión, la pantalla vuelve a su estado de partida: se devuelve lo que es de la cuenta —dónde estabas, qué estaba abierto, la cola— y se queda lo que es de la persona —el idioma, el orden de la estantería, el vidrio—, porque una preferencia no se la lleva cerrar sesión.
- **La app quedaba atrás del browser después de iniciar sesión.** El browser toma el primer plano para la aprobación, y cuando contesta «Listo. Vuelve a Star Music.» la persona está mirando el browser, no la app —que había quedado detrás, sin nada en pantalla que dijera que estaba esperando—. Ahora la app vuelve sola al frente en cuanto el browser termina.

---

## [0.5.5] — 2026-10-28 · prerelease

### New / Nuevo

- **Elegir una canción de la búsqueda entra directo a la radio de esa canción.** Las otras que salieron de la búsqueda ya no suenan: el usuario eligió una, y el resto de los resultados no es una lista que nadie pidió. La radio es la de Spotify —la misma puerta que usa el autoplay del cliente oficial— y la canción suena ya, con las parecidas detrás.
- **Las canciones se encadenan solas.** Cuando una termina por sí sola, la siguiente empieza esos segundos antes y las dos se mezclan: no hay un silencio en el medio. El ajuste vive en Ajustes → Audio y va de apagado a doce segundos, y se recuerda en esta máquina. Un clic en otra canción nunca funde: esa suena ya.

### Fixed / Corregido

- **La música se cortaba cuando una lista se acababa.** Ahora, al terminar la cola, Star Music le pregunta a Spotify qué sigue con lo parecido a lo que se estaba escuchando y sigue con canciones parecidas, como hace el autoplay. Con la repetición en «todo» la lista vuelve a empezar, como antes.
- **La app se ofrecía a sí misma como actualización.** Una release pública puede llevar dentro una build de `develop`, y esa build se cree en la línea de desarrollo: busca la puerta de vuelta a la línea pública y se encuentra a sí misma, así que el botón ofrece instalar lo que ya está instalado —y el instalador es el mismo binario, así que el bucle no termina nunca. Ahora la app compara el commit de la build que está corriendo con el de la release pública, y cuando son el mismo no hay nada que instalar: dice que estás al día y la pastilla dice «pública» en vez de «pre-release».
- **La pre-release no se instalaba.** El botón de instalar la pre-release fallaba siempre, desde la 0.5: la app guardaba la actualización en la tabla de recursos de la aplicación, y el instalador de Tauri la busca en la de la ventana —dos tablas distintas—, así que el fallo pasaba antes de descargar un solo byte. Ahora la actualización se registra donde el instalador la va a buscar, así que la pre-release se descarga y se instala. Lo mismo arregla la puerta de vuelta a la línea pública. Y el motivo de un fallo de actualización ahora queda en el log, que antes sólo vivía en una consola que nadie abre.

---

## [0.5.4] — 2026-10-26 · prerelease

### New / Nuevo

- **La playlist tiene sus tres puntos, al lado del botón de reproducción.** Abren un menú con tres cosas: mandarla entera a la cola, editar sus detalles y copiar su enlace.
- **Editar los detalles es una pantalla con la portada, el nombre y la descripción.** La portada se cambia pasando el mouse por encima: aparece un lápiz y un «Elegir una foto», y el archivo se recorta y se sube al guardar. También se puede devolver la portada que puso el dueño y volver a la que arma Spotify con las primeras canciones.
- **La misma pantalla trae un interruptor: «Hacerla privada».** La playlist deja de aparecer en tu perfil público, y el encabezado lo dice.
- **El menú tiene tres filas y no doce.** El cliente de escritorio ofrece también el jam, los colaboradores, la descarga, las carpetas y el borrado, y ninguno de esos tiene puerta en esta sesión. Editar los detalles sí: es el mismo mensaje que crea una playlist —un `UPDATE_LIST_ATTRIBUTES`— contra la revisión que la playlist tiene ahora, en vez de la `0,root` de una que todavía no existe.

### Fixed / Corregido

- **La app tardaba 5,5 segundos en mostrar la biblioteca.** Los pedidos salían antes de que la sesión terminara de conectar, así que fallaban, y el frontend los reintentaba cuatro segundos después: la espera estaba en el reintento y no en la conexión. Ahora el backend espera a que la sesión esté lista y responde de una.
- **El DJ se quedaba mudo un par de segundos antes de la frase que cierra un tramo.** El audio se pedía por adelantado, pero sólo para las páginas siguientes: la primera se pedía en el momento de hablarla. Ahora la primera página también lo pide, y la misma frase nunca se pide dos veces.
- **La build de develop con el mismo número que la pública decía que estabas al día.** El plugin sólo contesta cuando los números difieren, así que la puerta de vuelta a la línea pública quedaba cerrada para quien corría la 0.5.3 de develop. Ahora el manifest público se pide en Rust y la fila ofrece instalar la versión pública del mismo número.
- **El log dice cuánto tarda cada lectura.** «Cargar la biblioteca es lento» no es un error que nadie pueda arreglar; «la biblioteca tardó 1211 ms» sí.
- **La cola se paraba en vez de seguir.** Al cambiar de playlist mientras sonaba, la app perdía el lugar de la canción en la cola, y al terminar repetía la misma canción: en el segundo final se paraba y no pasaba a la siguiente. Ahora el lugar se resuelve en el momento del final, y un final más de la misma canción —que el DJ ofrece dos veces— también avanza.

### Copy / Textos

- **Los textos de la app ya no usan el voseo y son más cortos.** «Prerelease de develop» no explica qué es develop: dice lo que hace.
- **Las notas de cada versión se reescribieron en español neutro y más corto**, en la app y en GitHub.

### Changed / Cambiado

- **La release lleva un solo instalador, y es el `.msi`.** Hasta la 0.5.3 había dos —el `.exe` de NSIS y el `.msi`—, y la página tenía cinco archivos para descargar. Ahora son tres: el instalador, su firma y el manifest. El nombre del instalador tampoco lleva el idioma encima: `Star Music_0.5.4_x64.msi` y no `Star Music_0.5.4_x64_en-US.msi`.
- **Si instalaste con el `.exe`, instala el `.msi` una vez.** El `.msi` instala para toda la máquina y el `.exe` lo hacía sólo para el usuario: Windows pide permiso de administrador, y quedan dos copias en la máquina hasta que desinstales la vieja. A partir de ahí las actualizaciones son del `.msi`.

---

## [0.5.3] — 2026-10-23 · prerelease

### Fixed / Corregido

- **El botón de «Buscar prerelease» no encontraba nada y hacía parecer que GitHub estaba caído.** Tres motivos: el manifest se bajaba desde el frontend, detrás de una redirección a otro host sin cabeceras CORS; la API de GitHub responde 403 sin `User-Agent` y la biblioteca HTTP no lo manda solo; y la lista de releases es un índice que va con retraso. Ahora el canal se resuelve entero en el backend —etiquetas, release y manifest—, sin CORS de por medio.
- **Si GitHub limitó las consultas desde esa máquina, la fila lo dice.** El límite es de sesenta consultas por hora y por dirección, y agotarlo se ve igual que una caída: un 403 sin explicación. Ahora la fila distingue los dos casos: uno se acaba y el otro no.
- **La línea pública también es una puerta.** Desde una prerelease, la release pública sólo se ofrecía si era más nueva, así que no había forma de volver a la línea estable. Ahora se ofrece igual —aunque sea más vieja— y la fila lo dice antes de hacerlo: «Volver a la 0.5.1». La pastilla de Ajustes y la alerta del arranque no la anuncian: un «0.5.1» mientras corres 0.5.3 es una vuelta atrás.

---

## [0.5.2] — 2026-10-23 · prerelease

### Fixed / Corregido

- **El botón de «Buscar prerelease» no encontraba la prerelease.** La app preguntaba a la lista de releases de GitHub, y esa lista es un índice que va con retraso: la release existe desde que se publica, pero la lista que la apunta tarda unos minutos más. Con la 0.5.1 recién publicada, el botón decía «No hay prerelease» mientras GitHub mostraba una. Ahora el camino va por las etiquetas —que existen desde que se empuja el tag— y cada una se pregunta por su nombre.
- **La prerelease se encontraba pero no se podía instalar.** El frontend armaba el `Update` con el JSON del manifest, pero un `Update` del plugin es un handle a un recurso que vive en Rust: sin el `rid` que devuelve el backend no hay nada que descargar. Ahora es el backend el que apunta el manifest —con el mismo updater, la misma llave y la misma verificación de firma— y lo que vuelve es instalable.
- **Una descarga que falla ahora lo dice.** Antes la promesa se rechazaba sola: el botón no cambiaba y nada explicaba por qué. Ahora la fila dice que la descarga falló, que la copia instalada no cambió, y deja el botón para reintentar.

---

## [0.5.1] — 2026-10-22 · prerelease

### New / Nuevo

- **La app ahora dice si es una pre-release.** Junto a la versión en Ajustes aparece una pastilla «pre-release» cuando la build salió de `develop`; en una release no aparece nada. El ícono invertido ya lo decía, pero sólo para quien sabe qué significa: dos copias de la app en la misma máquina se veían iguales, y ahora se distinguen.

### Fixed / Corregido

- **La app se abría con una cola que nadie había pedido.** Al abrir Star Music, el panel «A CONTINUACIÓN» traía las canciones que se veían en pantalla: ocho canciones bajo un encabezado de cola, antes de que sonara una sola. Ahora la cola no existe hasta que la creas: hasta que suena algo, el panel dice que no hay nada en cola.
- **Agregar una canción a la cola convertía la pantalla entera en cola.** Sin cola, la canción agregada era la cola: quedaban ocho canciones en el panel, siete de las cuales nunca pediste. Ahora, sin cola, la canción agregada *es* la cola —y queda una sola—; con cola, se agrega al final, como siempre.

---

## [0.5.0] — 2026-10-22 · prerelease

### New / Nuevo

- **El DJ de Spotify ahora suena, y se escucha.** La tarjeta de la repisa de Inicio —la que decía «0 canciones»— no es una playlist: su contenido hay que pedirlo aparte. Al hacer clic arranca la primera canción y el DJ sigue eligiendo: la cola se llena sola con las páginas siguientes de su sesión, así que no se acaba como una lista y cada vez trae material nuevo. La voz del DJ también se oye: la pide el servicio que la fabrica, sale por el mismo auricular que la música, con el mismo volumen —si lo bajas, baja el del DJ— y queda escrita arriba de la cola, en nombre del DJ. Y la tarjeta se ve como la de Spotify, con su fondo azul y su medusa, en vez de un cuadro vacío, indistinguible de una portada rota.
- **El DJ habla antes de que empiece la música.** Cuando lo tocas, Star Music corta lo que estaba sonando, deja que el DJ diga su frase —con su ícono abajo a la izquierda, en la barra— y recién después arranca la canción. Si pones una canción mientras habla, la frase se corta: estaba dicha para otra. Con el DJ sonando la cola no muestra qué viene después: el DJ sigue eligiendo, así que lo que viene no está decidido, y la frase es una sorpresa.
- **El DJ vuelve a hablar en cada tramo.** La frase va pegada a su canción, no a la tanda: la de apertura abre el tramo con la primera y la de cierre lo cierra con la última, y las dos se dicen antes de que suene esa canción. Antes Star Music la pedía una sola vez, cuando le devolvía la tanda, así que después de la primera canción el DJ se callaba para siempre —la frase siguiente aparecía escrita arriba de la cola y nadie la decía—.
- **El DJ tiene su botón en la barra**, como en el cliente oficial. Aparece con la sesión del DJ y desaparece con ella, y hace el mismo camino que la card: el DJ no arranca de cero, sigue su propia sesión y pasa a la tanda siguiente. Es la marca del DJ —el anillo de la medusa— en un solo color, porque la barra es cromo y el cromo va en tinta.
- **La barra de reproducción ya no está ahí desde que abres la app.** Antes aparecía con un fundido al abrir la ventana, y lo que aparecía era un rectángulo de vidrio vacío: un play apagado, dos ceros y nada a la izquierda. Ahora la barra llega con la música —cuando pones una canción, o cuando el DJ empieza a hablar— y antes de eso la ventana es sólo la biblioteca. Y la ventana le hace lugar: la biblioteca, el riel y la cola bajan hasta el borde mientras no hay barra, y suben cuando la música llega.
- **La pantalla de playlists.** Abres una de tus listas y la ves como en Spotify: el mosaico de portadas, el nombre, quién la armó, cuántas canciones tiene y cuánto dura, los botones de reproducir y de aleatorio —el de aleatorio sólo enciende el modo, no empieza a sonar—, y la tabla con número, título, álbum, la fecha en que la agregaste y la duración. Puedes filtrarla y ordenarla, el nombre del artista y el del álbum llevan a su ficha, y cada canción tiene su menú. La lista que ves es la que suena: filtrar o reordenar cambia lo que viene después.
- **Desde el menú de cada canción se puede agregar a una playlist**, y también crear una playlist nueva desde ahí, con la canción ya adentro. Se escribe por la misma sesión con la que Star Music reproduce: no hay ningún permiso nuevo ni una segunda pantalla de autorización.

### Fixed / Corregido

- **Star Music saltaba para atrás, y a veces arrancaban dos canciones a la vez.** El «siguiente» se decidía buscando por su id la canción que estaba sonando, y el DJ ofrece la misma canción dos veces: la app encontraba la primera copia —la que ya había sonado— y de ahí el salto era a una canción del pasado. Ahora la app recuerda en qué lugar de la cola está, y cada pedido de reproducción lleva un número: si mientras tanto pediste otra cosa, la respuesta que llega tarde no pone ninguna canción encima de la que ya está sonando. En el log se veía: dos canciones arrancando con 19 milisegundos de diferencia.
- **El DJ repetía las mismas canciones.** No era cosa de Spotify: Star Music le preguntaba al servicio por la línea de tiempo desde el principio, y esa línea siempre empieza igual. Ahora le pregunta por el tramo de ahora —la misma puerta que usa el cliente de Spotify—, así que cada vez que lo tocas arranca con canciones distintas y la cola sigue llenándose con material nuevo.
- **Con el DJ hablando, el volumen y el transporte quedaban bloqueados.** El control de volumen quedaba en gris y no se podía tocar, y el botón de siguiente tampoco. Ahora la barra no está apagada mientras el DJ habla: la música viene, y el volumen es justamente lo que se quiere bajar —la voz es lo más fuerte de la sala—. Y el botón de reproducir corta la frase y deja sonar la canción que el DJ eligió.
- **Cuando salteabas, se oía un pedazo de la canción anterior antes de que el DJ hablara.** La música se cortaba recién cuando el audio de la frase ya estaba listo, un par de segundos después del clic: la app seguía con la canción que ya habías salteado. Ahora la música se calla en el momento, y el audio de la frase se pide por adelantado.
- **Se cayó la conexión con Spotify y Star Music se la levanta.** Antes saltaba canción tras canción diciendo que esa no se pudo reproducir —la pista estaba bien, lo que faltaba era la conexión— y terminabas viendo seis errores seguidos. Ahora la app avisa que está reconectando, arma una sesión nueva con las mismas credenciales y vuelve a poner la canción que había fallado.
- **Star Music se quedaba mudo y no volvía.** Cuando el dispositivo de salida dejaba de tomar el audio, el hilo que reproduce se quedaba esperando para siempre —no estaba muerto: estaba esperando— y la app seguía mandándole cosas que nadie leía. La ventana se veía perfecta y no sonaba nada. Ahora la app lo nota, deja el reproductor viejo atrás sin esperar a que vuelva, abre otro y pone la canción de nuevo.
- **Star Music perdía la música y no la recuperaba.** Si la conexión con Spotify se caía con la cola vacía, la app ni se enteraba: la reconexión está atada a una canción que falla, y con la cola vacía no falla ninguna. La conexión se quedaba muerta —y el DJ, que habla por su propio camino, seguía hablando—. Ahora un clic arma la sesión nueva y vuelve a poner la canción que pediste.

### Removed / Eliminado

- **El apartado «Reproducido recientemente» de la cola se fue por ahora.** El backend todavía no sabe qué se escuchó antes, y un encabezado sobre una lista vacía es una promesa que la app no puede cumplir. Cuando haya algo que contar, vuelve.

---

## [0.4.0] — 2026-10-18 · prerelease

### New / Nuevo

- Cuando hay una versión nueva, Star Music lo dice: una alerta flotante que aparece una vez y se desvanece sola, el botón de Ajustes queda marcado en verde, y dentro de Ajustes el botón de actualizar se pone en verde con la versión disponible. Nada se descarga ni se instala solo — instalar sigue siendo un clic tuyo, en Ajustes, porque Star Music está sonando.
- Un fallo al comprobar no marca nada. Si GitHub no se puede alcanzar, eso dice algo de la red y nada de tu instalación, así que el botón se queda como estaba.
- **Letra de las canciones.** Botón en la barra de abajo, al lado del botón de cola. Sigue la posición del audio línea por línea cuando el proveedor manda los tiempos, y avisa que no puede seguirlas cuando no los manda —en vez de quedarse clavada en la primera toda la canción—. Cada línea con tiempo es un botón: haz clic y la canción salta a ese minuto. Viene por la misma sesión que ya reproducía: ni un permiso nuevo, ni un client id propio. Este apartado es para el gordito `kaliuchisfangirl`.

### Fixed / Corregido

- Para casi todo el mundo, la biblioteca salía vacía y no decía por qué. Spotify dejó de entregar datos a las apps nuevas salvo a cinco cuentas en una lista. Star Music ahora lee la biblioteca, las playlists, las guardadas y la búsqueda por la misma sesión con la que reproduce, y si algo falla al leerla la app lo dice en vez de mostrar un vacío.
- Dos Star Music abiertas a la vez ya no pueden pasar. Antes competían por las claves de audio y la que perdía le pasaba sus bytes a la otra: seis canciones quemadas en catorce segundos, todas reportadas como canciones que Spotify no entregaba. Ahora la segunda copia sube la ventana de la que ya está y se cierra.
- Se cayó la conexión con Spotify y Star Music lo dice. Antes saltaba canción tras canción diciendo que esa canción no se pudo reproducir —la pista estaba bien, lo que faltaba era la conexión—, y como la sesión de reproducción no vuelve sola, terminabas viendo seis errores en catorce segundos. Ahora dice qué pasó y para. Hay que cerrar y abrir la app.
- Las portadas de tus playlists vuelven. Spotify no las manda al leer la biblioteca, pero sí las tiene en otro lado, y ahora Star Music las busca ahí: son las imágenes de Spotify, no un mosaico dibujado por la app.
- El botón de Inicio vuelve al inicio de verdad. Antes sólo cambiaba una pestaña y dejaba la playlist abierta en pantalla.
- Hay una pantalla principal. Antes «Inicio» era la lista de canciones que te gustan con otro nombre: una lista de cosas que ya elegiste, que es mala forma de decidir qué escuchar después. Ahora es una repisa con tus playlists y, aparte, lo que Spotify te fabricó —hoy, DJ—. **No hay fila de filtros ni recomendaciones**: salen del motor de recomendaciones de Spotify, que estaba detrás de la Web API que ya no funciona, y se probaron catorce URIs contra la sesión disponible sin que ninguna respondiera.
- Arreglada la cola después de buscar. Elegir una canción del desplegable, o hacer clic dentro de la playlist que ya estaba abierta, dejaban la cola de la lista anterior —buscabas una canción y después seguían las que te gustan—. Ahora cada lista define la cola que la sigue.
- El botón de aleatorio ahora se ve. Antes sorteaba una canción distinta en cada salto pero el panel de cola seguía mostrando el mismo orden de siempre: lo que estaba al lado contradecía lo que sonaba. Ahora al prenderlo se decide un orden nuevo, se ve en el panel y se mantiene; apagarlo no lo deshace.

### Changed / Cambiado

- Entrar es una sola aprobación. Antes se pedía permiso dos veces —una para reproducir y otra para leer la biblioteca— y la segunda era la que empezaba a devolver errores.
- La pantalla de resultados es una lista de canciones en orden alfabético.
- Reproducir desde la pantalla de inicio arma una cola nueva cada vez. Una playlist es una afirmación sobre el orden, así que abrirla y reproducir respeta ese orden; desde cualquier otro lugar no. Antes siempre salía la misma cola y terminabas escuchando las mismas canciones seguidas. Las playlists siguen sonando en el orden en que están.

### Removed / Eliminado

- Las pestañas de álbumes, artistas y playlists en los resultados, la discografía del artista, y agregar a o crear playlists. La ruta que las alimentaba ya no existe y no hay otra que devuelva la verdad.

---

## [0.3.2] — 2026-10-17

### Fixed / Corregido

- Al abrir otra playlist, la lista arrancaba a la altura donde habías dejado la anterior. Ahora cada lista arranca en su propio arriba.
- Las filas de una lista aparecían con huecos entre medio durante unos segundos: la cascada de entrada no tenía tope, así que en una playlist de 198 canciones la última fila esperaba casi seis segundos en ser visible. Ahora la cascada se detiene en la primera docena.
- Abrir una playlist mostraba filas de la anterior. Una playlist puede tener la misma canción dos veces, y con esa fila compartida entre dos canciones React dejaba las filas viejas montadas, pintando la lista previa debajo del nombre y el conteo de la nueva. Cuatro canciones repetidas en «Mi playlist n.º 4» eran cuatro filas de más en cada lista que abrieras después.
- Pasar el cursor por las playlists volvía a descargar todas sus páginas, una y otra vez: el precargado se guardaba ya vencido, así que el `staleTime` de cinco minutos del hook no llegaba nunca a aplicarse. Una playlist larga se descargó seis veces completas en diez segundos.
- Después de una actualización, la app siguiente abría pidiendo el reporte de un crash que nunca hubo. El actualizador entrega el instalador a Windows y el proceso se va antes de que se pueda cerrar la sesión a tiempo, así que el marcador de sesión sobrevive.
- Una sesión que moría a los pocos segundos ya no cuenta como caída. Un cierre abrupto se distingue de un crash por lo único que los separa: cuánto vivió.
- El español estaba escrito en voseo rioplatense. Ahora es neutro.

---

## [0.3.1] — 2026-10-17

Cerrar sesión, abrir, reportar. / Sign in, open, report.

### Added / Añadido

- El feedback se puede escribir también desde la pantalla de inicio de sesión. A quien la app no le funciona ya no tiene que iniciar sesión para contarlo: esa pantalla era, irónicamente, justo donde no había dónde escribir.
- Una pestaña de Personalización en Ajustes, con el primer ajuste propio: qué tan opacos son los menús. Se recuerda entre arranques, y una muestra al lado del deslizador deja ver el resultado mientras lo mueves.

### Fixed / Corregido

- Cada arranque mostraba la pantalla de inicio de sesión un instante antes de la app, aunque la sesión estuviera guardada. Ahora se espera en silencio y solo pregunta cuando de verdad no hay sesión.
- Enviar un reporte caía en una página de error de GitHub: la URL era demasiado larga. Ahora entra, y el recorte se lleva el final del log —que es donde está la falla— en vez de la cabecera.
- El botón de enviar estaba apagado y sin decir por qué cuando el mensaje estaba vacío. Un clic que no hace nada es indistinguible de un clic roto.
- La sesión se caía sola una hora después de entrar. Si Spotify respondía a una renovación con un solo token de acceso, Star Music guardaba el token de refresco vacío encima del que sí servía; en el vencimiento siguiente ya no había con qué renovar y sólo quedaba volver a iniciar sesión.

### Changed / Cambiado

- El formulario de feedback y el aviso de caída ya no se apilan sobre otro panel de vidrio, que `DESIGN.md` prohíbe: ahora llevan un velo plano detrás.
- La build compilada salía con el vidrio **sin difuminado**. El minificador de Tailwind se comía el `backdrop-filter` estándar y dejaba solo el prefijo `-webkit-`, que WebView2 ignora: al 55% se leían las canciones de atrás a través del panel, mientras `bun run dev` se veía perfecto porque ahí el CSS no pasa por el minificador. Ahora el vidrio sale difuminado, y qué tan opaco es lo eliges en Ajustes → Personalización.
- El ajuste de opacidad también alcanza a la cola y a los ajustes, no sólo a los menús flotantes.

---

## [0.3.0] — 2026-10-17

La primera versión pública. / The first public release.

### Added / Añadido

- Búsqueda con sugerencias que se abren bajo el campo, sin quitar lo que estabas leyendo.
- Pestañas en los resultados: Todo, Canciones, Álbumes, Playlists y Artistas.
- Perfil de artista con su discografía y sus canciones.
- Reproducir un álbum entero desde su tarjeta, con cola propia.
- Agregar una canción a una playlist, y crear la playlist desde ahí mismo.
- Registro a archivo local, con rotación, y autodiagnóstico con `STAR_MUSIC_DIAGNOSTIC=1`.
- Actualizaciones automáticas: Star Music comprueba si hay una versión nueva al abrir y tú decides cuándo instalarla.
- Estos changelogs, en Diagnóstico.
- Detección de caídas: si la app no se cerró bien, Star Music lo nota y te ofrece enviar el reporte, con el log ya recortado y sin datos personales. No sale un solo byte de tu máquina hasta que lo mandas.
- Feedback dentro de la app, en Ajustes → Diagnóstico. El log va adjunto solo si lo pides.
- El volumen se recuerda entre arranques.
- Un ícono nuevo: una estrella que se apaga.
- La ventana ya no usa la barra de título del sistema. Minimizar, maximizar y cerrar viven a la derecha del buscador.

### Fixed / Corregido

- No sonaba nada: Spotify rechaza el client token de las apps nuevas. Ahora la sesión de reproducción y la Web API usan identidades distintas.
- Las playlists devolvían 403 tras la migración de Spotify de febrero de 2026. El endpoint se llama `/items` ahora, no `/tracks`.
- Todas las playlists decían «0 canciones» porque Spotify eliminó el total. El conteo ahora es exacto: se cuenta lo que se cargó.
- Una canción retirada vaciaba la biblioteca entera.
- La app se caía al escribir en el buscador: la política de reintento recibía un error que no era el tipo que esperaba.
- Cerrar sesión dejaba cacheado un «no has iniciado sesión» que sobrevivía al reinicio.
- Abrir una playlist hacía un handshake TLS completo cada vez: ahora el cliente HTTP se comparte.
- La biblioteca se vaciaba sola alrededor de una hora después de iniciar sesión: el refresco del token corría en el hilo asíncrono, entraba en panic y se llevaba por delante todas las llamadas a la Web API sin dejar una línea en el log.
- Un cliente HTTP que fallaba al construirse quedaba cacheado como fallo, así que un mal arranque llenaba la biblioteca de vacío hasta reiniciar la app.
- Enviar un reporte congelaba la ventana mientras hacía la petición.

### Changed / Cambiado

- Escribir ya no borra la pantalla principal. Enter es lo que decide.
- Una canción que no se puede reproducir se salta, hasta cinco seguidas antes de rendirse.
- Las consultas que Spotify responde con 503 se reintentan una vez: es su borde, no la petición.
- El botón de la cola vive solo en la barra de reproducción; también estaba arriba.
- Cerrar sesión se mudó de Biblioteca a Ajustes → Cuenta, y ahora funciona: el botón que estaba ahí no hacía nada.
- El selector de idioma salió de la barra superior y vive en Ajustes → General.
- El botón de inicio muestra una casa en vez de un disco.

---

## [0.2.0] — reconstruido / reconstructed

Nunca se publicó. / Never published.

### Added / Añadido

- Inicio de sesión con Spotify por OAuth. La app nunca ve tu contraseña.
- Audio de verdad: el PCM va de librespot al driver de Windows por WASAPI, sin pasar por la ventana.
- Tu biblioteca: canciones que te gustan y tus playlists, con el conteo exacto.
- Barra de reproducción con datos reales: portada, aleatorio, anterior, pausa, siguiente y repetir.
- Cola de reproducción, con lo que suena y lo que sigue.
- Agregar una canción a una playlist, y crear la playlist desde ahí.
- Registro a archivo local y autodiagnóstico con `STAR_MUSIC_DIAGNOSTIC=1`.

### Fixed / Corregido

- No se podía reproducir nada: Spotify rechaza el client token de las apps nuevas, así que la sesión de reproducción y la Web API usan identidades distintas.
- Las playlists devolvían 403 tras la migración de Spotify de febrero de 2026. El endpoint se llama `/items` ahora, no `/tracks`.
- Todas las playlists decían «0 canciones» porque Spotify eliminó el total. Ahora se pagina hasta el final y el conteo es exacto.
- Una canción retirada vaciaba la biblioteca entera.
- Abrir una playlist hacía un handshake TLS completo cada vez: ahora el cliente HTTP se comparte.

### Changed / Cambiado

- Premium se pide y se explica temprano, porque sin Premium Spotify no entrega audio.
- Una canción que no se puede reproducir se salta, hasta cinco seguidas antes de rendirse.

---

## [0.1.0] — reconstruido / reconstructed

Nunca se publicó. / Never published.

### Added / Añadido

- La app de escritorio: ventana, proceso de Rust y estructura de comandos.
- El sistema visual: vidrio translúcido, paleta y tipografías definidas en DESIGN.md.
- Interfaz bilingüe, español e inglés, con selector.
- La versión en un solo lugar, con un script que la propaga a los tres manifiestos y falla en CI si discrepan.

---

[0.5.3]: https://github.com/Starless-org/StarMusic/releases/tag/v0.5.3
[0.5.2]: https://github.com/Starless-org/StarMusic/releases/tag/v0.5.2
[0.5.1]: https://github.com/Starless-org/StarMusic/releases/tag/v0.5.1
[0.5.0]: https://github.com/Starless-org/StarMusic/releases/tag/v0.5.0
[0.4.0]: https://github.com/Starless-org/StarMusic/releases/tag/v0.4.0
[0.3.2]: https://github.com/Starless-org/StarMusic/releases/tag/v0.3.2
[0.3.1]: https://github.com/Starless-org/StarMusic/releases/tag/v0.3.1
[0.3.0]: https://github.com/Starless-org/StarMusic/releases/tag/v0.3.0
