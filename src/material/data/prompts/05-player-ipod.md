# Prompt 5 — O player iPod: carcaça skeumórfica, tela e motor de reprodução

Você está construindo o projeto "Spotify 3D", um site Astro que exibe uma estante 3D de fitas cassete (Three.js) e, ao abrir uma fita, mostra um player no estilo iPod clássico ao lado dela. Os prompts 1 a 4 já foram executados: a fundação do projeto Astro (layout, fontes, estilos globais), a fita cassete 3D, a tela de coleção e a tela de detalhe já existem e funcionam. Sua tarefa agora é construir **o player iPod**: o markup `<aside class="now-playing">`, todo o CSS dele e toda a lógica de reprodução de áudio. Nada mais.

## Contexto que você pode assumir como já existente

**Arquivo alvo:** `src/pages/index.astro`. Ele é um componente Astro com três partes: o frontmatter (entre `---`), o markup, um bloco `<script>` (módulo, com imports ESM) e um bloco `<style is:global>`. Você vai **adicionar** conteúdo às quatro partes; não reescreva o que já existe.

**O layout `src/layouts/Layout.astro` já carrega**, no `<head>`:
- Google Fonts: `Fraunces` (pesos 400, 600, 700 e itálico 500) e `JetBrains Mono` (400, 500, 700).
- Font Awesome 6.7.2 via `https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css`.

**O frontmatter de `src/pages/index.astro` já contém:**

```astro
---
import Layout from '../layouts/Layout.astro';
import library from '../data/albums.json';

const firstAlbum = library.albums[0];
const firstTrack = firstAlbum?.tracks[0];
---
```

**O formato de `src/data/albums.json`** (usado para renderizar o player) é:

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
    }
  ]
}
```

**Módulos já existentes que o player consome (não os crie, apenas use):**
- `../scripts/tape-shelf.js` exporta `createTapeShelf({ container, albums, onSelect })`, cujo objeto retornado tem, entre outros, o método `setPlayback(index, playing)`.
- `../scripts/solaris-player.js` exporta a classe `SolarisPlayer`, instanciada com um `<canvas>`; tem os métodos `attachAudio(audioElement)`, `prepareAudio()` (pode devolver uma Promise — é o destravamento do AudioContext), `setPlaying(boolean)`, `setActive(boolean)`, `setPalette(palette)` e `destroy()`. A esfera reativa desenhada dentro do canvas é assunto de outro prompt: aqui você apenas reserva o espaço e cria o `<canvas id="solaris-player-canvas">`.
- O bloco `<script>` já declara as variáveis de estado da aplicação: `root` (o `#app`), `catalog`, `albums`, `albumIndex`, `trackIndex`, `isPlaying`, `shuffleEnabled`, `repeatEnabled`, `shelf`, `solarisPlayer` e os helpers `currentAlbum()` / `currentTrack()`. Se algum deles não existir ainda no arquivo, declare-o exatamente como especificado abaixo.

**Contexto de layout já existente (não altere, só saiba que existe):** o `<main class="workspace">` em modo detalhe é `display: grid; grid-template-columns: 1.15fr .85fr;` com `align-items: center`. O player ocupa a segunda coluna. Existe a regra `#app:not(.mode-detail) .now-playing { display: none; }` — o player só aparece na tela de detalhe.

---

## 1. Markup: o `<aside class="now-playing">`

Insira o bloco abaixo dentro do `<main class="workspace">`, **depois** do `<div class="rack-scroll">`. Reproduza a estrutura exatamente, incluindo a ordem dos elementos e os `id`s (o CSS e o JS dependem deles literalmente).

```astro
<aside class="now-playing" aria-label="Reprodução atual">
	<div class="player-shell">
		<span class="player-jack" id="player-jack" aria-hidden="true"><span class="player-jack-sleeve"></span><span class="player-jack-metal"></span></span><span class="player-jack-port" aria-hidden="true"></span>
		<div class="ipod-screen">
		<div class="player-topline">
			<span>LOCAL DECK <b>01</b></span>
			<span class="player-state"><i></i><strong id="player-state">PAUSADO</strong></span>
		</div>
		<div class="solaris-player">
			<canvas id="solaris-player-canvas" aria-label="Esfera Solaris reativa à música"></canvas>
		</div>
		<div class="player-identity">
			<figure class="player-cover">
				<img id="player-cover" src={firstAlbum?.cover} alt={firstAlbum?.title ?? 'Capa do álbum'} />
			</figure>
			<div class="player-heading">
				<span class="player-kicker" id="track-kicker">{firstAlbum?.artist ?? ''}</span>
				<h2 id="album-name">{firstAlbum?.title ?? ''}</h2>
				<p><span id="album-year">{firstAlbum?.year ?? ''}</span><span>FITA ORIGINAL · SIDE A</span></p>
			</div>
		</div>
		<div class="now-playing-track">
			<div><span class="np-label">TOCANDO AGORA</span><span class="np-index">FAIXA <b id="track-number">01</b></span></div>
			<strong id="track-name">{firstTrack?.title ?? ''}</strong>
		</div>
		<div class="track-list-head"><span>FAIXAS DA FITA</span><span id="track-count">00 FAIXAS</span></div>
		<div class="track-list" id="track-list"></div>
		<div class="progress-row"><span id="current-time">0:00</span><input id="progress-control" class="progress" type="range" min="0" max="100" value="0" step="0.1" aria-label="Progresso da faixa" /><span id="total-time">{firstTrack?.duration ?? '0:00'}</span></div>
		</div>
		<div class="player-controls">
			<button class="icon-button" id="shuffle-button" type="button" aria-label="Embaralhar playlist" title="Embaralhar playlist"><i class="fa-solid fa-shuffle" aria-hidden="true"></i></button>
			<button class="icon-button" id="previous-button" type="button" aria-label="Faixa anterior" title="Faixa anterior"><i class="fa-solid fa-backward-step" aria-hidden="true"></i></button>
			<button class="play-button" id="play-button" type="button" aria-label="Reproduzir" title="Reproduzir"><i class="fa-solid fa-play" aria-hidden="true"></i></button>
			<button class="icon-button" id="next-button" type="button" aria-label="Próxima faixa" title="Próxima faixa"><i class="fa-solid fa-forward-step" aria-hidden="true"></i></button>
			<button class="icon-button" id="repeat-button" type="button" aria-label="Repetir faixa" title="Repetir faixa"><i class="fa-solid fa-repeat" aria-hidden="true"></i></button>
		</div>
	</div>
</aside>
```

Detalhes que **não** podem mudar:
- O `<span class="player-jack">` e o `<span class="player-jack-port">` são irmãos **coladinhos, sem espaço em branco entre eles no HTML**, e ambos ficam antes da `.ipod-screen`, como filhos diretos de `.player-shell`.
- A `.ipod-screen` engloba **tudo**: topline, solaris, identidade, faixa atual, cabeçalho da lista, lista e barra de progresso. Somente a `.player-controls` fica fora dela.
- Os ícones Font Awesome, um por botão: `fa-solid fa-shuffle` (embaralhar), `fa-solid fa-backward-step` (anterior), `fa-solid fa-play` (play, trocado em runtime por `fa-pause`), `fa-solid fa-forward-step` (próxima), `fa-solid fa-repeat` (repetir).
- O `input[type=range]` tem `min="0" max="100" value="0" step="0.1"` — o progresso é expresso em porcentagem, não em segundos.

---

## 2. CSS

Adicione as regras abaixo ao bloco `<style is:global>` de `src/pages/index.astro`. **Transcreva literalmente**: é uma peça de skeumorfismo, e trocar uma única sombra muda o resultado. Onde há quatro `box-shadow` empilhadas, as quatro precisam existir, na ordem dada.

### 2.1 Contêiner e carcaça

```css
.now-playing { display: flex; flex-direction: column; align-items: center; min-width: 0; }
.player-shell { --jack-left: 84%; position: relative; width: min(100%, 390px); padding: 18px 18px 25px; border: 1px solid #080808; border-radius: 38px; background: linear-gradient(115deg, #161617 0%, #4b4b4e 17%, #252527 45%, #101011 100%); box-shadow: inset 1px 1px 1px rgba(255,255,255,.24), inset -6px -7px 16px rgba(0,0,0,.58), 0 34px 64px rgba(0,0,0,.7), 0 0 0 1px rgba(255,255,255,.12); }
.player-shell::before { position: absolute; inset: 7px; border: 1px solid rgba(255,255,255,.14); border-radius: 32px; content: ''; pointer-events: none; }
```

Leitura das quatro sombras da `.player-shell`, para você não trocar a ordem: (1) `inset 1px 1px 1px rgba(255,255,255,.24)` é o fio de luz na quina superior esquerda; (2) `inset -6px -7px 16px rgba(0,0,0,.58)` é a sombra interna que dá volume ao corpo; (3) `0 34px 64px rgba(0,0,0,.7)` é a sombra projetada que levanta o aparelho da página; (4) `0 0 0 1px rgba(255,255,255,.12)` é o aro claro de 1px em volta de toda a silhueta. O `::before` é a moldura interna, recuada 7px, com raio 32px (o raio externo, 38px, menos os 7px do recuo — mantenha essa relação).

A variável `--jack-left: 84%` é declarada na `.player-shell` e usada pelo jack e pela porta do jack: ela define horizontalmente onde o plugue entra no topo do aparelho. Mudá-la desloca as duas peças juntas.

### 2.2 O jack físico no topo

```css
.player-jack { position: absolute; z-index: 4; top: -39px; left: var(--jack-left); width: 18px; height: 45px; pointer-events: none; }
.player-jack-sleeve { position: absolute; top: 0; left: 1px; width: 16px; height: 20px; border: 1px solid #d5d4d0; border-radius: 4px 4px 2px 2px; background: linear-gradient(90deg, #dad9d5, #fff 42%, #d4d3cf); box-shadow: 0 2px 3px rgba(0,0,0,.38), inset 1px 0 rgba(255,255,255,.75); }
.player-jack-metal { position: absolute; top: 18px; left: 4px; width: 10px; height: 28px; border: 1px solid #d4d3cf; border-radius: 2px 2px 1px 1px; background: linear-gradient(90deg, #d8d7d3, #fff 45%, #d2d1cd); box-shadow: 1px 1px 2px rgba(0,0,0,.42); }
.player-jack-port { position: absolute; z-index: 6; top: -3px; left: calc(var(--jack-left) - 2px); width: 22px; height: 10px; border: 1px solid #070708; border-radius: 4px 4px 2px 2px; background: linear-gradient(180deg, #070708, #29292b 58%, #111113); box-shadow: inset 0 1px rgba(255,255,255,.18), 0 1px 2px rgba(0,0,0,.65); pointer-events: none; }
```

Esse conjunto é **a âncora visual do fio**: um plugue P2 branco/metálico que sai do topo direito do aparelho. A leitura de profundidade depende dos z-index: o jack (`z-index: 4`) fica acima da carcaça, e a porta preta (`z-index: 6`) fica **acima do jack**, cobrindo a base do plugue como se ele estivesse enfiado dentro do aparelho. O corpo branco (`sleeve`) fica em cima e a haste metálica (`metal`) desce por baixo dele, sobrepondo-se 2px (sleeve termina em 20px, metal começa em 18px), de modo que não haja emenda visível. Ambos os gradientes são horizontais (`90deg`) com um brilho branco no meio — é isso que faz o metal parecer cilíndrico.

O elemento `#player-jack` é lido em runtime por outro módulo (o fio Verlet) via `getBoundingClientRect()`; portanto ele **precisa** ter esse id, ficar sempre no DOM enquanto o player está visível e ter dimensões reais (não use `display: none` nem `visibility: hidden` nele).

### 2.3 A tela

```css
.ipod-screen { position: relative; z-index: 1; overflow: hidden; padding: 14px 14px 13px; border: 4px solid #101011; border-radius: 15px; background: radial-gradient(ellipse at 50% 0%, rgba(68,68,72,.42), transparent 46%), linear-gradient(155deg, #111215, #050506 72%); box-shadow: inset 0 0 0 1px rgba(255,255,255,.16), inset 0 12px 22px rgba(255,255,255,.025), 0 2px 2px rgba(255,255,255,.16); }
.ipod-screen::after { position: absolute; top: -46%; left: 9%; width: 35%; height: 130%; background: linear-gradient(110deg, transparent 15%, rgba(255,255,255,.12) 49%, transparent 51%); content: ''; opacity: .45; pointer-events: none; transform: rotate(-14deg); }
```

São **dois** gradientes de fundo empilhados (o radial de luz no topo primeiro, o linear diagonal escuro por baixo) e **três** box-shadows (o aro interno de 1px, o brilho interno superior quase imperceptível e o realce externo de 2px). O `::after` é o reflexo diagonal de vidro, girado `-14deg`; ele é maior que a tela de propósito e só aparece porque a `.ipod-screen` tem `overflow: hidden`.

Todos os blocos internos da tela levam `position: relative; z-index: 1` para ficarem acima do reflexo.

### 2.4 Blocos internos da tela

```css
.player-topline { position: relative; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 10px; border-bottom: 1px solid rgba(255,255,255,.11); color: #8b8d92; font: 8px monospace; letter-spacing: .13em; }
.player-topline b { color: #d9d9d7; font-weight: 400; }
.player-state { display: inline-flex; align-items: center; gap: 6px; color: #d8ded5; }
.player-state i { width: 5px; height: 5px; border-radius: 50%; background: #a8c66c; box-shadow: 0 0 8px #a8c66c; }
.solaris-player { position: relative; z-index: 1; height: 142px; margin: 0 -4px -5px; overflow: hidden; }
.solaris-player canvas { display: block; width: 100%; height: 100%; }
.player-identity { position: relative; z-index: 1; display: grid; grid-template-columns: 54px minmax(0, 1fr); gap: 11px; align-items: center; padding: 11px 0 10px; }
.player-cover { width: 54px; aspect-ratio: 1; margin: 0; overflow: hidden; border: 1px solid #7b7d81; border-radius: 4px; background: #050506; box-shadow: 0 3px 7px rgba(0,0,0,.55); }
.player-cover img { display: block; width: 100%; height: 100%; object-fit: cover; }
.player-heading { min-width: 0; }
.player-kicker { display: block; overflow: hidden; color: #a7a8ab; font: 8px monospace; letter-spacing: .11em; text-overflow: ellipsis; white-space: nowrap; text-transform: uppercase; }
.player-heading h2 { margin: 4px 0 0; overflow: hidden; color: #f1f0ec; font: 600 20px/.98 "Fraunces", Georgia, serif; letter-spacing: -.025em; text-overflow: ellipsis; }
.player-heading p { display: flex; flex-wrap: wrap; gap: 8px; margin: 7px 0 0; color: #86878b; font: 7px monospace; letter-spacing: .08em; }
.player-heading p span:first-child { color: #d7d7d4; }
.now-playing-track { position: relative; z-index: 1; display: flex; flex-direction: column; gap: 5px; padding: 10px 0; border-top: 1px solid rgba(255,255,255,.12); border-bottom: 1px solid rgba(255,255,255,.09); }
.now-playing-track > div, .track-list-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.np-label, .track-list-head { color: #a7a9ad; font: 7px monospace; letter-spacing: .12em; }
.np-index, .track-list-head span:last-child { color: #75767a; font: 7px monospace; letter-spacing: .08em; }
.np-index b { color: #d8d8d5; font-weight: 400; }
.now-playing-track strong { overflow: hidden; color: #f1f0ed; font: 500 15px/1.1 "Fraunces", Georgia, serif; font-style: italic; letter-spacing: -.01em; text-overflow: ellipsis; white-space: nowrap; }
.track-list-head { position: relative; z-index: 1; margin-top: 10px; padding-bottom: 6px; border-bottom: 1px solid rgba(255,255,255,.08); color: #93959a; }
.track-list { position: relative; z-index: 1; display: grid; gap: 3px; margin-top: 5px; max-height: 83px; overflow-y: auto; padding-right: 2px; }
.track-row { display: grid; grid-template-columns: 18px minmax(0, 1fr) 32px; gap: 5px; align-items: center; min-width: 0; padding: 6px 5px; border: 0; border-radius: 2px; color: #aaa9a8; background: transparent; cursor: pointer; text-align: left; transition: background .2s, color .2s; }
.track-row:hover, .track-row.is-active { color: #fff; background: rgba(255,255,255,.11); box-shadow: none; }
.track-row span { color: #77787c; font-size: 7px; }
.track-row strong { overflow: hidden; font: 400 11px/1 "Fraunces", Georgia, serif; text-overflow: ellipsis; white-space: nowrap; }
.track-row small { color: #85868a; font-size: 7px; text-align: right; opacity: .9; }
.progress-row { position: relative; z-index: 1; display: grid; grid-template-columns: 28px 1fr 28px; gap: 7px; align-items: center; margin-top: 9px; color: #9c9da0; font: 7px monospace; }
.progress { width: 100%; height: 12px; margin: 0; appearance: none; cursor: pointer; background: transparent; }
.progress::-webkit-slider-runnable-track { height: 2px; border: 0; background: #535458; }
.progress::-moz-range-track { height: 2px; border: 0; background: #535458; }
.progress::-webkit-slider-thumb { width: 7px; height: 7px; margin-top: -2px; appearance: none; border: 1px solid #bfc0c3; border-radius: 50%; background: #dedede; box-shadow: 0 1px 2px #000; }
.progress::-moz-range-thumb { width: 6px; height: 6px; border: 1px solid #bfc0c3; border-radius: 50%; background: #dedede; }
```

Observações que evitam divergência:
- `.solaris-player` tem `height: 142px` fixo e margens negativas `0 -4px -5px`, para o canvas sangrar levemente nas laterais e encostar no bloco de baixo. O canvas herda 100%/100% e `display: block`.
- `.player-heading h2` **não** tem `white-space: nowrap` (só `overflow: hidden` + `text-overflow: ellipsis`); já `.player-kicker`, `.now-playing-track strong` e `.track-row strong` **têm** `white-space: nowrap`.
- `.track-list` tem `max-height: 83px` com `overflow-y: auto`: a lista rola dentro da tela. Não adicione estilização de scrollbar.
- O thumb do range é diferente entre WebKit (7×7 com `margin-top: -2px` e sombra) e Firefox (6×6 sem margem e sem sombra). Mantenha essa assimetria.
- Os pseudo-seletores de range não podem ser agrupados numa mesma regra com vírgula (navegadores descartam a regra inteira); escreva-os separados, como acima.

### 2.5 A click wheel

```css
.player-controls { position: relative; z-index: 1; width: 202px; height: 202px; margin: 23px auto 0; border: 1px solid #101011; border-radius: 50%; background: radial-gradient(circle at 50% 50%, #303033 0 21%, #171719 22% 23%, transparent 24%), radial-gradient(circle at 32% 22%, #616166, #2f2f32 49%, #171719 100%); box-shadow: inset 2px 3px 5px rgba(255,255,255,.16), inset -5px -7px 9px rgba(0,0,0,.38), 0 7px 12px rgba(0,0,0,.28); }
.icon-button, .play-button { position: absolute; z-index: 2; display: grid; place-items: center; border: 0; color: #e9e9e7; background: transparent; cursor: pointer; text-shadow: 0 1px 1px #000; transition: color .2s, transform .2s; }
.icon-button:hover, .play-button:hover { color: #fff; transform: scale(1.11); }
.icon-button.is-active { color: #f2bd6e; text-shadow: 0 0 10px rgba(242,189,110,.5); }
.icon-button { width: 43px; height: 35px; font-size: 14px; }
.play-button { width: 54px; height: 54px; border: 1px solid rgba(255,255,255,.1); border-radius: 50%; color: #f3f3f0; background: radial-gradient(circle at 34% 26%, #545458, #202023 68%, #151517); box-shadow: inset 1px 2px 3px rgba(255,255,255,.16), 0 3px 7px rgba(0,0,0,.4); font-size: 17px; }
#shuffle-button { top: 8px; left: 50%; transform: translateX(-50%); font-size: 13px; } #previous-button { top: 50%; left: 8px; transform: translateY(-50%); } #next-button { top: 50%; right: 8px; transform: translateY(-50%); } #play-button { top: 50%; left: 50%; transform: translate(-50%, -50%); } #repeat-button { bottom: 8px; left: 50%; transform: translateX(-50%); font-size: 13px; }
#shuffle-button:hover, #repeat-button:hover { transform: translateX(-50%) scale(1.11); } #previous-button:hover { transform: translateY(-50%) scale(1.11); } #next-button:hover { transform: translateY(-50%) scale(1.11); } #play-button:hover { transform: translate(-50%, -50%) scale(1.08); }
```

Pontos críticos:
- São **dois** radial-gradients empilhados, nessa ordem: o primeiro desenha o furo central (disco `#303033` até 21%, um anel `#171719` de 22% a 23% e transparente a partir de 24%); o segundo, por baixo, é o corpo da roda, iluminado de cima à esquerda (`circle at 32% 22%`, de `#616166` a `#2f2f32` em 49% e `#171719` em 100%).
- São **três** box-shadows: luz interna superior esquerda, sombra interna inferior direita e sombra projetada.
- A roda tem 202×202px e `margin: 23px auto 0` — centralizada abaixo da tela.
- Os cinco botões são posicionados em cruz por `position: absolute`: shuffle no topo, previous à esquerda, play no centro, next à direita, repeat embaixo, todos a 8px da borda respectiva.
- **Os hovers repetem o translate original** (`translateX(-50%) scale(1.11)`, etc.). Se você escrever só `scale(...)` no hover, o botão pula para fora do lugar. O play cresce menos (`scale(1.08)`) que os demais (`scale(1.11)`).
- `.icon-button.is-active` (âmbar `#f2bd6e` com glow) é o estado ligado de shuffle e repeat, alternado por JS.

### 2.6 Breakpoint

Dentro do bloco `@media (max-width: 720px)` já existente (crie-o se não existir), acrescente os ajustes do player:

```css
@media (max-width: 720px) {
	.player-shell { padding: 18px; }
	.solaris-player { height: 164px; }
	.player-identity { grid-template-columns: 62px minmax(0, 1fr); gap: 14px; padding: 20px 0 17px; }
	.player-cover { width: 62px; }
	.player-heading h2 { font-size: 27px; }
}
```

No mobile a carcaça perde o padding-bottom extra (fica 18px em todos os lados), a esfera cresce para 164px, a capa vai de 54px para 62px (com o grid acompanhando) e o título do álbum sobe de 20px para 27px. A click wheel **não** muda de tamanho.

---

## 3. JavaScript: o motor de reprodução

Tudo dentro do bloco `<script>` de `src/pages/index.astro`. **Sem nenhuma biblioteca de áudio**: um único `new Audio()` e a API nativa `HTMLMediaElement`.

### 3.1 Referências e estado

```js
const playButton = document.querySelector('#play-button');
const playIcon = playButton?.querySelector('i');
const shuffleButton = document.querySelector('#shuffle-button');
const repeatButton = document.querySelector('#repeat-button');
const playerCover = document.querySelector('#player-cover');
const playerState = document.querySelector('#player-state');
const albumYear = document.querySelector('#album-year');
const trackNumber = document.querySelector('#track-number');
const trackCount = document.querySelector('#track-count');
const progressControl = document.querySelector('#progress-control');
const audio = new Audio();
const solarisCanvas = document.querySelector('#solaris-player-canvas');
const solarisPlayer = solarisCanvas ? new SolarisPlayer(solarisCanvas) : null;
solarisPlayer?.attachAudio(audio);

let albumIndex = 0;
let trackIndex = 0;
let isPlaying = false;
let shuffleEnabled = false;
let repeatEnabled = false;

const albums = catalog.albums || [];
const currentAlbum = () => albums[albumIndex];
const currentTrack = () => currentAlbum()?.tracks?.[trackIndex];
```

O `SolarisPlayer` é importado no topo do módulo: `import { SolarisPlayer } from '../scripts/solaris-player.js';`. O `attachAudio(audio)` é chamado **uma única vez**, logo após a instanciação, para que a esfera possa analisar o mesmo elemento de áudio.

### 3.2 `formatTime`

```js
function formatTime(seconds) {
	if (!Number.isFinite(seconds)) return '0:00';
	return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}
```

Minutos sem zero à esquerda, segundos com dois dígitos. `NaN`/`Infinity` viram `'0:00'`.

### 3.3 `updatePlayer()` — a função que redesenha tudo

```js
function updatePlayer() {
	const album = currentAlbum();
	const track = currentTrack();
	if (!album || !track) return;
	const kicker = document.querySelector('#track-kicker');
	const name = document.querySelector('#track-name');
	const albumName = document.querySelector('#album-name');
	const total = document.querySelector('#total-time');
	const trackList = document.querySelector('#track-list');
	if (playerCover) {
		playerCover.src = album.cover;
		playerCover.alt = `Capa de ${album.title}`;
	}
	if (playerState) playerState.textContent = isPlaying ? 'TOCANDO' : 'PAUSADO';
	if (albumYear) albumYear.textContent = album.year || '';
	if (trackNumber) trackNumber.textContent = String(trackIndex + 1).padStart(2, '0');
	if (trackCount) trackCount.textContent = `${String(album.tracks.length).padStart(2, '0')} FAIXAS`;
	if (kicker) kicker.textContent = album.artist;
	if (name) name.textContent = track.title;
	if (albumName) albumName.textContent = album.title;
	if (total) total.textContent = track.duration || '0:00';
	if (progressControl) progressControl.value = '0';
	if (playIcon) {
		playIcon.classList.toggle('fa-play', !isPlaying);
		playIcon.classList.toggle('fa-pause', isPlaying);
	}
	if (playButton) {
		playButton.setAttribute('aria-label', isPlaying ? 'Pausar' : 'Reproduzir');
		playButton.title = isPlaying ? 'Pausar' : 'Reproduzir';
	}
	shuffleButton?.classList.toggle('is-active', shuffleEnabled);
	repeatButton?.classList.toggle('is-active', repeatEnabled);
	shelf?.setPlayback(albumIndex, isPlaying);
	if (trackList) trackList.innerHTML = album.tracks.map((item, index) => `<button type="button" class="track-row ${index === trackIndex ? 'is-active' : ''}" data-track-index="${index}"><span>${String(index + 1).padStart(2, '0')}</span><strong>${item.title}</strong><small>${item.duration || '—'}</small></button>`).join('');
	trackList?.querySelectorAll('[data-track-index]').forEach((row) => row.addEventListener('click', () => {
		trackIndex = Number(row.dataset.trackIndex);
		loadTrack(true);
	}));
}
```

Regras de comportamento embutidas aqui:
- A lista de faixas é **reconstruída por `innerHTML` a cada chamada** e os listeners de clique são **reanexados logo em seguida**. É intencional: não tente otimizar com delegação de eventos nem preservar nós, porque a marcação `.is-active` da faixa corrente depende dessa reconstrução.
- Cada linha é um `<button>` com `data-track-index`, contendo `<span>` (número com dois dígitos), `<strong>` (título) e `<small>` (duração, ou o travessão `—` quando ausente).
- O botão play troca as classes `fa-play`/`fa-pause` no `<i>` interno e atualiza `aria-label` e `title`.
- `shelf?.setPlayback(albumIndex, isPlaying)` avisa a estante 3D qual fita está tocando (as bobinas giram quando `isPlaying` é `true`).
- `progressControl.value = '0'` zera a barra a cada troca de faixa.
- Se não houver álbum ou faixa, a função sai sem tocar em nada.

### 3.4 `loadTrack(shouldPlay)`

```js
function loadTrack(shouldPlay = false) {
	const track = currentTrack();
	if (!track) return;
	audio.src = track.src;
	audio.load();
	if (shouldPlay) {
		Promise.resolve(solarisPlayer?.prepareAudio()).then(() => audio.play()).then(() => { isPlaying = true; updatePlayer(); }).catch(() => {
			isPlaying = false;
			updatePlayer();
		});
	}
	updatePlayer();
}
```

A corrente `Promise.resolve(solarisPlayer?.prepareAudio()).then(() => audio.play())` existe porque o `AudioContext` da esfera precisa ser destravado **dentro do gesto do usuário e antes** do `play()`; o `Promise.resolve(...)` normaliza o caso em que `prepareAudio()` devolve `undefined` ou o player não existe. O `.catch()` cobre a rejeição de autoplay do navegador voltando a interface para o estado pausado — nunca deixe a UI dizendo "TOCANDO" quando o `play()` falhou. O `updatePlayer()` final roda de forma síncrona, independentemente do resultado da promessa.

### 3.5 Botão play/pause e eventos do elemento de áudio

```js
playButton?.addEventListener('click', () => {
	if (!audio.src) loadTrack();
	if (isPlaying) {
		audio.pause();
		isPlaying = false;
	} else {
		Promise.resolve(solarisPlayer?.prepareAudio()).then(() => audio.play()).then(() => { isPlaying = true; updatePlayer(); }).catch(() => {
			isPlaying = false;
			updatePlayer();
		});
	}
	updatePlayer();
});
audio.addEventListener('play', () => {
	isPlaying = true;
	solarisPlayer?.setPlaying(true);
	updatePlayer();
});
audio.addEventListener('pause', () => {
	isPlaying = false;
	solarisPlayer?.setPlaying(false);
	updatePlayer();
});
```

Os eventos nativos `play` e `pause` são a **fonte de verdade** que sincroniza a esfera: é ali, e só ali, que `solarisPlayer.setPlaying()` é chamado, de modo que qualquer origem da mudança (botão, teclado de mídia, fim de faixa) mantenha esfera, texto de estado e bobinas 3D coerentes.

### 3.6 Próxima, anterior, shuffle e repeat

```js
function getNextTrackIndex() {
	const length = currentAlbum()?.tracks?.length || 1;
	if (!shuffleEnabled || length < 2) return (trackIndex + 1) % length;
	let next = trackIndex;
	while (next === trackIndex) next = Math.floor(Math.random() * length);
	return next;
}

document.querySelector('#next-button')?.addEventListener('click', () => {
	trackIndex = getNextTrackIndex();
	loadTrack(isPlaying);
});

document.querySelector('#previous-button')?.addEventListener('click', () => {
	trackIndex = (trackIndex - 1 + (currentAlbum()?.tracks?.length || 1)) % (currentAlbum()?.tracks?.length || 1);
	loadTrack(isPlaying);
});

shuffleButton?.addEventListener('click', () => {
	shuffleEnabled = !shuffleEnabled;
	updatePlayer();
});

repeatButton?.addEventListener('click', () => {
	repeatEnabled = !repeatEnabled;
	audio.loop = repeatEnabled;
	updatePlayer();
});
```

- O shuffle **nunca devolve a faixa atual**: o `while` sorteia de novo enquanto cair no mesmo índice, e o caso de álbum com uma faixa só é tratado antes (`length < 2` cai no avanço sequencial, evitando laço infinito).
- Sem shuffle, o avanço é circular (`% length`); o retrocesso também é circular, somando `length` antes do módulo para não gerar índice negativo.
- Next e previous passam `isPlaying` para `loadTrack`, ou seja: só continuam tocando se já estavam tocando.
- Repeat é implementado pela propriedade nativa `audio.loop`, não por lógica no evento `ended`.

### 3.7 Progresso e fim de faixa

```js
audio.addEventListener('timeupdate', () => {
	const current = document.querySelector('#current-time');
	if (progressControl) progressControl.value = audio.duration ? String((audio.currentTime / audio.duration) * 100) : '0';
	if (current) current.textContent = formatTime(audio.currentTime);
});
progressControl?.addEventListener('input', () => {
	if (Number.isFinite(audio.duration) && audio.duration > 0) {
		audio.currentTime = (Number(progressControl.value) / 100) * audio.duration;
	}
});
audio.addEventListener('ended', () => {
	trackIndex = getNextTrackIndex();
	loadTrack(true);
});
```

O range guarda **porcentagem** (0–100), convertida para segundos só no momento do seek; enquanto a duração não for conhecida, ele volta para `'0'`. O `#total-time` **não** é atualizado pelo `timeupdate`: ele mostra a duração escrita no JSON do catálogo. O `ended` encadeia a próxima faixa já tocando (`loadTrack(true)`), respeitando o shuffle — e, com `repeat` ligado, o `ended` nem chega a disparar, porque `audio.loop` reinicia sozinho.

### 3.8 Inicialização

No final do bloco `<script>`, depois de todos os listeners, chame `updatePlayer()` uma vez para preencher a tela com o primeiro álbum.

---

## 4. Contratos que este componente estabelece

- **Chama para fora:** `shelf.setPlayback(albumIndex, isPlaying)` a cada `updatePlayer()`; `solarisPlayer.setPlaying(boolean)` nos eventos `play`/`pause`; `solarisPlayer.prepareAudio()` antes de todo `audio.play()`; `solarisPlayer.attachAudio(audio)` uma vez na inicialização.
- **Expõe para fora:** o elemento `#player-jack`, cuja posição na tela (`getBoundingClientRect()`) é lida por outro módulo para ancorar um fio desenhado em SVG; o `<canvas id="solaris-player-canvas">`, consumido pelo `SolarisPlayer`; e as funções `loadTrack()` / `updatePlayer()`, chamadas pela navegação entre telas quando um álbum é aberto ou trocado.
- **Não** implemente: a visualização dentro do canvas Solaris, o fio que sai do jack, a estante 3D ou o roteamento entre coleção e detalhe — tudo isso vem de outros prompts.

Ao terminar, verifique: a carcaça tem quatro box-shadows; a tela tem dois gradientes de fundo, três box-shadows e o reflexo a -14deg; a click wheel tem dois radial-gradients e três box-shadows; os cinco hovers dos botões preservam seus translates; e os três pseudo-elementos de range estão em regras separadas.

---
