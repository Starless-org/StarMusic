# Amigos: informe de la Fase 0

El pedido está en [`plans/friends.md`](plans/friends.md). Este documento dice qué
se sabe, de dónde salió y qué falta medir. Fecha: 4 de diciembre de 2026.

**Estado: Fase 0 aprobada por el dueño el 4 de diciembre de 2026**, medida con
una sola cuenta Premium. No se probó que otra persona vea desde su sesión una
playlist recién creada: es la primera prueba de la Fase 2.

**Fase 1 aprobada el 4 de diciembre de 2026:** el cambio de reglas (`PRODUCT.md`,
`AGENTS.md`), el prototipo
[`prototypes/friends-constellation.html`](prototypes/friends-constellation.html),
que se abre en un navegador, y su sección en `DESIGN.md`. Sigue la Fase 2.
Contacto y responsable de reportes siguen pendientes.

## Resumen

| Tema | Recomendación | Estado |
|---|---|---|
| Comprobar la cuenta | La verifica **la app del amigo**, leyendo una playlist pública | Viable; falta confirmar con un amigo |
| Agregar por usuario | Aceptar también el enlace del perfil | Falta confirmar cómo son los usuarios nuevos |
| Actividad de amigos de Spotify | No depender de ella | Responde `200`, lista vacía |
| Servidor | Cloudflare Workers + Durable Objects | Costo estimado |
| Cifrado | `vodozemac` 0.11.2 o posterior | Decisión propuesta |
| Edad mínima | 16 años | Falta revisión experta |

## 1. Spotify

### Lo que hay

`librespot-core` 0.8 trae `get_user_profile`, `get_user_followers` y
`get_user_following` sobre `/user-profile-view/v3/profile/<usuario>`. La app ya
usa el primero para el nombre y la foto propios, así que **ése funciona para la
cuenta propia**. Los otros dos, y cualquier lectura de otra cuenta, no se
midieron.

La actividad de amigos (`/presence-view/v1/buddylist`) no es oficial. Las
recetas publicadas piden la cookie `sp_dc` del navegador, que no vamos a usar.
La sonda pregunta si el token de la sesión alcanza. Aunque alcance, la
constelación no debe depender de ella: la actividad entre amigos de Star Music
la manda cada app, cifrada.

### Medido sobre la cuenta propia (4/12/2026)

| Pedido | Respuesta |
|---|---|
| Perfil | `200`. Nombre, imagen, `account_id`, conteos, `allow_follows`, `recently_played_artists` y `public_playlists`, cada una con `name`, `uri`, `owner_uri` y `owner_name` |
| Seguidores | `200`. Lista de perfiles con `account_id`, nombre, imagen y `uri` |
| Seguidos | `200`. Lista con nombre, imagen y `uri` (sin `account_id`) |
| `/presence-view/v1/buddylist` | `200` con el token de la sesión, sin cookies; `friends` vino vacía |

- El perfil trae lo que la comprobación necesita: **nombre y dueño de cada
  playlist pública**.
- La actividad vacía no distingue «nadie comparte» de «este token no la ve».
  Para saberlo hace falta una cuenta seguida que esté compartiendo.
- El usuario propio tiene 8 caracteres, con algún signo.

### Medido sobre otra cuenta y escribiendo (4/12/2026)

La otra cuenta fue la oficial `spotify`: pública y sin datos de una persona.

| Prueba | Resultado |
|---|---|
| Perfil ajeno | `200`, con 46 `public_playlists`, cada una con `owner_uri` |
| Seguidores y seguidos ajenos | `200` (1000 y 327 en la respuesta) |
| Crear una playlist y hacerla pública | Funciona |
| Verla en el perfil propio | A los 2 s: apareció con el código y a nombre de la cuenta |

- Una sesión **puede leer el perfil de otra cuenta** y el dueño de sus playlists.
- `spotify` es una cuenta especial (verificada): una persona común puede
  comportarse distinto.
- El perfil devuelve una página (se pidieron 50). Para no depender de que la
  prueba caiga en ella, conviene que la app del amigo lea la playlist **por su
  id** y compare el dueño. Esa lectura ajena no se midió.

### El usuario no siempre se puede escribir

Una respuesta del jam trajo un usuario corto y legible, pero las cuentas nuevas
reciben una cadena al azar que nadie sabe de memoria (a confirmar con la sonda,
que informa la forma del usuario sin escribirlo). Por eso «agregar por usuario»
debe aceptar el **enlace del perfil** que la persona copia y comparte. El nombre
visible no sirve: se repite.

### La sonda

`src-tauri/src/spclient/friendsprobe.rs`, sólo en debug. El log lleva la forma
de las respuestas y conteos; nunca nombres, usuarios ni actividad.

| Ambiente | Qué hace |
|---|---|
| `STAR_MUSIC_SP_FRIENDS=1` | Lee perfil, seguidores, seguidos y actividad |
| `STAR_MUSIC_SP_FRIENDS_OTHER` | Además lee la segunda cuenta de prueba |
| `STAR_MUSIC_SP_FRIENDS_PROOF=1` | **Escribe**: crea una playlist pública de prueba |
| `STAR_MUSIC_SP_FRIENDS_CODE` | Busca ese código en la segunda cuenta |
| `STAR_MUSIC_SP_FRIENDS_PLAYLIST` | Lee esa playlist por id y compara dueño y código |
| `STAR_MUSIC_SP_FRIENDS_LIBRARY=1` | Sin segunda cuenta: lee por id hasta tres playlists de otras personas, de la biblioteca o, si no hay, de cuentas seguidas |

La prueba de dos cuentas: la cuenta A corre con `PROOF=1` y anota el código y el
id del log; la cuenta B corre con `STAR_MUSIC_SP_FRIENDS=1`,
`OTHER=<usuario de A>`, `CODE=<código>` y `PLAYLIST=<id>` (cada nombre con su
prefijo `STAR_MUSIC_SP_FRIENDS_`). La playlist queda en la cuenta A y se borra a
mano.

Falta medir además, a mano: perfil privado, playlist copiada al perfil de otra
cuenta (el dueño debe seguir siendo A) y cuánto tarda en desaparecer.

## 2. Comprobar la cuenta

**El servidor no tiene que creerle a nadie, ni hablar con Spotify.** Quien puede
leer Spotify es la app de cada persona, que ya tiene sesión. El recorrido:

1. La app de A crea sus llaves y una playlist pública cuyo nombre lleva la huella
   de la llave pública.
2. A registra en el servidor: su usuario, su llave y el id de la playlist.
3. B pide agregar a A. Su app recibe la llave, lee la playlist **con la sesión de
   B** y comprueba dueño y huella.
4. Si coincide, B guarda («fija») esa llave. A hace lo mismo con B al aceptar.

Una app modificada puede registrar cualquier usuario, pero no puede crear una
playlist a nombre de esa cuenta, así que la app de B la rechaza. No se manda
ningún token ni se registra un client id: la regla 7 queda intacta.

- **Huella:** hash completo de la llave y el usuario, no un código corto. Así una
  copia no sirve para otra llave ni otra cuenta, y no necesita caducar.
- **Cambio de llave:** playlist nueva y aviso a los amigos que tenían la anterior.
- **Borrar la playlist:** los amigos que ya fijaron la llave siguen; los nuevos no
  pueden comprobar. Conviene decirlo y dejar que la persona elija.
- **Riesgo que queda:** alguien puede llenar el servidor de registros falsos para
  un usuario y estorbar solicitudes. La app descarta los falsos; el servidor
  limita registros por IP y por usuario. No es suplantación, es molestia.
- **Exposición:** la playlist es pública. Si su nombre dice «Star Music», anuncia
  que la cuenta usa un cliente no oficial. El diálogo tiene que advertirlo.

Lo medido apoya la propuesta. Si una persona real no puede leer la playlist de
otra o su dueño, **cae** y hay que volver a decidir: es la primera prueba de la
Fase 2.

## 3. Servidor y costo

Fuente: [precios de Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/)
y [de Workers](https://developers.cloudflare.com/workers/platform/pricing/),
consultados el 4/12/2026.

| | Gratis | Pago (mínimo 5 USD al mes) |
|---|---|---|
| Pedidos a Durable Objects | 100.000 por día | 1 millón al mes; +0,15 USD por millón |
| Duración | 13.000 GB-s por día | 400.000 GB-s al mes; +12,50 USD por millón |
| Filas escritas | 100.000 por día | 50 millones al mes; +1 USD por millón |
| Filas leídas | 5 millones por día | 25.000 millones al mes |
| Guardado SQLite | 5 GB en total | 5 GB; +0,20 USD por GB al mes |

Los mensajes que llegan por WebSocket cuentan 20 a 1. **En el plan gratis, al
pasar un límite las operaciones fallan** hasta las 00:00 UTC. En el pago se puede
poner un tope de gasto, que también corta el servicio.

### Estimación (no medida)

Supuestos, a propósito pesimistas: todas las personas activas todos los días,
3 horas, 100 mensajes enviados cada una, repartidos a 5 amigos; 20 mensajes
guardados de 1 KB por día; hibernación activa y 10 ms de trabajo por pedido.
Cada entrega a otro Durable Object cuenta como un pedido: **ahí está casi todo el
costo**, unos 510 pedidos por persona y día.

| Personas | Pedidos al día | Plan | Al mes, aprox. |
|---|---|---|---|
| 100 | 51.000 | Gratis, a la mitad del límite | 0 USD |
| 1.000 | 510.000 | Pago | 7 a 8 USD |
| 10.000 | 5,1 millones | Pago | 28 a 40 USD |

No incluye impuestos, abuso ni un error que impida hibernar (un objeto siempre
despierto cuesta mucho más). Para bajar el costo: repartir actividad sólo a
amigos conectados y enviar sólo cuando cambia. La beta debe medirlo de verdad.

### Si el servidor falla

La app arranca y reproduce igual. Amigos muestra «sin servicio», el chat queda
como no enviado y se reintenta con espera creciente.

## 4. Cifrado

| Opción | A favor | En contra |
|---|---|---|
| [`vodozemac`](https://github.com/matrix-org/vodozemac) (Olm, doble ratchet) | Apache-2.0, Rust, pensada para pares; [auditoría de 2022](https://matrix.org/media/Least%20Authority%20-%20Matrix%20vodozemac%20Final%20Audit%20Report.pdf) sin hallazgos significativos | Auditoría antigua; [aviso de 2026](https://osv.dev/vulnerability/RUSTSEC-2026-0451) en versiones < 0.11.2 |
| [OpenMLS](https://crates.io/crates/openmls) (MLS, RFC 9420) | MIT, estándar, sirve para grupos | Más complejo; no encontré auditoría formal; su ventaja (grupos) está fuera de la v1 |
| [`libsignal`](https://github.com/signalapp/libsignal) | El protocolo de referencia | AGPLv3: obligaría a revisar la licencia MIT de Star Music |

**Propuesta: `vodozemac` ≥ 0.11.2.** Antes de la Fase 6 hay que revisar sus
avisos y la crítica pública a Olm posterior a la auditoría, que aquí no se
verificó. Si llegan los grupos, se reevalúa MLS.

- Llaves en Rust y en el Administrador de credenciales de Windows, como la clave
  de Soloist. El estado de cada sesión se guarda cifrado en
  `%LOCALAPPDATA%\Star Music\friends\<cuenta>\`.
- La actividad, los regalos y las notas viajan por las mismas sesiones cifradas.
- Un solo equipo activo por cuenta en la v1. En un PC nuevo: llaves nuevas,
  playlist nueva, aviso a los amigos y **sin historial anterior**.
- Llave perdida o robada: registrar una nueva revoca la anterior. Cada amigo ve
  el cambio y puede comparar un código antes de confiar.

## 5. Datos y borrado

Se mantiene la tabla del plan, con una corrección importante: Durable Objects
SQLite permite [recuperar el estado de hasta 30 días atrás](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/#pitr-point-in-time-recovery-api).
Un mensaje borrado a los 30 días **puede seguir recuperable por el operador hasta
unos 60 días** desde su envío, siempre cifrado. El aviso de privacidad debe
decirlo.

IP: la ve Cloudflare. La app no la registra; para frenar abuso se guarda un hash
con sal rotativa durante una hora. Los logs de observabilidad del Worker no deben
llevar cuerpos, usuarios ni IP.

## 6. Modelo de amenazas

| Amenaza | Daño | Defensa | Prueba |
|---|---|---|---|
| Cliente modificado | Salta permisos o límites | Todo se revisa en el servidor y en la app que recibe | Pedidos armados a mano |
| Suplantación | Un amigo habla con un impostor | Dueño de la playlist + llave fijada | Registrar un usuario ajeno |
| Amigo que acosa | Molestia, vigilancia de actividad | Bloqueo, ocultarse, silencio, límites, reporte | Bloqueado intenta todo |
| Servidor comprometido | Metadatos; entrega llaves falsas; borra o retrasa | Cifrado; llaves verificadas fuera del servidor; IDs y orden | Cambiar una llave en la base |
| Llave robada | Lectura y envío como la víctima | Credenciales de Windows; revocación; aviso de cambio | Reusar una llave revocada |
| Spam | Solicitudes y avisos sin fin | Límites en Durable Objects; tamaños máximos | Ráfagas |
| Repetición | Un regalo o reacción se repite | ID único y contador de sesión | Reenviar un paquete |
| Cuenta o PC perdido | Alguien usa Amigos | Registrar llave nueva desde la cuenta | Recuperar en otro PC |
| Spotify caído o cambiado | No se puede comprobar gente nueva | Los ya fijados siguen | Simular error |
| Dos cuentas en un PC | Mezcla de datos | Carpeta y credencial por cuenta | Cambiar de cuenta |

Límite honesto: un malware en el PC de la persona lee lo que ella lee.

## 7. Reglas y riesgos legales

**Spotify.** Sus [normas de uso](https://www.spotify.com/au/legal/user-guidelines/)
prohíben la ingeniería inversa (salvo lo que la ley permita), eludir medidas de
protección y recolectar datos automáticamente, y pueden suspender cuentas. El
riesgo ya existe para la app; Amigos lo hace más visible por la playlist pública
y por leer perfiles de otros. No se revisaron los términos para desarrolladores.

**Edad.** Propuesta: 16 años, declarada al activar. El RGPD permite que cada país
fije entre 13 y 16, y en Chile la [ley 21.719](https://www.bcn.cl/leychile/navegar?idLey=21719),
que según una fuente comercial entra en plena vigencia en diciembre de 2026, trae
reglas propias para menores. No se revisaron otros países. **Necesita una persona
experta**; una casilla no verifica la edad.

**Pendiente del dueño:** correo de contacto, quién atiende reportes y en qué
plazo, país del responsable de los datos.

### Borrador de aviso de privacidad

> Amigos es opcional. Si lo activas, nuestro servidor guarda un identificador de
> tu cuenta, tu llave pública, tus amistades, bloqueos y solicitudes, y mensajes
> cifrados que no puede leer, hasta por 30 días (las copias de recuperación del
> proveedor pueden durar 30 días más). También puede ver tu IP, horarios, tamaños
> y con quién te conectas. Tus amigos ven lo que escuchas hasta que lo ocultes.
> No hacemos analítica. Puedes exportar o borrar tus datos desde Amigos. El
> servicio corre en Cloudflare.

### Borrador de reglas de uso

> Debes tener 16 años o más. No acoses, amenaces, suplantes, envíes spam ni
> contenido sexual con menores o ilegal. Puedes bloquear y reportar. Podemos
> suspender el acceso a Amigos a quien incumpla; la música sigue funcionando.

### Reportes

La persona elige los mensajes y ve exactamente qué se envía. Van firmados a un
almacén privado del servicio, nunca a GitHub; sólo accede el responsable y
caducan a los 90 días. Que el mensaje venga de esa persona **no se puede probar
con certeza** (Olm permite negarlo): el reporte es un indicio para suspender, no
una prueba.

## Fase 2: lo hecho (4/12/2026)

- **El servicio** vive en [`friends-service/`](../friends-service/README.md):
  registro firmado, solicitudes, aceptación y confirmación, quitar, bloquear,
  exportar y borrar. Probado en local; **sin desplegar** y sin correr en el
  motor de Cloudflare.
- **La sonda** ahora lee la playlist de prueba por id
  (`STAR_MUSIC_SP_FRIENDS_PLAYLIST`). Compila; esa lectura todavía no se
  ejecutó, porque no hubo ninguna playlist ajena que pedir.
- **En la app, sólo en builds de desarrollo:** `src-tauri/src/friends/` (llave
  Ed25519 en el Administrador de credenciales, firma, prueba por playlist,
  permiso preguntado donde sale la petición), la integración `friends` en
  `consent.rs` y una sección en Ajustes › Cuenta con una lista simple.
- **Probado:** la app y el servicio local se entienden (registro, solicitud,
  aceptar, confirmar y borrar). La pantalla **no se miró en la app**, y la
  creación y lectura de la prueba desde `friends/` **no se ejecutó**.
- **El dueño decidió el 4/12/2026 seguir sin medir la lectura ajena**, porque no
  tiene otra cuenta. Si falla, hay que rehacer la comprobación.
- **Falta:** las pruebas con dos cuentas que cierran la fase y la llave nueva en
  otro PC.

Para probarlo: `bun run friends:dev` en una terminal y `bun run app` en otra.
`STAR_MUSIC_FRIENDS_SERVICE` apunta a otro servicio, sólo por `https`.

Decisiones nuevas, a revisar:

- Una solicitud va a un **nombre**, no a una cuenta: responde siempre igual y la
  ve cualquiera que reclame ese nombre, así un registro falso no se la queda.
- La amistad tiene dos pasos: quien acepta ya comprobó, y quien pidió comprueba y
  **confirma**.
- El **bloqueo es por nombre**, para que una llave nueva no lo esquive.
- Pendiente: avisar a los amigos de una llave nueva y retirar la anterior. El
  servicio no puede decidirlo solo, porque no sabe quién es dueño de un nombre.

## Fase 3: primera parte, la constelación (4/12/2026)

- **Amigos tiene su lugar**, sólo en builds de desarrollo y sólo en el
  escritorio: un botón junto a Biblioteca. Sin permiso muestra tu estrella sola y
  «Activar Amigos».
- Cielo y lista, solicitudes recibidas, agregar, quitar, bloquear y **fijar hasta
  6**. Fijados y lugar de cada estrella se guardan en este equipo, por cuenta.
- Lo poco usado (enviadas, bloqueados, exportar, borrar y apagar) sigue en
  Ajustes › Cuenta.
- **Mirado en un navegador con datos inventados** (vacío, 8 y 50 amigos, tema
  claro, 900×600), no dentro de la app ni contra el servicio.
- La Fase 2 sigue sin las pruebas con dos cuentas.

## Fase 3: segunda parte, la actividad (4/12/2026)

- **Sale el título y el artista, cifrados de extremo a extremo** (Olm,
  `vodozemac` 0.12), sólo hacia amigos con la amistad cerrada y la llave
  comprobada, y sólo mientras suena algo. En pausa y oculto se manda lo mismo:
  «nada». El permiso subió a la versión 2 y se vuelve a pedir.
- Cada llave de Olm va **firmada con la llave de la cuenta**. Abre la sesión el
  de id de cuenta menor. Las sesiones se guardan cifradas con una llave que sale
  de la de la cuenta (`crypto.json`).
- El servicio entrega por un WebSocket y **no guarda nada**: comprueba en cada
  mensaje que los dos sigan siendo amigos. Guarda sólo las llaves públicas de
  Olm (hasta 20 de un solo uso por cuenta).
- Lo que no cambió se repite cada 4 minutos; sin noticias en 10, la estrella se
  apaga. Una noticia vieja o repetida se descarta.
- **Cortes:** «Ocultarme» sale en la vuelta siguiente del hilo (200 ms), sin
  esperar a otros pedidos. Quitar o bloquear avisa a las dos puntas. Revocar,
  cerrar sesión o borrar la cuenta cierra el socket, y el servicio avisa
  «desconectado».
- **No hay trabajo al arrancar**: la conexión se abre al entrar a Amigos o con la
  primera canción.

Probado: pruebas del servicio, del cifrado con dos apps en memoria, y de punta a
punta por el socket contra `bun run friends:dev` (publicar y pedir llaves, un
mensaje cifrado, «desconectado» al cerrar). La pantalla, en un navegador con
datos inventados.

**Sin probar:**

- Dentro de la app, ni con dos cuentas de verdad: sigue faltando la segunda.
- El Durable Object en Cloudflare: lo probado es el servidor local de Bun.
- Que un cambio de llave de un amigo avise a la persona, y comparar códigos: no
  está hecho.
- El corte medido en la app (revocar y ocultar con un amigo mirando).

## Lo que queda abierto

El 4/12/2026 el dueño avisó que **no tiene una segunda cuenta**. La prueba entre
dos cuentas propias queda pendiente; mientras, `LIBRARY=1` mide la lectura con
playlists de otras personas. La primera corrida encontró **0** en la biblioteca.
La segunda recurrió a las cuentas seguidas: sólo una es una persona y no tiene
playlists públicas propias. **La lectura ajena por id sigue sin medirse.**
Aunque salga bien, no cubre una playlist recién creada vista por otra persona:
habrá que confirmarlo antes de la beta.

Contacto y responsable de reportes: obligatorios antes de publicar el chat.

Quedan para antes de dar por buena la Fase 2, con un amigo que tenga Premium:

- Leer desde su sesión la playlist de prueba por id y por perfil.
- Perfil privado, o playlist que no se muestra en el perfil.
- Playlist ajena agregada a otro perfil: el dueño debe seguir siendo el original.
- Cuánto tarda en desaparecer una playlist borrada.
- Si la actividad de Spotify trae algo cuando alguien comparte.

La Fase 1 no empieza antes de eso.
