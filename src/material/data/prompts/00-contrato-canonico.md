# Contrato Canônico

## Arquivos e o prompt que cria cada um
| Arquivo | Criado no |
|---|---|
| `package.json`, `astro.config.mjs`, `tsconfig.json` | 1 |
| `src/layouts/Layout.astro` | 1 |
| `src/data/albums.json` | 1 |
| `public/covers/*`, `public/audio/<artista>/*` | 1 (convenção) |
| `src/scripts/tape-shelf.js` | 2 (modelo) → 3 (câmera/scroll) → 4 (modo detalhe) |
| `src/pages/index.astro` | 3 (markup+coleção) → 4 (detalhe) → 5 (player) |
| `src/scripts/tape-cable.js` | 6 |
| `src/scripts/color-palette.js`, `src/scripts/fluted-background.js` | 7 |
| `src/scripts/solaris-player.js` | 8 |
| `src/pages/2.astro` | 9 |

## Dependências exatas
- `astro` ^7.2.6, `three` ^0.185.1. Nenhuma outra. Node >= 22.12.0.
- `RoundedBoxGeometry` vem de `three/examples/jsm/geometries/RoundedBoxGeometry.js`.

## Nomes que NÃO podem mudar (o prompt seguinte depende deles)

### Módulo da estante
```
export function createTapeShelf({ container, albums, onSelect, layout = 'stack' })
// retorna:
{ getFocusedCableAnchor(), setScroll(progress), setPlayback(index, playing),
  enter(index), exit(), destroy() }
```
`getFocusedCableAnchor()` devolve `{x, y}` em coordenadas de VIEWPORT (ou `null`
fora do modo detalhe), calculado com
`anchor.getWorldPosition(v).project(camera)` + `getBoundingClientRect()`.

### Demais módulos
```
export class TapeCable      { setActive(bool), destroy() }   // new TapeCable({ svg, getTapeAnchor, getPlayerAnchor })
export class FlutedBackground { setPalette(p), setActive(bool), destroy() }
export class SolarisPlayer  { attachAudio(a), prepareAudio(), setPlaying(bool),
                              setActive(bool), setPalette(p), destroy() }
export function extractCoverPalette(src, fallback) // Promise<{top,bottom,accent}>
```
Paleta é sempre `{ top, bottom, accent }` em hex string.

### Variáveis de estado em `index.astro` (declaradas no prompt 3, usadas em 4–8)
`root`, `catalog`, `albums`, `shelf`, `audio`, `albumIndex`, `trackIndex`,
`isPlaying`, `shuffleEnabled`, `repeatEnabled`, `collectionScrollY`,
`tapeCable`, `detailBackground`, `solarisPlayer`, `coverPaletteCache`,
e as funções `currentAlbum()`, `currentTrack()`, `openAlbum()`, `closeAlbum()`,
`updatePlayer()`, `loadTrack()`, `updateScroll()`, `syncCoverPalette()`.

### IDs de DOM
`#app` (com a classe `mode-detail`), `#cassette-rack`, `#rack-scroll`,
`#detail-background-canvas`, `#cassette-cable` (com `.cable-main` e
`.cable-shadow`), `#solaris-player-canvas`, `#player-jack`, `#play-button`,
`#previous-button`, `#next-button`, `#shuffle-button`, `#repeat-button`,
`#track-list`, `#progress-control`, `#back-button`, `#clock`,
`#player-cover`, `#player-state`, `#album-name`, `#album-year`,
`#track-name`, `#track-kicker`, `#track-number`, `#track-count`,
`#current-time`, `#total-time`.

## Camadas de empilhamento (risco apontado pelo agente C)
```
#detail-background   z-index: 0   (fundo WebGL, fixed)
#cassette-cable      z-index: 1   (SVG do fio, fixed)
#app.mode-detail::after z-index: 1 (vinheta)
.workspace, .topbar  z-index: 2   (fita 3D e iPod)
.side-rail           z-index: 6
```
O fio ficar em `z-index: 1` é o que faz ele ser OCLUÍDO pela fita e pelo iPod
em vez de pintado por cima — é o efeito, não um detalhe.

## Fontes (risco apontado pelo agente A)
`Fraunces` (400/500i/600/700) e `JetBrains Mono` (400/500/700) via Google Fonts,
e Font Awesome 6.7.2 via CDN — carregados no `Layout.astro` do PROMPT 1.
As texturas em canvas do PROMPT 2 desenham texto com `"JetBrains Mono"` e
`Georgia` pelo nome; se a fonte não estiver carregada no documento, a lombada
rasteriza com fallback genérico e o resultado muda. O código original não
espera `document.fonts.ready` — reproduza esse comportamento, mas garanta que
o `<link>` das fontes está no `<head>`.

## Idioma e conteúdo
Interface inteira em português do Brasil. Textos literais: "SPOTIFY 3D",
"arquivo de fitas · 001", "LOCAL MODE", "TOCANDO"/"PAUSADO", "FAIXAS DA FITA",
"TOCANDO AGORA", "FITA ORIGINAL · SIDE A", "ARRASTE PARA GIRAR", "coleção".
Relógio com `toLocaleTimeString('pt-BR', { hour12: false })`.
