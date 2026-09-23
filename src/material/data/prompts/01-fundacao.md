# Prompt 1 — Fundação, dados e identidade visual do projeto "Spotify 3D"

Você vai criar do zero um projeto web chamado **Spotify 3D / arquivo de escuta**: uma estante 3D de fitas cassete, feita em Astro + Three.js, que roda 100% local (sem API do Spotify, sem backend). Este é o **primeiro** de uma sequência de 9 prompts. Neste momento **nada existe ainda**. Sua tarefa aqui é apenas a fundação: scaffolding, dependências, layout HTML base, catálogo de dados e tema global. Não implemente nenhuma cena 3D, nenhuma tela e nenhum player — os prompts seguintes farão isso.

Escreva todo o código e todos os textos de interface em **português do Brasil**.

---

#### 1. Scaffolding e dependências

Crie um projeto Astro mínimo (sem integrações, sem Tailwind, sem framework de UI). Os arquivos de configuração devem ficar exatamente assim:

`package.json`:

```json
{
  "name": "spotify-3d",
  "type": "module",
  "version": "0.0.1",
  "engines": {
    "node": ">=22.12.0"
  },
  "scripts": {
    "dev": "astro dev",
    "build": "astro build",
    "preview": "astro preview",
    "astro": "astro"
  },
  "dependencies": {
    "astro": "^7.2.6",
    "three": "^0.185.1"
  },
  "allowScripts": {
    "esbuild": true
  }
}
```

`astro.config.mjs`:

```js
// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({});
```

`tsconfig.json`:

```json
{
  "extends": "astro/tsconfigs/strict",
  "include": [".astro/types.d.ts", "**/*"],
  "exclude": ["dist"]
}
```

Não há adaptador nem SSR: o site é estático. Todo o JavaScript de interação vive dentro de blocos `<script>` das páginas `.astro` (que o Astro empacota automaticamente como módulos ES) e em módulos ES puros dentro de `src/scripts/`.

Deixe um `.gitignore` padrão do Astro (ignorando `dist/`, `node_modules/`, `.astro/`).

---

#### 2. `src/layouts/Layout.astro`

Único layout do site. Recebe uma prop `title` com valor padrão. Conteúdo exato:

```astro
---
const { title = 'Spotify 3D / arquivo de escuta' } = Astro.props;
---
<!doctype html>
<html lang="pt-BR">
	<head>
		<meta charset="UTF-8" />
		<meta name="viewport" content="width=device-width" />
		<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
		<meta name="generator" content={Astro.generator} />
		<link rel="preconnect" href="https://fonts.googleapis.com" />
		<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
		<link
			href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,500&family=JetBrains+Mono:wght@400;500;700&display=swap"
			rel="stylesheet"
		/>
		<link
			href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css"
			rel="stylesheet"
		/>
		<title>{title}</title>
	</head>
	<body><slot /></body>
</html>

<style>
	:global(html), :global(body) { margin: 0; min-height: 100%; }
</style>
```

Pontos que **não podem** variar:

- `lang="pt-BR"` no `<html>`.
- Os dois `preconnect` para `fonts.googleapis.com` e `fonts.gstatic.com` (este último com `crossorigin`), **antes** do `<link>` da folha de estilo das fontes.
- A URL de fontes traz exatamente duas famílias: **Fraunces** com os eixos `ital,opsz,wght` nas combinações `0,9..144,400`, `0,9..144,600`, `0,9..144,700` e `1,9..144,500` (o último é o itálico peso 500, usado no nome da faixa em reprodução); e **JetBrains Mono** nos pesos `400;500;700`. `display=swap`.
- **Font Awesome 6.7.2 free** via CDN cdnjs (`.../font-awesome/6.7.2/css/all.min.css`). Os ícones usados adiante são `fa-solid fa-cassette-tape`, `fa-solid fa-shuffle`, `fa-solid fa-backward-step`, `fa-solid fa-play`, `fa-solid fa-pause`, `fa-solid fa-forward-step`, `fa-solid fa-repeat`, `fa-solid fa-arrow-right` e `fa-solid fa-hand-pointer`.
- Favicon SVG servido em `public/favicon.svg`. Crie um SVG quadrado simples (viewBox 0 0 128 128) com fundo transparente e um glifo de fita cassete em `#dca262` — ele só precisa existir e carregar sem erro.
- O `<body>` contém apenas `<slot />`. Nenhum wrapper extra.
- O `<style>` do layout é **scoped**, por isso usa `:global(html), :global(body)` para zerar a margem.

---

#### 3. Catálogo: `src/data/albums.json`

Este é o **único** banco de dados do projeto. É importado diretamente nas páginas `.astro` (`import library from '../data/albums.json';`) e serializado para o cliente via atributo `data-catalog`.

Schema do arquivo:

- Raiz: `{ "name": string, "version": number, "albums": Album[] }`
- `Album`: `{ id, title, shortTitle, artist, year, color, accent, ink, cover, tracks }`
  - `id` (string): slug único, usado na URL `?fita=<id>` e como nome do arquivo de capa.
  - `title` (string): título completo, exibido no player.
  - `shortTitle` (string): versão curta, usada na arte impressa da fita 3D quando o título completo não cabe.
  - `artist` (string).
  - `year` (number).
  - `color` (string hex): cor do **corpo/plástico** da fita e cor de fundo da etiqueta.
  - `accent` (string hex): cor de destaque — tarja da etiqueta, `--tint` da interface e semente da paleta.
  - `ink` (string hex): cor da **tipografia impressa** sobre a etiqueta; precisa contrastar com `color`.
  - `cover` (string): caminho absoluto de site para a capa, sempre `/covers/<id>.jpg`.
  - `tracks`: array de `{ title: string, src: string, duration: string }`, com `duration` no formato `M:SS` (texto, não número).

Convenção de assets (siga à risca):

- Capas: `public/covers/<id>.jpg`, imagem quadrada. Referenciadas como `/covers/<id>.jpg`.
- Áudio: `public/audio/<slug-do-artista>/NN-<slug-da-faixa>.mp3` — a pasta usa o **slug do artista** (não o id do álbum), `NN` é o número da faixa com dois dígitos, e o restante é o título da faixa em minúsculas, sem acentos, sem apóstrofos e com hifens no lugar de espaços (`Livin' on a Prayer` → `01-livin-on-a-prayer.mp3`; `Another Brick in the Wall, Pt. 1` → `01-another-brick-in-the-wall-pt-1.mp3`; `Don't` → `01-dont.mp3`).
- Mantenha um `public/audio/.gitkeep` para a pasta existir mesmo sem áudios versionados.
- Se um MP3 não existir, a interface continua funcionando (o `<audio>` simplesmente falha no `play()` e volta para o estado pausado); as capas, porém, devem existir.

Conteúdo **literal** do arquivo (oito álbuns, nesta ordem — a ordem define o empilhamento na estante):

```json
{
  "name": "Arquivo de escuta",
  "version": 2,
  "albums": [
    {
      "id": "guns-n-roses-appetite",
      "title": "Appetite for Destruction",
      "shortTitle": "Appetite",
      "artist": "Guns N' Roses",
      "year": 1987,
      "color": "#171419",
      "accent": "#ed2447",
      "ink": "#f7d879",
      "cover": "/covers/guns-n-roses-appetite.jpg",
      "tracks": [
        { "title": "Paradise City", "src": "/audio/guns-n-roses/01-paradise-city.mp3", "duration": "6:46" },
        { "title": "Welcome to the Jungle", "src": "/audio/guns-n-roses/02-welcome-to-the-jungle.mp3", "duration": "4:33" }
      ]
    },
    {
      "id": "acdc-back-in-black",
      "title": "Back in Black",
      "shortTitle": "Back in Black",
      "artist": "AC/DC",
      "year": 1980,
      "color": "#17181d",
      "accent": "#d8d9dc",
      "ink": "#f3f3ee",
      "cover": "/covers/acdc-back-in-black.jpg",
      "tracks": [
        { "title": "Back in Black", "src": "/audio/acdc/01-back-in-black.mp3", "duration": "4:15" },
        { "title": "Shoot to Thrill", "src": "/audio/acdc/02-shoot-to-thrill.mp3", "duration": "5:17" },
        { "title": "Hells Bells", "src": "/audio/acdc/03-hells-bells.mp3", "duration": "5:12" }
      ]
    },
    {
      "id": "taylor-swift-reputation",
      "title": "reputation",
      "shortTitle": "reputation",
      "artist": "Taylor Swift",
      "year": 2017,
      "color": "#d5d1ca",
      "accent": "#26262b",
      "ink": "#18181c",
      "cover": "/covers/taylor-reputation.jpg",
      "tracks": [
        { "title": "Look What You Made Me Do", "src": "/audio/taylor-swift/01-look-what-you-made-me-do.mp3", "duration": "3:31" }
      ]
    },
    {
      "id": "ed-sheeran-x",
      "title": "x / Multiply",
      "shortTitle": "x / Multiply",
      "artist": "Ed Sheeran",
      "year": 2014,
      "color": "#24d765",
      "accent": "#07130c",
      "ink": "#07130c",
      "cover": "/covers/ed-sheeran-x.jpg",
      "tracks": [
        { "title": "Don't", "src": "/audio/ed-sheeran/01-dont.mp3", "duration": "3:39" }
      ]
    },
    {
      "id": "queen-greatest-hits-ii",
      "title": "Greatest Hits II",
      "shortTitle": "Greatest Hits II",
      "artist": "Queen",
      "year": 1991,
      "color": "#073d4d",
      "accent": "#e9ad36",
      "ink": "#17242a",
      "cover": "/covers/queen-greatest-hits-ii.jpg",
      "tracks": [
        { "title": "Bohemian Rhapsody", "src": "/audio/queen/01-bohemian-rhapsody.mp3", "duration": "5:58" }
      ]
    },
    {
      "id": "pink-floyd-the-wall",
      "title": "The Wall",
      "shortTitle": "The Wall",
      "artist": "Pink Floyd",
      "year": 1979,
      "color": "#e5edf2",
      "accent": "#ef2939",
      "ink": "#213d56",
      "cover": "/covers/pink-floyd-the-wall.jpg",
      "tracks": [
        { "title": "Another Brick in the Wall, Pt. 1", "src": "/audio/pink-floyd/01-another-brick-in-the-wall-pt-1.mp3", "duration": "3:12" }
      ]
    },
    {
      "id": "bon-jovi-greatest-hits",
      "title": "Greatest Hits",
      "shortTitle": "Greatest Hits",
      "artist": "Bon Jovi",
      "year": 2010,
      "color": "#121111",
      "accent": "#e3a631",
      "ink": "#211813",
      "cover": "/covers/bon-jovi-greatest-hits.jpg",
      "tracks": [
        { "title": "Livin' on a Prayer", "src": "/audio/bon-jovi/01-livin-on-a-prayer.mp3", "duration": "4:11" }
      ]
    },
    {
      "id": "blue-swede-hooked-on-a-feeling",
      "title": "Hooked on a Feeling",
      "shortTitle": "Hooked on a Feeling",
      "artist": "Blue Swede",
      "year": 1974,
      "color": "#f2c928",
      "accent": "#4f9ed1",
      "ink": "#17232b",
      "cover": "/covers/blue-swede-hooked-on-a-feeling.jpg",
      "tracks": [
        { "title": "Hooked on a Feeling", "src": "/audio/blue-swede/01-hooked-on-a-feeling.mp3", "duration": "2:48" }
      ]
    }
  ]
}
```

Crie as oito capas em `public/covers/` com exatamente esses nomes de arquivo `.jpg`, quadradas (recomendado 800×800), usando arte própria ou placeholder gerado a partir de `color` + `accent` + `ink` do álbum. Elas **precisam existir** porque a paleta da interface é extraída da imagem em tempo de execução (prompt 7/8) e porque a capa aparece no player.

---

#### 4. `README.md`

Conteúdo exato:

```md
# Spotify 3D / arquivo de escuta

Uma estante 3D para organizar e ouvir uma coleção musical local. A interface usa Astro e CSS 3D; não há integração com a API do Spotify.

## Como adicionar um álbum

1. Coloque a capa quadrada em `public/covers/`.
2. Coloque os arquivos de áudio em `public/audio/<id-do-album>/`.
3. Adicione o álbum em `src/data/albums.json`.

Exemplo:

```json
{
  "id": "meu-album",
  "title": "Meu Álbum",
  "shortTitle": "Meu Álbum",
  "artist": "Minha Banda",
  "year": 2026,
  "color": "#b46e49",
  "cover": "/covers/meu-album.jpg",
  "tracks": [
    {
      "title": "Minha Música",
      "src": "/audio/meu-album/01-minha-musica.mp3",
      "duration": "3:42"
    }
  ]
}
```

## Desenvolvimento

```sh
npm install
npm run dev
```

O player usa o elemento de áudio nativo do navegador. Os caminhos cadastrados podem apontar para MP3, WAV ou OGG.

## Validação

```sh
npm run build
```
```

---

#### 5. Tema global

O tema base vive num bloco `<style is:global>` dentro de `src/pages/index.astro` (a página será criada no prompt 3; se ela ainda não existir, crie-a agora contendo apenas `<Layout title="Spotify 3D / arquivo de escuta"><div id="app"></div></Layout>` e este bloco de estilo, que os prompts seguintes vão preencher). As regras base, literais:

```css
html { background: #201819; }
body { min-width: 0; margin: 0; background: #201819; color: #f1eadf; font-family: "JetBrains Mono", "SFMono-Regular", Consolas, monospace; }
* { box-sizing: border-box; }
button { font: inherit; }

#app { --tint: #886644; position: relative; min-height: 100svh; overflow-x: clip; background: #201819; transition: background 1.1s ease; }
```

Decisões que precisam ser respeitadas em todo o projeto:

- **Fundo institucional `#201819`** (marrom-esverdeado quase preto) e **texto `#f1eadf`** (branco-osso). O mesmo `#201819` aparece em `html` e em `body` para que o "overscroll" do navegador não mostre branco.
- **A fonte padrão do documento é monoespaçada** (`"JetBrains Mono", "SFMono-Regular", Consolas, monospace`). A serifada **Fraunces** é aplicada pontualmente, sempre com o fallback `Georgia, serif`, em títulos, nome do álbum, nome da faixa e nomes de faixas da lista. Nunca troque a fonte padrão do `body` para serifada.
- **`--tint`** é a variável central de cor dinâmica, declarada em `#app` com o valor de partida `#886644`. Ela é reescrita em tempo de execução via `root.style.setProperty('--tint', ...)` quando uma fita é aberta: primeiro imediatamente com o `color` do álbum, depois com o `accent` extraído da capa. Todo efeito de cor variável da interface (o brilho atrás da fita, por exemplo) deve ler `var(--tint)`.
- `overflow-x: clip` em `#app` evita barra horizontal causada por elementos posicionados fora da viewport.
- `transition: background 1.1s ease` em `#app` faz a transição suave entre o fundo sólido da coleção e o fundo transparente (revelando o canvas de fundo) no modo detalhe.
- `* { box-sizing: border-box; }` e `button { font: inherit; }` são globais e não devem ser esquecidos — vários controles dependem disso para não herdar a fonte do sistema.
- `#app.mode-detail` será a classe-chave que alterna a interface inteira entre as duas telas. Não a implemente agora; apenas saiba que ela existe e que praticamente todo seletor do projeto será prefixado por `#app:not(.mode-detail)` (coleção) ou `#app.mode-detail` (detalhe).

---

#### 6. Estrutura final de arquivos do projeto

Ao fim dos 9 prompts o projeto terá exatamente esta estrutura. Crie agora só o que este prompt pede, mas já monte as pastas vazias:

```
astro.config.mjs
package.json
tsconfig.json
README.md
.gitignore
public/
  favicon.svg
  covers/
    guns-n-roses-appetite.jpg
    acdc-back-in-black.jpg
    taylor-reputation.jpg
    ed-sheeran-x.jpg
    queen-greatest-hits-ii.jpg
    pink-floyd-the-wall.jpg
    bon-jovi-greatest-hits.jpg
    blue-swede-hooked-on-a-feeling.jpg
  audio/
    .gitkeep
    guns-n-roses/01-paradise-city.mp3
    guns-n-roses/02-welcome-to-the-jungle.mp3
    acdc/01-back-in-black.mp3
    acdc/02-shoot-to-thrill.mp3
    acdc/03-hells-bells.mp3
    taylor-swift/01-look-what-you-made-me-do.mp3
    ed-sheeran/01-dont.mp3
    queen/01-bohemian-rhapsody.mp3
    pink-floyd/01-another-brick-in-the-wall-pt-1.mp3
    bon-jovi/01-livin-on-a-prayer.mp3
    blue-swede/01-hooked-on-a-feeling.mp3
src/
  data/albums.json
  layouts/Layout.astro
  pages/index.astro
  pages/2.astro
  scripts/tape-shelf.js
  scripts/fluted-background.js
  scripts/solaris-player.js
  scripts/color-palette.js
  scripts/tape-cable.js
```

Repare que a capa do reputation é `taylor-reputation.jpg`, embora o id seja `taylor-swift-reputation` — respeite o campo `cover` do JSON, ele é a fonte da verdade.

---

#### 7. Mapa da sequência (para você saber onde tudo encaixa)

Os prompts seguintes criarão, nesta ordem:

2. `src/scripts/tape-shelf.js` — a fita cassete 3D em Three.js: geometria do casco moldado (`RoundedBoxGeometry`), etiqueta e face impressa desenhadas em `<canvas>` e aplicadas como `CanvasTexture`, carretéis dentados que giram, janela e fita magnética, soquete e plugue do fone. Exporta `createTapeShelf({ container, albums, onSelect, layout })`.
3. `src/pages/index.astro` — **tela de coleção**: pilha vertical de fitas, câmera inclinada, scroll da página traduzido em progresso 3D, hover, topbar e trilho lateral.
4. Ainda em `src/pages/index.astro` — **tela de detalhe**: a fita focada deitando para a câmera, arrastar para girar, grid do workspace, roteamento por `?fita=<id>`.
5. `src/pages/index.astro` + CSS — o **iPod** de vidro e alumínio no lado direito do modo detalhe (`.now-playing`, `.player-shell`, `.ipod-screen`, lista de faixas, click-wheel).
6. `src/scripts/tape-cable.js` — o **fio** SVG que liga o plugue da fita ao jack do iPod.
7. `src/scripts/fluted-background.js` + `src/scripts/color-palette.js` — o **fundo canelado** WebGL do modo detalhe e a extração de paleta da capa.
8. `src/scripts/solaris-player.js` — a **esfera Solaris** reativa ao áudio dentro da tela do iPod.
9. `src/pages/2.astro` — a **estante de lombadas**, rota alternativa `/2`.

Encerre este prompt com `npm install` e `npm run build` passando sem erro.

---
