# Antra, FLRNCE edition

An unofficial fork of [Antra](https://github.com/anandprtp/Antra) (desktop app, v2.0.0) with a set of UI improvements I built because I use the app a lot and wanted it to feel better. The theme, icons and font are optional choices in the style panel, and none of it changes how downloads work.

The original project README is kept as [README-ANTRA.md](README-ANTRA.md). Antra and its license belong to its author; this fork only adds the work described below.

I offered these changes to the maintainer on Discord. Antra's README says pull requests may not be merged, which is fair, so they live here for anyone who wants them.

## What I added

### 1. Spotify "My Library" rework

![Playlist folders as a tree](docs/flrnce/library-folders-tree.jpg)

- Playlist folders shown as a tree, with open folders and their order remembered
- Three sort modes: Recent, A to Z, and Manual with drag and drop
- Your Mixes and Followed Artists in Grid, List or Details views
- Saved albums grouped by artist, with a Details table (columns with no data are hidden)
- The library is cached locally, so the tab opens instantly and refreshes in the background (the cookie is never stored)
- One shared refresh icon that spins until done, and a "thumbnail not found" picture for broken covers

![Saved albums by artist](docs/flrnce/library-albums-by-artist.jpg)

### 2. Hover performance and in-app mirror status

- Hovering a cover in Discover no longer lags on Linux (a CSS only fix)
- The mirror status chip now opens an in-app window with the full status page (7 and 30 day bars) instead of sending you to the browser

![Mirror status window](docs/flrnce/mirror-status-window.jpg)

### 3. Linework icons

An optional set of seven thin SVG icons for the top bar, drawn in the theme colour. Chosen in the style panel, the default stays the original emoji.

![Linework top bar](docs/flrnce/top-bar-linework.png)

### 4. Paradise Dusk theme (fan-made, bonus)

A dark and light theme in hot pink and orange over deep plum, with a dotted background that lifts under the pointer and ripples on click. It costs nothing while idle and switches off with `prefers-reduced-motion`. It lives in a new "Fan-made Themes" section so it is never mistaken for an Antra original, and it brings JetBrains Mono as a font choice (bundled, SIL OFL).

The dotted background follows the pointer and ripples on every click:

![Paradise Dusk, pointer and click](docs/flrnce/paradise-dusk-cursor-and-click.gif)

![Paradise Dusk](docs/flrnce/theme-paradise-dusk.png)

![Fan-made Themes section](docs/flrnce/themes-panel-fan-made.png)

## Branches

| Branch | What it is |
| --- | --- |
| `all-in-one` | Everything below, merged. The one to build if you want it all |
| `pack1-spotify-library` | Spotify library rework. Base for the others |
| `pack2-hover-perf` | Cheaper cover hover |
| `pack2-mirror-status` | In-app mirror status window |
| `pack3-linework-icons` | Linework icon pack |
| `pack4-paradise-dusk` | Paradise Dusk theme and JetBrains Mono |

Each pack sits on top of pack 1 and works on its own. Build instructions are the same as upstream, see [README-ANTRA.md](README-ANTRA.md).

Tested on Linux (CachyOS). I have not tried Windows or macOS builds.

## Feedback

Questions and ideas are welcome, you can reach me through [flrnce.me](https://flrnce.me).

Made by FLRNCE.
