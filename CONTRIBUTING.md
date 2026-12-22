# Contribuir / Contributing

**[Español](#español)** · **[English](#english)**

---

## Español

Gracias por mirar. Star Music es chico y está bien definido: los cambios que
más ayudan son los que respetan las restricciones que ya están escritas.

### Antes de empezar

Lee estos dos archivos. No son documentación decorativa: son las restricciones
que el código tiene que respetar.

- **[`PRODUCT.md`](PRODUCT.md)**: qué es el producto, quién lo usa y qué no se
  negocia. Premium obligatorio, nada sale sin permiso y el audio no pasa por la
  webview.
- **[`DESIGN.md`](DESIGN.md)**: el sistema visual y su presupuesto de
  rendimiento. Si tocas una superficie de UI, este archivo dice cómo se hace y
  qué no se puede romper.

### Requisitos

- [Bun](https://bun.sh) 1.x
- [Rust](https://rustup.rs), edición 2024
- Windows: Visual Studio Build Tools con *Desktop development with C++*
- Linux: `libwebkit2gtk-4.1-dev`, `libasound2-dev` y el resto de las
  [dependencias de Tauri](https://tauri.app/start/prerequisites/)
- Una cuenta Premium, para que suene algo

### Puesta en marcha

```bash
git clone https://github.com/Starless-org/StarMusic.git
cd StarMusic
bun install
bun run hooks:install      # una vez por clon: los hooks de commit y de push
bun run app                # la app completa con Tauri
```

Si no eres parte del equipo, no puedes empujar ramas a este repositorio: clona
tu fork en vez del original (ver [Contribuir desde un fork](#contribuir-desde-un-fork)).

`bun run app:build` falla a propósito mientras no exista la llave de firma: no
es un bug. El [README](README.md#la-llave-del-actualizador) explica por qué.

### Antes de abrir un PR

```bash
bun run lint          # Biome
bun run typecheck     # tsc --noEmit
bun run version       # los cuatro manifiestos tienen que coincidir
bun run test          # los tests de la app y del relay

cd src-tauri
cargo check           # el backend
cargo test --lib -p star-music -p star-core  # sobre todo el limpiado del reporte de crash
```

`cargo test` no es opcional de vez en cuando: los tests de `report.rs` son lo
único que separa "el log se limpia" de "el log publica el nombre de cuenta de
alguien", y eso se rompe sin que se note.

### Ramas y pull requests

Nadie commitea directo en `develop` ni en `main`. Todo cambio sale de una rama
nueva creada desde `develop` y vuelve a `develop` por un pull request. `main`
sólo recibe `develop`. Es un Git Flow simplificado: dos ramas permanentes y una
rama corta por cambio.

| rama | qué es | quién escribe en ella |
| --- | --- | --- |
| `main` | la línea pública; cada commit es una versión publicada | sólo un PR desde `develop` |
| `develop` | la integración; la base de toda rama y el destino de todo PR | sólo PRs, nunca un push directo |
| `tipo/descripcion-corta` | un cambio: un fix, una feature, un doc | tú |
| `release/<versión>` | el commit que sube la versión | quien publica |

#### Las reglas

1. **Nunca se commitea ni se empuja directo a `develop` o `main`.** Ni siquiera
   un fix de una línea o un error de tipeo.
2. **Todo cambio arranca de un `develop` al día**, en una rama nueva.
3. **Una rama, un tema.** Si la descripción del PR necesita la palabra "y", son
   dos ramas.
4. **Todo cambio vuelve a `develop` por un pull request**, con el CI en verde
   antes del merge.
5. **`main` sólo recibe `develop`**, por un PR, cuando se publica una versión.
6. **Todo lo del repositorio va en inglés:** nombres de rama, asunto y cuerpo de
   los commits, título y descripción de los PR y comentarios de review. La única
   excepción es el texto que ve la persona usuaria, que vive en `lib/i18n.ts` en
   los dos idiomas.
7. **Una rama mergeada se borra.** GitHub puede hacerlo solo
   (*Settings → General → Automatically delete head branches*).

#### Nombres de rama

```
tipo/descripcion-corta
```

- `tipo` es la misma lista que usan los commits: `feat`, `fix`, `refactor`,
  `perf`, `docs`, `test`, `build`, `ci`, `chore`, `style`, `revert`, y además
  `hotfix` para un arreglo urgente sobre una versión publicada.
- La descripción va en inglés, en minúscula y en kebab-case: unas pocas
  palabras que dicen *qué* se toca. `fix/configuration-button`, no `fix/bug` ni
  `fix/arreglo-boton`.
- El nombre entero tiene como mucho 60 caracteres.
- Una subida de versión es `release/<versión>`: `release/0.5.5`.

| encontraste… | la rama es |
| --- | --- |
| un bug en el botón de Ajustes | `fix/configuration-button` |
| una feature nueva: subir la portada de una playlist | `feat/playlist-cover-upload` |
| documentación desactualizada | `docs/update-release-steps` |
| una biblioteca que carga lento | `perf/library-first-paint` |
| una dependencia que actualizar | `build/bump-tauri-2-9` |
| un crash en la versión publicada | `hotfix/updater-crash-on-start` |

#### El flujo de todos los días

Ejemplo: hay un bug en el botón de Ajustes.

```bash
# 1. Parte del develop más nuevo
git switch develop
git pull origin develop

# 2. Crea la rama
git switch -c fix/configuration-button

# 3. Trabaja y commitea (el asunto sigue la convención de abajo, en inglés)
git commit -m "fix(settings): keep the button enabled after saving"

# 4. Antes de abrir el PR, trae lo que entró en develop mientras tanto
git fetch origin
git rebase origin/develop

# 5. Empuja la rama y abre un PR hacia develop
git push -u origin fix/configuration-button
gh pr create --base develop --title "fix(settings): keep the button enabled after saving"
```

6. **Se mergea con *Squash and merge*.** El título del PR pasa a ser el único
   commit en `develop`, así que también sigue la convención de los commits.
   *Create a merge commit* dejaría en `develop` un asunto
   `Merge pull request #12 from …`, y el job de mensajes de commit lo rechaza.
7. Borra la rama (GitHub lo hace solo si el ajuste de arriba está prendido) y
   pon al día tu copia local:

```bash
git switch develop
git pull origin develop
git branch -D fix/configuration-button
```

Va `-D` y no `-d` porque el squash crea un commit nuevo en `develop`: los commits
de tu rama nunca entran, así que git cree que tiene trabajo sin mergear y `-d`
se niega a borrarla. Comprueba que el PR esté mergeado antes de borrarla.

Si hiciste rebase de una rama que ya estaba empujada, actualízala con
`git push --force-with-lease`, nunca con un `--force` pelado. Eso se hace sólo
sobre tu propia rama, nunca sobre `develop` ni `main`.

#### Contribuir desde un fork

El flujo de arriba es para quien puede empujar ramas a
`Starless-org/StarMusic`. Si no eres parte del equipo, GitHub rechaza ese push,
así que trabajas en tu propio fork y abres el PR desde ahí. Las reglas son las
mismas: rama desde `develop`, nombre `tipo/descripcion-corta`, todo en inglés y
el PR hacia `develop`.

```bash
# 1. Haz fork en GitHub y clona tu copia
git clone https://github.com/<tu-usuario>/StarMusic.git
cd StarMusic
bun install
bun run hooks:install

# 2. Apunta al repositorio original para traer develop desde ahí
git remote add upstream https://github.com/Starless-org/StarMusic.git
git fetch upstream

# 3. Crea la rama desde el develop del original, no desde el de tu fork
git switch -c fix/configuration-button upstream/develop

# 4. Antes de abrir el PR, trae lo que entró en develop mientras tanto
git fetch upstream
git rebase upstream/develop

# 5. Empuja a tu fork y abre el PR hacia el develop del original
git push -u origin fix/configuration-button
gh pr create --repo Starless-org/StarMusic --base develop \
  --title "fix(settings): keep the button enabled after saving"
```

Tres cosas que cambian con un fork:

- **El CI no arranca solo la primera vez.** GitHub espera a que alguien del
  equipo apruebe los workflows de quien contribuye por primera vez. Si tu PR
  muestra los checks en espera, no es un error: falta esa aprobación.
- **Deja marcado *Allow edits by maintainers*** al abrir el PR. Así el equipo
  puede corregir un detalle en tu rama sin pedirte otra vuelta.
- **El `develop` de tu fork no hace falta.** Se queda viejo y no importa: tus
  ramas salen siempre de `upstream/develop`.

#### Arreglos urgentes (`hotfix/`)

Una rama `hotfix/` también sale de `develop` y vuelve a `develop` por un PR; la
única diferencia es que justo después sale una versión de parche (ver
[Publicar una versión](#publicar-una-versión)). Sacarla de `main` dejaría en
`main` un arreglo que `develop` no tiene, y la versión siguiente lo desharía sin
avisar.

#### Publicar una versión

Una versión pasa por una rama y un PR como cualquier otro cambio, y
[star](https://github.com/Starless-org/Star) hace las dos mitades:

```bash
git switch develop && git pull
bun run release minor     # revisa, crea release/<versión>, sube, commitea, empuja y abre el PR
bun run release finish    # con el CI en verde: squash con la versión sola, y el tag
```

**Pregunta antes de escribir.** No corre si el repositorio no está en orden, y
después pregunta antes de mover el número:

- estar en `develop`, al día con `origin` y sin cambios fuera del changelog;
- los cuatro manifiestos coinciden;
- el tag `v<versión>` y la rama `release/<versión>` todavía no existen;
- `CHANGELOG.md` tiene notas, bajo `## [Sin publicar]` o `## [<versión>]`.

Antes de preguntar corre la puerta de calidad (`"star": { "gate" }` en
`package.json`: lint, typecheck, tests y `cargo test --lib -p star-music -p star-core`). La entrada de
`src/lib/changelog.ts`, en los dos idiomas, se copia a mano en la rama
`release/<versión>`: star no la conoce.

Si no le das un nivel, pregunta cuál es —patch, minor o major— y explica qué
significa cada uno. El número nunca lo decide el diff: es una afirmación sobre
el producto (ver [ROADMAP.md](ROADMAP.md#cómo-se-numeran-las-versiones)). Una
beta es lo mismo con un sufijo: `bun run release minor --beta`.

`release finish` mergea el PR por su cuenta para que el asunto sea la versión
sola: el squash del botón de GitHub agrega ` (#42)`, y el workflow de release
rechaza ese commit. El tag va sobre el commit que entró en `develop`, y
empujarlo arranca el workflow de release.

Para llevar la versión a `main`, abre un PR de `develop` a `main` titulado con
la versión sola y mergéalo con *Create a merge commit*, editando el título del
merge commit para que sea la versión. Ese PR nunca se hace squash: `main` tiene
que contener los mismos commits que `develop`.

```bash
gh pr create --base main --head develop --title "0.7.0"
```

#### Qué hace cumplir esto

- **El hook `pre-push`** rechaza un push a `develop` o `main` y un nombre de
  rama que no sigue la convención. Se prende con el mismo
  `bun run hooks:install` que el hook de los mensajes de commit.
- **El job `Branch name` del CI** corre la misma regla en cada pull request
  (`star lint branch`) y comprueba además que el PR vaya a `develop`, o a `main`
  desde `develop`.
- **La protección de ramas de GitHub** es lo que hace imposible saltarse la
  regla, porque un hook vive en un clon y `--no-verify` lo esquiva. Quien
  administra el repositorio la configura una vez, en
  *Settings → Branches → Add branch ruleset*, para `develop` y `main`:
  - Exigir un pull request antes del merge.
  - Exigir que pasen los checks: `Lint, typecheck, build`,
    `Version consistency`, `Commit messages`, `Branch name`.
  - Bloquear los force push y el borrado.
  - En `develop`, permitir sólo *Squash merge*; en `main`, sólo *Merge commit*.

El inglés es la única regla que un script no puede comprobar del todo:
`fix/arreglo-boton` tiene una forma válida. Esa parte queda en manos de quien
revisa.

### Los mensajes de commit

El asunto de un commit tiene una de dos formas:

```
tipo(scope): el asunto, en inglés, en minúscula, sin punto final
0.4.0
```

La primera es [Conventional Commits](https://www.conventionalcommits.org/); la
segunda, la versión sola, es la que agrega este proyecto. El alcance es opcional
y es la superficie que se toca: `player`, `library`, `queue`, `lyrics`,
`search`, `updater`, `report`, `auth`, `settings`, `design`, `i18n`, `release`.

| tipo | para qué |
| --- | --- |
| `feat` | algo que antes no existía |
| `fix` | un comportamiento roto que ahora funciona |
| `refactor` | cambia la forma, no lo que hace |
| `perf` | más rápido, o con menos memoria |
| `docs` | documentación |
| `test` | tests |
| `build` | dependencias, empaquetado |
| `ci` | los workflows de `.github/` |
| `chore` | mantenimiento que no es ninguno de los anteriores |
| `style` | formato, sin cambio de comportamiento |
| `revert` | deshacer algo |

El **cuerpo** es libre y es donde va el porqué. Sólo el asunto tiene forma, pero
todo el mensaje —asunto y cuerpo— va en inglés. Los commits viejos con el
cuerpo en español se quedan como están: la historia no se reescribe.

La versión sola se usa en el commit que sube la versión y en el merge a `main`,
y no es un capricho: **GitHub titula la corrida de un tag con el asunto del
commit etiquetado**, no con el nombre del workflow. Un tag sobre un commit cuyo
asunto es una frase larga deja esa frase al lado de la release para siempre, en
la pestaña de Actions y en el historial. Con el asunto `0.4.0` al lado de la
0.4.0, se lee como se espera.

El commit de la versión sale de una rama `release/0.4.0` y llega a `develop`
por un PR titulado `0.4.0`; el PR de `develop` a `main` lleva el mismo título,
y el merge commit también. Los pasos están en
[Publicar una versión](#publicar-una-versión).

La regla está escrita una sola vez, en [star](https://github.com/Starless-org/Star),
y corre en los tres lugares donde puede correr: el hook local (`.githooks/` es
una línea que llama a star), un job del CI y el workflow de release. Se instala
una vez por clon:

```bash
bun run hooks:install
```

### Las notas del changelog

Un PR que cambia algo que la persona usuaria nota escribe su nota **sólo** en
`CHANGELOG.md`, bajo `## [Sin publicar]`, en los dos idiomas. Al publicar, la
rama `release/<versión>` la copia a `src/lib/changelog.ts`. No escribas en
`changelog.ts` desde un PR: no tiene sección sin publicar, así que tu nota caería
dentro de una versión que ya salió.

### El botón de reportar un crash

Los reportes —de crash y de feedback— van al **relay** de `relay/`, un
Cloudflare Worker que tiene el token de GitHub y crea el issue. La app no lleva
ningún token: sólo sabe la dirección del relay, que se mete en el build desde la
variable del repositorio `STAR_MUSIC_REPORT_RELAY`.

Un build local no la tiene, así que el botón abre GitHub en el navegador con el
reporte precargado y tú aprietas "Create". Para probar contra un relay:

```powershell
$env:STAR_MUSIC_REPORT_RELAY = "https://star-music-relay.<cuenta>.workers.dev"
bun run app
```

Cómo se despliega el relay, y por qué existe, está en
[`relay/README.md`](relay/README.md). Sus reglas se prueban con
`bun run relay:test`.

### Reglas que no se negocian

**La versión la mueve star, en los cuatro manifiestos a la vez:**
`package.json`, `src-tauri/tauri.conf.json`, `Cargo.toml` y `Cargo.lock`. Una
versión sale con `bun run release minor` y `bun run release finish` (ver
[`docs/updates.md`](docs/updates.md)); si tocas un solo manifiesto a mano, el
CI lo marca.

**Todo texto pasa por el mapa de traducción.** El español y el inglés se
escriben juntos, en `lib/i18n.ts`, y se redactan para que los dos se lean
naturales, no como traducción el uno del otro. Nunca un texto suelto dentro de
un componente.

**El audio no pasa por la ventana.** El PCM va de librespot al driver del
sistema. Mover el audio a una API del webview rompe la promesa de arranque y la
de memoria, que son las dos razones por las que existe esta app.

**Nada sale sin permiso, y nada va al autor.** La analítica no es un ajuste:
agregarla sería retirar una promesa ya hecha. Lo que sale hacia un servicio que
eligió la persona es una integración con permiso, con las condiciones de
`PRODUCT.md` ("Consented integrations"), y la lista es cerrada. La única que
pasa por un servicio propio es Amigos, con los límites escritos ahí.

**Nada del logo ni de la marca de Spotify.** En ninguna parte: ni en el código,
ni en la documentación, ni en un issue.

### Cuando el trabajo es de diseño

El proyecto usa [Impeccable](https://github.com/pbakaus/impeccable) para las
superficies de UI. El skill vive en `.agent/skills/impeccable/`, y
[`.agent/README.md`](.agent/README.md) explica cómo se actualiza.

```bash
bun run design:detect   # el detector sobre src/
```

Si instalaste el skill y no te aparece, corre `/impeccable doctor`: reporta y
repara lo que no coincide entre los archivos del proyecto y lo que esta versión
del skill espera.

### Pull requests

- Un tema por PR, desde su propia rama y hacia `develop` (ver
  [Ramas y pull requests](#ramas-y-pull-requests)).
- En inglés: el título, la descripción y los comentarios de review.
- El título del PR sigue la convención de los commits, porque con
  *Squash and merge* es el asunto del commit que queda en `develop`.
- Si cambia algo que se nota, una nota en `CHANGELOG.md` (ver
  [Las notas del changelog](#las-notas-del-changelog)).
- Si tocas UI, una captura de antes y otra de después. El diseño se juzga a ojo,
  no leyendo el diff.
- El CI corre lint, typecheck, build, tests, el chequeo de versión, los mensajes
  de commit y el nombre de la rama. Todos tienen que pasar.

**Las plantillas están en `.github/`.** GitHub ofrece una por tipo de PR, así
que al crear uno eliges la que corresponde:

| plantilla | para qué |
| --- | --- |
| `.github/PULL_REQUEST_TEMPLATE.md` | un cambio: un fix, una feature, un doc |
| `.github/PULL_REQUEST_TEMPLATE/release.md` | el PR de la versión: `release/<versión>` → `develop` |
| `.github/PULL_REQUEST_TEMPLATE/public.md` | el PR de la línea pública: `develop` → `main` |

La primera trae la lista de tipos y alcances válidos para el título, que es lo
que siempre se pregunta. Las otras dos se llenan con el número de la versión y
con las notas de `CHANGELOG.md`.

---

## English

Thank you for looking. Star Music is small and tightly specified: the changes
that help most are the ones that respect the constraints already written down.

### Before you start

Read these two files first. They are not decorative documentation: they are the
constraints the code has to respect.

- **[`PRODUCT.md`](PRODUCT.md)**: what the product is, who uses it and what is
  not up for negotiation. Premium is required, nothing leaves without
  permission and the audio never goes through the webview.
- **[`DESIGN.md`](DESIGN.md)**: the visual system and its performance budget.
  If you touch a UI surface, this file says how it is done and what must not
  break.

### Requirements

- [Bun](https://bun.sh) 1.x
- [Rust](https://rustup.rs), 2024 edition
- Windows: Visual Studio Build Tools with *Desktop development with C++*
- Linux: `libwebkit2gtk-4.1-dev`, `libasound2-dev` and the rest of the
  [Tauri prerequisites](https://tauri.app/start/prerequisites/)
- A Premium account, for anything to play

### Getting started

```bash
git clone https://github.com/Starless-org/StarMusic.git
cd StarMusic
bun install
bun run hooks:install      # once per clone: the commit and push hooks
bun run app                # the full app, with Tauri
```

If you are not on the team, you cannot push branches to this repository: clone
your fork instead of the original (see [Contributing from a fork](#contributing-from-a-fork)).

`bun run app:build` fails on purpose until the signing key exists: it is not a
bug. The [README](README.md#the-updater-key) explains why.

### Before opening a PR

```bash
bun run lint          # Biome
bun run typecheck     # tsc --noEmit
bun run version       # the four manifests must agree
bun run test          # the app and relay tests

cd src-tauri
cargo check           # the backend
cargo test --lib -p star-music -p star-core  # above all, the crash report scrubber
```

`cargo test` is not optional now and then: the `report.rs` tests are the only
thing standing between "the log gets scrubbed" and "the log publishes someone's
account name", and that breaks without anyone noticing.

### Branches and pull requests

Nobody commits straight to `develop` or `main`. Every change starts in a new
branch cut from `develop` and goes back to `develop` through a pull request.
`main` only receives `develop`. It is a simplified Git Flow: two long-lived
branches and one short-lived branch per change.

| branch | what it is | who writes to it |
| --- | --- | --- |
| `main` | the public line; every commit on it is a published version | only a PR from `develop` |
| `develop` | integration; the base of every branch and the target of every PR | only PRs, never a direct push |
| `type/short-description` | one change: a fix, a feature, a doc | you |
| `release/<version>` | the commit that bumps the version | whoever publishes |

#### The rules

1. **Never commit or push directly to `develop` or `main`.** Not even a
   one-line fix or a typo.
2. **Every change starts from an up-to-date `develop`**, in a new branch.
3. **One branch, one topic.** If the PR description needs the word "and", it is
   two branches.
4. **Every change goes back to `develop` through a pull request**, with CI
   green before merging.
5. **`main` only receives `develop`**, through a PR, when a version is
   published.
6. **Everything in the repository is written in English:** branch names, commit
   subjects and bodies, PR titles and descriptions, and review comments. The
   only exception is user-facing text, which lives in `lib/i18n.ts` in both
   languages.
7. **A merged branch is deleted.** GitHub can do it automatically
   (*Settings → General → Automatically delete head branches*).

#### Branch names

```
type/short-description
```

- `type` is the same list the commit messages use: `feat`, `fix`, `refactor`,
  `perf`, `docs`, `test`, `build`, `ci`, `chore`, `style`, `revert`, plus
  `hotfix` for an urgent fix to a published version.
- The description is English, lowercase and kebab-case: a few words that say
  *what* is touched. `fix/configuration-button`, not `fix/bug` or
  `fix/arreglo-boton`.
- The whole name is at most 60 characters.
- A version bump is `release/<version>`: `release/0.5.5`.

| you found… | the branch is |
| --- | --- |
| a bug in the settings button | `fix/configuration-button` |
| a new feature: upload a playlist cover | `feat/playlist-cover-upload` |
| outdated docs | `docs/update-release-steps` |
| a slow library load | `perf/library-first-paint` |
| a dependency to bump | `build/bump-tauri-2-9` |
| a crash in the published version | `hotfix/updater-crash-on-start` |

#### The day-to-day flow

Example: there is a bug in the settings button.

```bash
# 1. Start from the latest develop
git switch develop
git pull origin develop

# 2. Create the branch
git switch -c fix/configuration-button

# 3. Work and commit (subjects follow the convention below, in English)
git commit -m "fix(settings): keep the button enabled after saving"

# 4. Before opening the PR, bring in what landed on develop meanwhile
git fetch origin
git rebase origin/develop

# 5. Push the branch and open a PR into develop
git push -u origin fix/configuration-button
gh pr create --base develop --title "fix(settings): keep the button enabled after saving"
```

6. **Merge with *Squash and merge*.** The PR title becomes the only commit on
   `develop`, so the title follows the commit convention too.
   *Create a merge commit* would leave a `Merge pull request #12 from …`
   subject on `develop`, which the commit-message job rejects.
7. Delete the branch (GitHub does it if the setting above is on) and update
   your local copy:

```bash
git switch develop
git pull origin develop
git branch -D fix/configuration-button
```

It is `-D` and not `-d` because the squash creates a new commit on `develop`:
your branch's commits never land there, so git thinks it has unmerged work and
`-d` refuses to delete it. Check that the PR is merged before deleting it.

If you rebased a branch that was already pushed, update it with
`git push --force-with-lease`, never with a bare `--force`. That is only ever
done on your own branch, never on `develop` or `main`.

#### Contributing from a fork

The flow above is for people who can push branches to `Starless-org/StarMusic`.
If you are not on the team, GitHub rejects that push, so you work in your own
fork and open the PR from there. The rules are the same: a branch from
`develop`, named `type/short-description`, everything in English, and the PR
into `develop`.

```bash
# 1. Fork on GitHub and clone your copy
git clone https://github.com/<your-username>/StarMusic.git
cd StarMusic
bun install
bun run hooks:install

# 2. Point at the original repository to get develop from there
git remote add upstream https://github.com/Starless-org/StarMusic.git
git fetch upstream

# 3. Create the branch from the original's develop, not your fork's
git switch -c fix/configuration-button upstream/develop

# 4. Before opening the PR, bring in what landed on develop meanwhile
git fetch upstream
git rebase upstream/develop

# 5. Push to your fork and open the PR into the original's develop
git push -u origin fix/configuration-button
gh pr create --repo Starless-org/StarMusic --base develop \
  --title "fix(settings): keep the button enabled after saving"
```

Three things change with a fork:

- **CI does not start on its own the first time.** GitHub waits for someone on
  the team to approve the workflows of a first-time contributor. If your PR
  shows the checks waiting, nothing is wrong: that approval is missing.
- **Leave *Allow edits by maintainers* checked** when you open the PR. That way
  the team can fix a small detail on your branch without another round trip.
- **Your fork's `develop` does not matter.** It goes stale and that is fine:
  your branches always start from `upstream/develop`.

#### Urgent fixes (`hotfix/`)

A `hotfix/` branch also starts from `develop` and goes back to `develop` through
a PR; the only difference is that a patch release follows right after (see
[Publishing a version](#publishing-a-version)). Branching from `main` would
leave a fix on `main` that `develop` does not have, and the next release would
quietly undo it.

#### Publishing a version

A version goes through a branch and a PR like any other change, and
[star](https://github.com/Starless-org/Star) does both halves:

```bash
git switch develop && git pull
bun run release minor     # gate, release/<version>, bump, commit, push and PR
bun run release finish    # once CI passes: squash as the bare version, then tag
```

**It asks before it writes.** It refuses to run unless the repository is in
order, and then asks before it moves the number:

- on `develop`, up to date with `origin`, with no changes outside the changelog;
- the four manifests agree;
- the tag `v<version>` and the branch `release/<version>` do not exist yet;
- `CHANGELOG.md` has notes, under `## [Sin publicar]` or `## [<version>]`.

It runs the quality gate (`"star": { "gate" }` in `package.json`: lint,
typecheck, tests and `cargo test --lib -p star-music -p star-core`) before asking. The entry in
`src/lib/changelog.ts`, in both languages, is copied by hand on the
`release/<version>` branch: star does not know about it.

Without a level, it asks which one it is —patch, minor or major— and explains
what each one means. The number is never decided by the diff: it is a statement
about the product (see [ROADMAP.md](ROADMAP.md#cómo-se-numeran-las-versiones)).
A beta is the same with a suffix: `bun run release minor --beta`.

`release finish` merges the PR itself so the subject is the bare version: a
squash from GitHub's button adds ` (#42)`, and the release workflow refuses
that commit. The tag goes on the commit that landed on `develop`, and pushing
it starts the release workflow.

To bring the version to `main`, open a PR from `develop` into `main` titled
with the bare version and merge it with *Create a merge commit*, editing the
merge commit title to the version. That PR is never squashed: `main` has to
contain the same commits as `develop`.

```bash
gh pr create --base main --head develop --title "0.7.0"
```

#### What enforces this

- **The `pre-push` hook** refuses a push to `develop` or `main` and a branch
  name that does not follow the convention. It turns on with the same
  `bun run hooks:install` as the commit-message hook.
- **The `Branch name` CI job** runs the same rule on every pull request
  (`star lint branch`), and also checks that a PR goes into `develop`, or into
  `main` from `develop`.
- **Branch protection on GitHub** is what makes the rule impossible to skip,
  since a hook lives in a clone and `--no-verify` bypasses it. A repository
  admin sets it once, in *Settings → Branches → Add branch ruleset*, for
  `develop` and `main`:
  - Require a pull request before merging.
  - Require status checks to pass: `Lint, typecheck, build`,
    `Version consistency`, `Commit messages`, `Branch name`.
  - Block force pushes and deletions.
  - On `develop`, allow only *Squash merge*; on `main`, only *Merge commit*.

English is the one rule a script cannot fully check: `fix/arreglo-boton` has a
valid shape. That part is on the reviewer.

### Commit messages

The subject of a commit takes one of two forms:

```
type(scope): the subject, in English, lowercase, no trailing period
0.4.0
```

The first is [Conventional Commits](https://www.conventionalcommits.org/); the
second, the bare version, is what this project adds. The scope is optional and
names the surface being touched: `player`, `library`, `queue`, `lyrics`,
`search`, `updater`, `report`, `auth`, `settings`, `design`, `i18n`, `release`.

| type | what for |
| --- | --- |
| `feat` | something that did not exist before |
| `fix` | broken behaviour that now works |
| `refactor` | changes the shape, not what it does |
| `perf` | faster, or with less memory |
| `docs` | documentation |
| `test` | tests |
| `build` | dependencies, packaging |
| `ci` | the workflows in `.github/` |
| `chore` | maintenance that is none of the above |
| `style` | formatting, no change in behaviour |
| `revert` | undoing something |

The **body** is free-form and it is where the *why* goes. Only the subject has a
shape, but the whole message —subject and body— is written in English. Older
commits with a Spanish body stay as they are: history is not rewritten.

The bare version is used for the commit that bumps the version and for the
merge into `main`, and it is not a whim: **GitHub names a tag's run after the
subject of the tagged commit**, not after the workflow. A tag on a commit whose
subject is a long sentence leaves that sentence next to the release forever, in
the Actions tab and in the history. With `0.4.0` next to 0.4.0, it reads the way
you expect.

The version commit comes from a `release/0.4.0` branch and lands on `develop`
through a PR titled `0.4.0`; the PR from `develop` to `main` has the same title,
and so does its merge commit. The steps are in
[Publishing a version](#publishing-a-version).

The rule is written once, in [star](https://github.com/Starless-org/Star), and
runs in the three places it can: the local hook (`.githooks/` is one line that
calls star), a CI job and the release workflow. It is installed once per clone:

```bash
bun run hooks:install
```

### Changelog notes

A PR that changes something users notice writes its note **only** in
`CHANGELOG.md`, under `## [Sin publicar]`, in both languages. When a version is
published, the `release/<version>` branch copies it into `src/lib/changelog.ts`.
Do not write to `changelog.ts` from a PR: it has no unreleased section, so your
note would land inside a version that already shipped.

### The crash report button

Reports —crashes and feedback— go to the **relay** in `relay/`, a Cloudflare
Worker that holds the GitHub token and creates the issue. The app carries no
token: it only knows the relay's address, which is baked into the build from
the repository variable `STAR_MUSIC_REPORT_RELAY`.

A local build does not have it, so the button opens GitHub in the browser with
the report prefilled and you press "Create". To test against a relay:

```powershell
$env:STAR_MUSIC_REPORT_RELAY = "https://star-music-relay.<account>.workers.dev"
bun run app
```

How the relay is deployed, and why it exists, is in
[`relay/README.md`](relay/README.md). Its rules are tested with
`bun run relay:test`.

### Non-negotiable rules

**star moves the version, in all four manifests at once:** `package.json`,
`src-tauri/tauri.conf.json`, `Cargo.toml` and `Cargo.lock`. A version ships
with `bun run release minor` and `bun run release finish` (see
[`docs/updates.md`](docs/updates.md)); if you edit one manifest by hand, CI
flags it.

**Every string goes through the translation map.** Spanish and English are
written together, in `lib/i18n.ts`, and worded so both read naturally rather
than one being a translation of the other. Never inline in a component.

**The audio never goes through the window.** PCM goes from librespot to the
system driver. Moving the audio to a webview API breaks the startup promise and
the memory promise, which are the two reasons this app exists.

**Nothing leaves without permission, and nothing goes to the author.**
Analytics is not a setting: adding it would mean taking back a promise already
made. What goes out to a service the person chose is a consented integration,
under the conditions in `PRODUCT.md` ("Consented integrations"), and the list is
closed. The only one that goes through a service of our own is Friends, within
the limits written there.

**No Spotify logo or branding.** Nowhere: not in the code, not in the docs, not
in an issue.

### When the work is design

The project uses [Impeccable](https://github.com/pbakaus/impeccable) for UI
surfaces. The skill lives in `.agent/skills/impeccable/`, and
[`.agent/README.md`](.agent/README.md) explains how to update it.

```bash
bun run design:detect   # the detector over src/
```

If you installed the skill and it does not show up, run `/impeccable doctor`: it
reports and repairs any mismatch between the project's files and what this
version of the skill expects.

### Pull requests

- One topic per PR, from its own branch into `develop` (see
  [Branches and pull requests](#branches-and-pull-requests)).
- In English: the title, the description and the review comments.
- The PR title follows the commit convention, because with *Squash and merge*
  it becomes the subject of the commit that lands on `develop`.
- If users will notice the change, a note in `CHANGELOG.md` (see
  [Changelog notes](#changelog-notes)).
- If you touch UI, include a before and an after screenshot. Design is judged by
  eye, not by reading the diff.
- CI runs lint, typecheck, build, tests, the version check, the commit messages
  and the branch name. All of them have to pass.

**The templates live in `.github/`.** GitHub offers one per kind of PR, so pick
the right one when you open it:

| template | what for |
| --- | --- |
| `.github/PULL_REQUEST_TEMPLATE.md` | one change: a fix, a feature, a doc |
| `.github/PULL_REQUEST_TEMPLATE/release.md` | the version PR: `release/<version>` → `develop` |
| `.github/PULL_REQUEST_TEMPLATE/public.md` | the public line PR: `develop` → `main` |

The first one lists the valid types and scopes for the title, which is the
question that always comes up. The other two are filled in with the version
number and the notes from `CHANGELOG.md`.
