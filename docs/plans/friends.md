# Prompt: el sistema de amigos de Star Music

> Copia este archivo entero como prompt, o pide: «Ejecuta la Fase 0 de
> `docs/plans/friends.md`». Se trabaja **una fase por vez**.

## Tu tarea

Construye un sistema de amigos para Star Music. No copies la lista de actividad
de Spotify: tiene que sentirse como un lugar vivo, donde dan ganas de entrar.

La idea en una frase: **tus amigos son una constelación que se enciende con la
música**.

Antes de editar:

1. Lee `AGENTS.md`, `PRODUCT.md`, `DESIGN.md` y `docs/jam.md`.
2. Carga `.agent/skills/star-music/SKILL.md`.
3. Crea una rama desde `develop`. Cada fase es uno o más PR contra `develop`.
4. Al terminar cada fase, muestra el resultado y **espera aprobación**.

No hagas builds, despliegues, compras ni releases sin preguntar. Que algo funcione
en un servicio no oficial se **mide**; no se supone. Si una prueba falla, para y
muestra opciones.

## Lo que ya decidió el dueño

| Tema | Decisión |
|---|---|
| Identidad | La cuenta de Spotify que ya inició sesión. Sin correo ni contraseña nuevos. |
| Agregar amigos | Por usuario de Spotify, con solicitud y aceptación. Reusar lo que Spotify ofrezca. |
| Servidor | Propio y pequeño. Lo privado va cifrado y el servidor no puede leerlo. |
| Actividad | Los dos amigos la ven después de aceptarse. Cada uno puede ocultarla. |
| Diversión | Sala viva, regalos y reacciones, escuchar juntos. |
| Comunicación | Reacciones, notas cortas y chat de uno a uno. |
| Chat | Texto, emojis y canciones. Bloqueo y reporte. Se borra a los 30 días. |
| Estilo | Una constelación. |

**Fuera de la primera versión:** grupos de chat, fotos, archivos, voz, video,
perfiles públicos, búsqueda de desconocidos, rankings, rachas que castigan,
minijuegos y animaciones de personajes.

## Conflicto que se resuelve primero

La regla 2 de `AGENTS.md` y `PRODUCT.md` dicen que los datos de la persona nunca
van a un servidor de Star Music. Este sistema necesita uno.

La excepción propuesta es ésta y sólo ésta:

> Un servidor de Star Music puede entregar datos entre amigos que se aceptaron,
> después de un permiso explícito. El contenido privado va cifrado de extremo a
> extremo. El servidor no se usa para analítica.

No digas que el servidor «no sabe nada». Puede ver identificadores, IP, horas,
tamaños y qué cuentas se conectan. El diálogo de permiso tiene que decirlo.
Tampoco publiques el texto actual «nunca a un servidor de Star Music» junto con
esta función: sería falso. Cambia los documentos en un PR propio, **aprobado por
el dueño antes de escribir código de producción**.

## Fase 0 — Medir y decidir

Entrega un informe en `docs/friends.md`: qué se midió, la respuesta, la fecha y
la decisión. No guardes tokens, nombres reales ni actividad de otras personas.
Usa sondas sólo de debug y, para el cruce, dos cuentas de prueba del dueño.

### 1. Qué se puede usar de Spotify

librespot 0.8 ya trae funciones para pedir perfil, seguidores y seguidos
(`get_user_profile`, `get_user_followers`, `get_user_following`). Que existan en
el código no prueba que respondan hoy. Mide:

- Perfil, nombre visible, foto, seguidores y seguidos con nuestra sesión.
- Actividad de amigos: el candidato no oficial es
  `presence-view/v1/buddylist`. No uses cookies del navegador (`sp_dc`).
- Qué ve otra cuenta y qué pasa si el perfil es privado.

Seguir a alguien **no es amistad**: sólo sirve para sugerir. Si Spotify falla,
los amigos ya aceptados tienen que seguir funcionando.

### 2. Cómo comprobar la cuenta

El problema: el servidor no puede creerle a una app que dice «soy `ana123`»,
porque alguien puede modificar la app. El login local no basta como prueba.

Reglas:

- La comprobación es automática y usa la sesión ya abierta.
- **Nunca** se manda al servidor el token, la contraseña ni la credencial.
- No se agrega otra pantalla de login ni un client id propio (regla 7).
- Sin comprobación, la cuenta no aparece con el nombre de otra persona.

Candidato a medir: la app pide un código al servidor y lo publica, junto con la
huella de su llave, en una playlist pública temporal. El servicio y la app del
amigo confirman que Spotify la muestra como propiedad de esa cuenta. El permiso
dice que otros pueden verla. Sólo se borra si quitarla no rompe la prueba.

Comprueba reintentos, caducidad, código repetido, cambio de dueño y copia de la
playlist por otra cuenta. El servidor necesita una forma estable y permitida de
leer la prueba. Si ningún método es seguro, **para y pregunta**; no bajes la regla.

### 3. El servidor

Parte de Cloudflare Workers + Durable Objects (SQLite, WebSockets con
hibernación). Es un Worker **separado de `relay/`**. Revisa en la documentación
oficial límites y precio actuales, y estima el costo para 100, 1.000 y 10.000
usuarios. Incluye qué pasa al llegar al límite.

### 4. Cifrado

Escribe una decisión de arquitectura antes de programar:

- Usa una librería mantenida y revisada. **No inventes cifrado.** Compara MLS
  (OpenMLS) y el protocolo de Signal; revisa licencia, tamaño y mantenimiento.
- Las llaves se crean en Rust y se guardan en el Administrador de credenciales de
  Windows. Nunca llegan al webview ni al log.
- Define cambio de PC, varios equipos, llave perdida y revocación. Sin la llave
  vieja no se recupera el chat anterior: dilo en pantalla.
- Si cambia la llave de un amigo, avisa. Ofrece un código para compararla.

### 5. Riesgos y reglas legales

- Las puertas no oficiales pueden romperse o contradecir los términos de Spotify.
  Escribe el riesgo concreto para el dueño y para la cuenta de la persona.
- Prepara aviso de privacidad, reglas de uso, contacto y proceso para borrar datos.
- Propón edad mínima de 16 años. Spotify Messages también usa 16. Confirma con
  una persona experta según los países; no afirmes que cumple la ley sin eso.
- Alguien debe encargarse de los reportes. **Sin esa persona no se publica el chat.**

## Datos: qué existe y cuánto dura

| Dato | Servidor | Duración |
|---|---|---|
| Cuenta comprobada y llave pública | Sí; identificador con uso mínimo | Hasta borrar la cuenta |
| Amistades y bloqueos | Sí, los necesita para dar permiso | Hasta quitarlos |
| Solicitudes | Sí | 30 días |
| Actividad actual | Sólo el contenido cifrado, en tránsito | Nunca se guarda |
| Chat, notas y regalos | Contenido cifrado | Máximo 30 días |
| Historial local (`history.jsonl`) | **Nunca** | No cambia |
| IP | Sólo para frenar abuso | El mínimo definido en la Fase 0 |

Sin contenido, identificadores ni IP en los logs de la aplicación. Sin analítica.
Documenta también los datos que conserva el proveedor.

La copia local del chat también caduca a los 30 días. Los mensajes borrados por
bloqueo o cuenta eliminada no vuelven al reconectar. Bórralos del almacenamiento
activo y explica el plazo real de las copias de recuperación del proveedor.

## Seguridad obligatoria

- `consent.rs` agrega una integración `Friends`, por cuenta y apagada por
  defecto. **Rust pregunta el permiso en la función que manda cada dato.**
- Activar Amigos muestra: qué sale, quién lo recibe, cuándo, qué ve el servidor y
  que al aceptar a alguien los dos verán su actividad. «Permitir» y «Ahora no»
  tienen el mismo tamaño.
- Revocar o cerrar sesión corta la conexión, vacía colas y descarta pendientes.
  Definir aparte: desconectar, desactivar y borrar la cuenta de Amigos.
- El servidor comprueba la firma, amistad, bloqueo y permiso en **cada** acción.
  El cliente no decide.
- Protección contra mensajes repetidos, IDs adivinables, solicitudes masivas,
  listas de usuarios, mensajes enormes y conexiones abiertas sin límite.
- Los límites viven en Durable Objects. No uses el contador de KV de `relay/`:
  no es exacto y aquí importa.
- Valida todo lo recibido. Texto plano, sin HTML. Los enlaces no se abren ni se
  previsualizan solos. Sólo se aceptan IDs de canciones válidos.
- Las imágenes de perfil sólo vienen de dominios permitidos.
- Bloquear oculta actividad, mensajes, salas y solicitudes en los dos sentidos,
  sin avisar. Ejecutarlo cierra las conexiones entre ambos.
- Reportar requiere un clic y una vista previa de los mensajes elegidos. Sólo
  esos se descifran y se mandan a un canal privado. **Nunca a `relay/`: sus
  reportes crean issues de GitHub.** Define autenticidad, acceso y caducidad.
- Botones claros: ocultarme, quitar amigo, bloquear, exportar mis datos, borrar
  mi cuenta de Amigos.
- Ninguna respuesta revela si un desconocido existe, bloqueó o está conectado.
  Quien no activó Amigos no se puede descubrir.

Escribe un modelo de amenazas con: cliente modificado, suplantación, amigo que
acosa, servidor comprometido, llave robada, spam, cuenta perdida y Spotify caído.
Cada fila dice daño, defensa y prueba. Haz una revisión de seguridad antes de la beta.

## La experiencia

### Cómo se descubre

Decidido por el dueño el 4/12/2026: nadie debe tener que entrar a Ajustes para
saber que esto existe.

- **Amigos tiene su propio lugar** en la app. La primera vez muestra la
  constelación vacía y «Activar Amigos». Llega con la fase 3; la sección de
  Ajustes de la fase 2 es provisional.
- **Un solo sí.** «Permitir» crea la llave, la prueba y el registro. No hay un
  segundo botón; sólo «Reintentar» si algo falló.
- **Los permisos siguen separados**, uno por integración. No hay «Aceptar todo».
- **Discord y los minutos** se ofrecen en una tarjeta de Inicio, «Conecta lo que
  ya usas»: se muestra una vez, se puede cerrar y no vuelve, todo viene apagado y
  cada opción abre su propio permiso. Nunca un diálogo al abrir la app. Es un
  cambio aparte, en su propia rama; Ajustes queda para revisar o apagar.

### Constelación

- Es un cielo, no un diagrama: cada amigo es una estrella, un punto de luz con
  destellos y su nombre. La foto aparece en su tarjeta. La tuya está en el centro.
- Brilla cuando escucha algo. Quien no comparte queda quieto, sin decir por qué.
- Se puede **fijar** hasta 6 amigos: viven cerca de ti, brillan más y forman tu
  constelación, unida por líneas punteadas. Sólo los fijados llevan líneas.
  Fijar es una preferencia de la cuenta en este equipo; el otro no se entera.
- Los demás se reparten por el cielo y cada estrella conserva su sitio.
- Una reacción cruza el cielo como estrella fugaz y un regalo llega como cometa.
- El polvo de estrellas del fondo es fijo: no titila.
- Pasar el mouse o enfocar una estrella muestra canción y acciones: escuchar
  juntos, reaccionar, regalar y escribir.
- Con muchos amigos, sólo llevan nombre los fijados y los que suenan; el resto lo
  muestra al acercarse. Siempre hay una lista equivalente, usable con teclado y
  lector de pantalla.

Cumple `DESIGN.md`: sin animaciones infinitas fuera de sus excepciones, sólo
`transform` y `opacity`, respeto a movimiento reducido, color de acento escaso,
tema claro y ventana de 900×600. El brillo es estado, no un bucle.
Antes de programar, presenta un prototipo con: vacío, 1, 8 y 50 amigos, sin conexión
y todos ocultos. Espera aprobación.

### Regalos y reacciones

- Un regalo es una canción envuelta. Se abre con un gesto y suena sólo si la
  persona elige reproducirla.
- Puede llevar una nota de hasta 140 caracteres.
- Hay pocas reacciones, dibujadas para Star Music. Llegan como un destello breve,
  con silencio por amigo y límite de frecuencia.
- Nada interrumpe la música ni usa sonido por defecto.

### Escuchar juntos

- Cada persona reproduce con **su propia sesión Premium**. Nunca se manda audio.
- Se comparten canción, posición, pausa y reloj. La corrección no debe producir
  saltos constantes; mide la diferencia entre equipos.
- El anfitrión acepta la entrada. Al inicio sólo él controla; luego puede dar permiso.
- Unirse avisa que reemplazará la música actual. Salir no cambia la cola anterior.
- Soporta canción no disponible, desconexión, crossfade y cuentas que usan Soloist.
- El jam existente no resuelve esto: con Star Music de anfitrión su cola no existe.
  Reusa lo medido en `docs/jam.md`, pero no lo presentes como terminado.

### Chat y avisos

- Uno a uno, sólo entre amigos. Texto, emojis y tarjetas de canción.
- Muestra enviado y fallido. Sin «visto» ni «escribiendo» en la primera versión.
- Avisos dentro de la app. Silencio por amigo y modo no molestar.
- Borrar un mensaje aclara si es sólo aquí o también para el otro.

### Cuentas con Soloist

Una cuenta que suena por Soloist ([`soloist.md`](../soloist.md)) usa Amigos igual
que las demás. Sale de leer el código; **nada se probó con una cuenta así**.

| Función | Qué se espera | Condición |
|---|---|---|
| Cielo, solicitudes, regalos, reacciones y chat | Funciona | No dependen del audio |
| Comprobar la cuenta | Probablemente | Usa la sesión de librespot; medir con una cuenta bloqueada |
| Mostrar lo que suena | Funciona | Leer el estado común del reproductor, nunca sólo los eventos de librespot |
| Escuchar juntos | Con dudas | Ver abajo |

Para escuchar juntos:

- `soloist::play` pone la canción y **después** salta a la posición: puede oírse.
- No se sabe cuánto tarda en obedecer ni cuánto desfase queda. Se mide en la
  Fase 5 con las combinaciones normal–normal y normal–Soloist. Si es grande, la
  pantalla dice «sincronía aproximada».
- Hoy hay `toggle`, no órdenes separadas de reproducir y pausar. Sincronizar las
  necesita, para no invertir el estado por un mensaje repetido o atrasado.
- Soloist no tiene crossfade: los cambios de canción no suenan igual en los dos.
- Con Soloist sin configurar no se puede unir: avisarlo antes de pedir entrar.
- Cada punto de contacto nuevo con Soloist se anota con su motivo en la lista
  cerrada de `AGENTS.md`, y se prueba también con una cuenta que sí suena.

## Arquitectura

- Rust es dueño de identidad, llaves, permiso, red y cifrado. React recibe modelos
  listos para mostrar, nunca secretos.
- Propuesta: módulo `src-tauri/src/friends/`, Worker `friends-service/`,
  componentes `Friends*` y hooks propios.
- El servidor se puede apagar sin afectar música, biblioteca ni arranque. Nada de
  Amigos corre antes de que la app esté lista.
- Protocolo con versión. Reconexión con espera creciente y variación. Mensajes con
  ID para no duplicarse. El chat se puede reintentar; una reacción vieja se descarta.
- Textos y errores en español e inglés en `lib/i18n.ts`.
- Estados: cargando, vacío, sin red, servicio caído, cuenta sin comprobar, permiso
  revocado y versión incompatible.
- Nada de marca de Spotify en el nombre o el diseño.

## Orden de trabajo

| Fase | Entrega | No sigue hasta que |
|---|---|---|
| 0 | Mediciones, amenazas, costo y decisiones | El dueño aprueba el informe |
| 1 | Cambio de reglas y prototipo visual | El dueño aprueba ambos |
| 2 | Identidad, permiso, solicitudes, bloqueo y borrado | Dos cuentas pasan las pruebas |
| 3 | Constelación y actividad | Ocultar y revocar cortan de inmediato |
| 4 | Regalos, notas y reacciones | Hay límites contra spam |
| 5 | Escuchar juntos | Está medido en dos equipos |
| 6 | Chat y reportes | Cifrado revisado y responsable de reportes nombrado |
| 7 | Beta pequeña | Sin fallos de seguridad graves ni música rota |

La función queda detrás de una opción de desarrollo hasta la Fase 7. Entre fases no
puede haber una versión pública con permisos o protecciones incompletos.

## Pruebas de aceptación

- Una app modificada no logra usar el nombre de otra cuenta.
- Sin permiso o después de revocar, salen **cero** bytes hacia Amigos. Pruébalo
  también con un webview desactualizado y mensajes en cola.
- La base de datos del servidor no contiene canciones, notas ni chats legibles.
- Quien no es amigo, o fue bloqueado, no puede leer, escribir ni entrar.
- Reenviar un paquete viejo no repite su efecto.
- Dos cuentas en el mismo PC no mezclan llaves, amigos ni mensajes.
- Borrar la cuenta elimina sus datos del servidor en el plazo prometido.
- A los 30 días el contenido caduca en ambos lados.
- Con el servidor caído, la app arranca y reproduce igual.
- Con movimiento reducido, teclado o lector de pantalla se puede usar todo.
- Arranque, memoria y 60 fps se comparan antes y después con 50 amigos.
- Una cuenta normal y una con Soloist siguen reproduciendo.

En cada PR: `bun run lint`, `bun run typecheck`, `bun run test`, `bun run version`,
`cargo check` y `cargo test --lib`; además, pruebas del Worker. Nota bilingüe en
`CHANGELOG.md` si cambia algo visible. Informa lo que no se pudo probar.

## Empieza aquí

Haz **sólo la Fase 0**. Entrega el informe, los riesgos y una recomendación.
No escribas código de producción todavía.
