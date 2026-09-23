# Prompt 3 — Tela de coleção: a pilha vertical de fitas

O projeto **Spotify 3D** já existe com a fundação do prompt 1 (Astro, `three`, `src/layouts/Layout.astro`, `src/data/albums.json` com 8 álbuns, tema global `#201819`/`#f1eadf`, fonte mono padrão, variável `--tint`) e com o módulo do prompt 2, `src/scripts/tape-shelf.js`, que exporta:

```js
createTapeShelf({ container, albums, onSelect, layout = 'stack' })
```

e devolve um objeto com os métodos `setScroll(progress)`, `setPlayback(index, playing)`, `enter(index)`, `exit()`, `getFocusedCableAnchor()` e `destroy()`. Dentro dele já existem as constantes da fita: `SPINE_WIDTH = 4.25`, `SPINE_HEIGHT = 0.52`, `SPINE_DEPTH = SPINE_WIDTH / 1.56`.

Sua tarefa agora é a **primeira tela**: a coleção — uma pilha vertical de fitas cassete que o usuário percorre rolando a página. Escreva tudo em português do Brasil.

---

#### 1. Disposição das fitas no espaço 3D

Dentro de `createTapeShelf`, com `layout = 'stack'` (o padrão), calcule o empilhamento vertical:

```js
const isShelfLayout = layout === 'shelf';
const GAP = 0.4;                                  // constante de módulo
const totalHeight = albums.length * SPINE_HEIGHT + Math.max(albums.length - 1, 0) * GAP;
const startY = totalHeight / 2 - SPINE_HEIGHT / 2;
```

Cada fita é um `Group` (contendo o mesh do casco) posicionado em:

```js
const baseY = isShelfLayout ? -0.35 + ((index % 3) - 1) * 0.025 : startY - index * (SPINE_HEIGHT + GAP);
const baseX = isShelfLayout ? /* ...prompt 9... */ : 0;
group.position.set(baseX, baseY, 0);
group.rotation.z = isShelfLayout ? Math.PI / 2 : 0;
group.userData.baseX = baseX;
group.userData.baseY = baseY;
group.userData.albumIndex = index;
```

No layout `stack`, portanto: `baseX = 0`, `rotation.z = 0`, e as fitas descem de `startY` (o topo da pilha, álbum de índice 0) para baixo com passo `SPINE_HEIGHT + GAP = 0.92`. Com 8 álbuns, `totalHeight = 8*0.52 + 7*0.4 = 6.96` e `startY = 3.22`.

Guarde também:

```js
const scrollSpan = isShelfLayout ? 0 : Math.max(totalHeight - SPINE_HEIGHT, 0);
```

`scrollSpan` (6.44 com 8 álbuns) é a distância que a câmera percorre do topo ao fim da pilha.

#### 2. Câmera e a inclinação de pilha de livros

```js
const camera = new PerspectiveCamera(36, 1, 0.1, 100);
...
const CAMERA = {
    list: isShelfLayout ? { position: [0, 0, 10.4], fov: 32 } : { position: [0, 0, 9.6], fov: 32 },
    detail: { position: [0, 0.05, 10.8], fov: 36 },
};
camera.position.set(...CAMERA.list.position);
```

O `PerspectiveCamera` nasce com fov 36, mas o loop de animação interpola o fov até o alvo do modo atual — no modo `list` do layout `stack` isso é **fov 32, posição [0, 0, 9.6]**.

Duas constantes de módulo governam o olhar da coleção:

```js
// Inclinação fixa para baixo, aplicada à CÂMERA (não a cada fita) — é isso que
// revela continuamente uma fatia da face superior de cada fita enquanto você
// rola, do jeito que uma pilha de livros vista de cima faz.
const LIST_PITCH = -0.26;
// A câmera da lista olha para baixo para expor a face de cima das fitas. Sem
// esta compensação vertical, a primeira fita é projetada contra a borda
// superior da viewport em vez de começar no meio do quadro de abertura.
const LIST_CAMERA_OFFSET = 2.1;
```

**Por que o pitch vai na câmera e não em cada fita:** se cada `Group` fosse rotacionado em X, todas as fitas mostrariam a face superior com o *mesmo* ângulo, e o efeito seria o de peças isoladas tombadas, não o de uma pilha. Aplicando `-0.26 rad` (≈ -14,9°) à câmera, a perspectiva faz o ângulo aparente variar conforme a fita está acima, no centro ou abaixo do eixo óptico: as de cima mostram muito da face impressa, as do centro mostram uma fatia, as de baixo quase nada. É exatamente esse gradiente que produz a leitura de "pilha de livros" / lombadas empilhadas, e ele acompanha o scroll de graça, sem nenhum cálculo por item.

`LIST_CAMERA_OFFSET = 2.1` é somado ao Y da câmera **apenas** no layout `stack`: como a câmera olha para baixo, o centro do quadro cai abaixo do ponto para onde ela aponta; sem o offset a fita do topo nasceria colada na borda superior da tela.

#### 3. O loop de animação: alvos e interpolações

Use `renderer.setAnimationLoop(animate)` e um `Clock` do Three (`const delta = Math.min(clock.getDelta(), 0.05);`). O trecho de câmera do loop, literal:

```js
const camTarget = CAMERA[mode];
const listY = startY - scrollProgress * scrollSpan;
const targetY = mode === 'list' ? listY + (isShelfLayout ? 0 : LIST_CAMERA_OFFSET) : camTarget.position[1];
camera.position.x += (camTarget.position[0] - camera.position.x) * 0.1;
camera.position.y += (targetY - camera.position.y) * 0.12;
camera.position.z += (camTarget.position[2] - camera.position.z) * 0.1;
if (Math.abs(camera.fov - camTarget.fov) > 0.01) {
    camera.fov += (camTarget.fov - camera.fov) * 0.1;
    camera.updateProjectionMatrix();
}
const targetPitch = mode === 'list' && !isShelfLayout ? LIST_PITCH : 0;
camera.rotation.x += (targetPitch - camera.rotation.x) * 0.12;
```

Ou seja: **X e Z da câmera com fator 0.1, Y com 0.12, fov com 0.1 (e só chama `updateProjectionMatrix` quando a diferença passa de 0.01), pitch com 0.12.**

Depois, para cada `group` da pilha, os alvos do modo lista:

```js
const index = group.userData.albumIndex;
const isFocused = mode === 'detail' && index === focusIndex;
const isHover = mode === 'list' && index === hoveredIndex;
group.userData.detailParts.forEach((part) => { part.visible = isFocused; });

let targetRotY = 0;
let targetRotX = isHover ? -0.26 : 0;
let targetRotZ = isShelfLayout ? Math.PI / 2 : 0;
let targetZ = isHover ? 0.6 : 0;
let targetY = group.userData.baseY;
let targetX = group.userData.baseX || 0;
let targetScale = 1;
let targetOpacity = 1;

// (o bloco `if (mode === 'detail') { ... }` é assunto do prompt 4)

group.rotation.y += (targetRotY - group.rotation.y) * 0.12;
group.rotation.x += (targetRotX - group.rotation.x) * 0.16;
group.rotation.z += (targetRotZ - group.rotation.z) * 0.12;
group.position.z += (targetZ - group.position.z) * 0.14;
group.position.y += (targetY - group.position.y) * 0.14;
group.position.x += (targetX - group.position.x) * 0.14;
const nextScale = group.scale.x + (targetScale - group.scale.x) * 0.14;
group.scale.setScalar(nextScale);
group.userData.opacity += (targetOpacity - group.userData.opacity) * 0.14;
group.userData.materials.forEach((mat) => { mat.opacity = group.userData.opacity; });
```

**Tabela de fatores de lerp — decore e não invente outros:**

| alvo | fator |
| --- | --- |
| `camera.position.x` / `camera.position.z` / `camera.fov` | **0.1** |
| `camera.position.y` / `camera.rotation.x` (pitch) / `group.rotation.y` / `group.rotation.z` | **0.12** |
| `group.position.x` / `group.position.y` / `group.position.z` / `group.scale` / `group.userData.opacity` | **0.14** |
| `group.rotation.x` | **0.16** |

O `rotation.x` é o mais rápido (0.16) de propósito: é a rotação que muda mais visivelmente ao passar o mouse e ao deitar a fita no modo detalhe, e um lerp mais lento parece emperrado.

Repare que as fitas **não** repetem `LIST_PITCH` na sua própria rotação: `targetRotX` só sai de zero por causa do hover (`-0.26`, o mesmo valor numérico, aqui aplicado como um "levantar de tampa" da fita sob o cursor) ou do modo detalhe.

Ainda no fim do loop, mantenha o giro dos carretéis (`REEL_SPIN_SPEED = 0.045`) para o álbum em reprodução:

```js
if (index === playingIndex && isPlaying) {
    group.userData.reels.forEach((reel) => { reel.rotation.z -= REEL_SPIN_SPEED * delta * 60; });
}
```

E fecha com `renderer.render(scene, camera);`.

#### 4. Hover e clique (Raycaster)

Estado do módulo: `let mode = 'list'; let focusIndex = -1; let hoveredIndex = -1; let scrollProgress = 0;`

```js
const raycaster = new Raycaster();
const pointer = new Vector2();

function meshesFlat() {
    return spines.map((g) => g.children[0]);   // o mesh do casco é o 1º filho do Group
}

function pointerFromEvent(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

function pick(event) {
    pointerFromEvent(event);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(meshesFlat(), false);
    return hits.length ? hits[0].object.userData.albumIndex : -1;
}
```

Atenção: o raycast usa **apenas** os meshes do casco, com `recursive = false`. As peças internas (janela, carretéis, plugue) não devem capturar o ponteiro. E o `albumIndex` é lido do `userData` do **mesh**, então ao construir a fita copie `albumIndex` tanto para o `Group` quanto para o mesh do casco.

```js
function handleMove(event) {
    if (mode === 'detail') { /* ...prompt 4... */ }
    const index = pick(event);
    hoveredIndex = index;
    renderer.domElement.style.cursor = index >= 0 ? 'pointer' : 'default';
}

function handleLeave() {
    if (isDragging) return;
    hoveredIndex = -1;
    renderer.domElement.style.cursor = 'default';
}

function handleClick(event) {
    if (mode !== 'list') return;
    const index = pick(event);
    if (index >= 0) onSelect?.(index);
}

renderer.domElement.addEventListener('pointermove', handleMove);
renderer.domElement.addEventListener('pointerleave', handleLeave);
renderer.domElement.addEventListener('pointerdown', handlePointerDown);
renderer.domElement.addEventListener('pointerup', handlePointerUp);
renderer.domElement.addEventListener('pointercancel', handlePointerUp);
renderer.domElement.addEventListener('click', handleClick);
```

Efeito de hover, portanto: `rotation.x → -0.26` (a fita inclina, mostrando a face impressa) e `position.z → 0.6` (avança na direção da câmera), ambos com os lerps da tabela acima; cursor vira `pointer`. Só **uma** fita fica em hover por vez (`hoveredIndex` é escalar). Clicar chama `onSelect(index)`, que a página liga a `openAlbum`.

#### 5. Métodos expostos usados por esta tela

```js
setScroll(progress) {
    scrollProgress = Math.min(Math.max(progress, 0), 1);
},
setPlayback(index, playing) {
    playingIndex = index;
    isPlaying = playing;
},
exit() {
    mode = 'list';
    focusIndex = -1;
},
```

`setScroll` recebe **0 = topo da pilha, 1 = fim da pilha** e apenas grava o valor com clamp; quem interpola é o loop.

#### 6. Redimensionamento

```js
function resize() {
    const { clientWidth, clientHeight } = container;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
}

const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(container);
resize();
```

Use `ResizeObserver` no **container**, não `window.resize`: o palco muda de tamanho quando a página alterna entre modo coleção e modo detalhe sem que a janela mude, e o observer pega os dois casos. O terceiro argumento `false` de `setSize` impede o Three de escrever `width`/`height` inline no canvas, deixando o CSS (`width: 100%; height: 100%`) no comando. O renderer é criado com `setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))`, `alpha: true`, `antialias: true`.

O canvas é anexado com estilo inline `display: block; width: 100%; height: 100%`.

---

#### 7. `src/pages/index.astro` — marcação

Crie a página com este esqueleto. Os blocos `#detail-background`, `#cassette-cable` e o `<aside class="now-playing">` são apenas o contrato com os prompts 5, 6 e 7 — deixe a marcação exata indicada, o comportamento deles vem depois. O botão `#back-button` fica no HTML mas está `display: none` fora do modo detalhe.

```astro
---
import Layout from '../layouts/Layout.astro';
import library from '../data/albums.json';

const firstAlbum = library.albums[0];
const firstTrack = firstAlbum?.tracks[0];
---

<Layout title="Spotify 3D / arquivo de escuta">
	<div id="app" data-catalog={JSON.stringify(library)}>
		<div id="detail-background" aria-hidden="true">
			<canvas id="detail-background-canvas"></canvas>
		</div>
		<svg id="cassette-cable" aria-hidden="true">
			<path class="cable-shadow"></path>
			<path class="cable-main"></path>
		</svg>
		<header class="topbar">
			<a class="brand" href="/" aria-label="Spotify 3D, arquivo de escuta">
				<span class="brand-mark" aria-hidden="true"><i class="fa-solid fa-cassette-tape"></i></span>
				<span class="brand-copy">
					<strong>SPOTIFY 3D</strong>
					<small>arquivo de fitas · 001</small>
				</span>
			</a>
			<button class="back-button" id="back-button" type="button" aria-label="Voltar para a coleção">
				<span aria-hidden="true">←</span><span>coleção</span>
			</button>
			<div class="topbar-meta">
				<span class="status-dot"></span>
				<span>LOCAL MODE</span>
				<span class="topbar-divider"></span>
				<span id="clock">00:00:00</span>
			</div>
		</header>
		<nav class="side-rail" aria-label="Navegação da coleção">
			<span class="rail-marker is-active"></span>
			<span class="rail-marker"></span><span class="rail-marker"></span><span class="rail-marker"></span>
			<span class="rail-marker"></span><span class="rail-marker"></span><span class="rail-marker"></span>
			<span class="rail-divider"></span><span class="rail-symbol">?</span>
		</nav>

		<main class="workspace">
			<div class="rack-scroll" id="rack-scroll">
				<div class="stage" id="cassette-rack" aria-label="Coleção de fitas"></div>
			</div>

			<aside class="now-playing" aria-label="Reprodução atual">
				<!-- o iPod é construído no prompt 5 -->
			</aside>
		</main>
	</div>
</Layout>
```

Observações obrigatórias:

- O catálogo inteiro viaja para o cliente como JSON no atributo `data-catalog` do `#app`. O script lê `JSON.parse(root.dataset.catalog || '{"albums":[]}')`. Não use `define:vars` nem fetch.
- O trilho lateral tem **7** `.rail-marker` (o primeiro com `is-active`), depois `.rail-divider` e `.rail-symbol` com o caractere `?`. São puramente decorativos — não há JS ligado neles.
- A marca é um `<a href="/">`: no modo detalhe clicar nela recarrega a coleção.

#### 8. `src/pages/index.astro` — script da coleção

Dentro de `<script>` (módulo empacotado pelo Astro):

```js
import { createTapeShelf } from '../scripts/tape-shelf.js';

const root = document.querySelector('#app');
if (!root) throw new Error('Spotify 3D app root not found');

const catalog = JSON.parse(root.dataset.catalog || '{"albums":[]}');
const rack = document.querySelector('#cassette-rack');
const rackScroll = document.querySelector('#rack-scroll');
const albums = catalog.albums || [];
let albumIndex = 0;
let collectionScrollY = 0;

const shelf = rack && albums.length
    ? createTapeShelf({ container: rack, albums, onSelect: openAlbum })
    : null;
```

`openAlbum(index, { pushUrl = true, autoplay = true } = {})` recebe sua forma final no prompt 4; por ora ela deve, no mínimo: guardar `collectionScrollY = window.scrollY` quando ainda não estamos em modo detalhe, gravar `albumIndex = index`, adicionar `mode-detail` a `root` e chamar `shelf?.enter(index)`.

Liberação de recursos:

```js
// Libera a cena WebGL quando o documento está mesmo indo embora. Manter a cena
// viva para restaurações de bfcache preserva a última posição da estante quando
// o usuário volta com o botão do navegador.
window.addEventListener('pagehide', (event) => {
    if (!event.persisted) {
        shelf?.destroy();
    }
}, { once: true });
```

(nos prompts seguintes esse mesmo handler ganha `detailBackground?.destroy()`, `solarisPlayer?.destroy()` e `tapeCable?.destroy()`.)

**O scroll.** O palco 3D é `position: sticky` e ocupa a viewport inteira; quem cria altura de rolagem é o wrapper `.rack-scroll`, que ganha `height: calc(100svh + var(--rack-extra))` via CSS, com `--rack-extra` calculado em JS:

```js
function viewportHeight() {
    return document.documentElement.clientHeight || window.innerHeight;
}

function updateScroll() {
    if (!shelf || !rackScroll || root.classList.contains('mode-detail')) return;
    const total = Math.max(rackScroll.offsetHeight - viewportHeight(), 0);
    const progress = total > 0 ? window.scrollY / total : 0;
    shelf.setScroll(progress);
}

function syncRackScrollMetrics() {
    if (!rackScroll) return;
    // O percurso em CSS é proporcional à viewport, enquanto o percurso 3D é
    // proporcional à distância entre as fitas. Recalcule quando a viewport
    // mudar, em vez de manter um passo de 260px pensado só para desktop.
    const step = Math.round(Math.max(220, Math.min(300, viewportHeight() * 0.28)));
    const extra = Math.max(albums.length - 1, 0) * step;
    rackScroll.style.setProperty('--rack-extra', `${extra}px`);
    requestAnimationFrame(updateScroll);
}
```

Leia com atenção: o passo é **28% da altura da viewport, limitado ao intervalo [220px, 300px] e arredondado**, multiplicado por **(número de álbuns − 1)**. Com 8 álbuns e uma viewport de 900px: `0.28*900 = 252` → passo 252 → `--rack-extra: 1764px`. `updateScroll` converte `window.scrollY` em progresso 0..1 dividindo pela altura rolável real (`offsetHeight` do wrapper menos a viewport) e repassa para `shelf.setScroll`. O `requestAnimationFrame` no fim de `syncRackScrollMetrics` garante que o progresso seja recalculado só depois do layout aplicar a nova altura.

Trackpads e mouses horizontais:

```js
// Trackpads e mouses horizontais devem continuar navegando a estante vertical.
// Isso mantém a interação natural sem exigir um segundo layout horizontal, que
// tornaria a pilha de fitas mais difícil de ler.
function handleHorizontalWheel(event) {
    if (root.classList.contains('mode-detail')) return;
    const horizontalIntent = Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.shiftKey;
    if (!horizontalIntent || !event.deltaX && !event.deltaY) return;
    event.preventDefault();
    window.scrollBy({ top: event.deltaX || event.deltaY, behavior: 'auto' });
}
```

Isto é: quando o gesto é predominantemente horizontal **ou** o shift está pressionado, o delta horizontal (ou o vertical, se o horizontal for zero) vira rolagem vertical da página. O listener precisa ser registrado com `{ passive: false }` porque chama `preventDefault()`.

Registro dos listeners e inicialização:

```js
window.addEventListener('scroll', updateScroll, { passive: true });
window.addEventListener('wheel', handleHorizontalWheel, { passive: false });
window.addEventListener('resize', syncRackScrollMetrics, { passive: true });
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
syncRackScrollMetrics();
if (!new URLSearchParams(location.search).has('fita')) {
    window.scrollTo(0, 0);
}
updateScroll();
```

O relógio da topbar:

```js
function updateClock() {
    const clock = document.querySelector('#clock');
    if (clock) clock.textContent = new Date().toLocaleTimeString('pt-BR', { hour12: false });
}

setInterval(updateClock, 1000);
updateClock();
```

Formato pt-BR 24h (`HH:MM:SS`), atualizado a cada segundo, com uma chamada imediata para não deixar `00:00:00` no ar.

#### 9. CSS da tela de coleção

Acrescente ao bloco `<style is:global>` de `src/pages/index.astro`, depois das regras base do prompt 1. Valores literais:

```css
.workspace, .topbar { position: relative; z-index: 2; }

.topbar { display: flex; align-items: center; justify-content: space-between; height: 88px; padding: 0 clamp(24px, 4.7vw, 78px); border-bottom: 1px solid rgba(255, 236, 204, .13); }
#app:not(.mode-detail) .topbar { border-bottom-color: transparent; background: linear-gradient(180deg, rgba(20, 15, 14, .38), transparent); position: absolute; top: 0; right: 0; left: 0; z-index: 5; }
#app:not(.mode-detail) .brand, #app:not(.mode-detail) .topbar-meta { opacity: 1; pointer-events: auto; }
#app:not(.mode-detail) .bottom-note { display: none; }
.brand { display: flex; align-items: center; gap: 12px; color: #f2eadc; text-decoration: none; }
.brand-mark { display: grid; place-items: center; width: 42px; height: 42px; border: 1px solid rgba(235, 198, 145, .65); border-radius: 50%; color: #221916; background: #dca262; box-shadow: 0 0 0 4px rgba(220, 162, 98, .1), inset 0 0 0 2px rgba(255, 241, 212, .2); font-size: 18px; transform: rotate(-5deg); transition: transform .25s ease, box-shadow .25s ease; }
.brand:hover .brand-mark { box-shadow: 0 0 0 7px rgba(220, 162, 98, .13), inset 0 0 0 2px rgba(255, 241, 212, .25); transform: rotate(4deg) scale(1.04); }
.brand-copy strong, .brand-copy small { display: block; }
.brand-copy strong { color: #f3e7d1; font: 700 23px/.78 "Fraunces", Georgia, serif; letter-spacing: .035em; }
.brand-copy small { margin-top: 8px; color: #d8ccba; font: 8px/1 "JetBrains Mono", monospace; letter-spacing: .18em; text-transform: uppercase; }
.topbar-meta { display: flex; align-items: center; gap: 10px; color: #dbd5cc; font: 9px "JetBrains Mono", monospace; letter-spacing: .17em; text-shadow: 0 1px 3px #000; }
.status-dot, .live-dot { width: 6px; height: 6px; border-radius: 50%; background: #c7ec7b; box-shadow: 0 0 12px #a8c66c; }
.topbar-divider { width: 1px; height: 17px; margin: 0 8px; background: rgba(255,255,255,.35); }

.side-rail { position: fixed; z-index: 6; top: 50%; left: 34px; display: flex; flex-direction: column; gap: 10px; align-items: center; transform: translateY(-50%); }
.rail-marker { display: block; width: 16px; height: 2px; background: #6d6660; opacity: .7; }
.rail-marker.is-active { width: 17px; background: #f1eadf; opacity: 1; }
.rail-divider { width: 1px; height: 17px; margin-top: 4px; background: #4e4945; }
.rail-symbol { margin-top: 245px; color: #d4cbc0; font: 20px Georgia, serif; }
.mode-detail .side-rail { opacity: 0; pointer-events: none; }

.workspace { max-width: 1510px; margin: 0 auto; }
#app:not(.mode-detail) .workspace { max-width: none; padding: 0; }
#app:not(.mode-detail) .now-playing { display: none; }

.rack-scroll { position: relative; }
#app:not(.mode-detail) .rack-scroll { height: calc(100svh + var(--rack-extra, 0px)); }

.stage { position: relative; width: 100%; }
#app:not(.mode-detail) .stage { position: sticky; top: 0; height: 100svh; }
```

E, no bloco de media query de 720px (declarado uma única vez no fim da folha; o prompt 4 e o prompt 5 acrescentam regras a este mesmo bloco):

```css
@media (max-width: 720px) {
	.topbar { height: 72px; padding: 0 20px; }
	.topbar-meta span:not(.status-dot):not(:last-child) { display: none; }
}
```

Notas sobre o CSS:

- **Modo coleção:** a topbar sai do fluxo (`position: absolute; top:0; right:0; left:0; z-index: 5`), perde a borda inferior e ganha um gradiente `rgba(20,15,14,.38) → transparent` — ela **flutua** sobre o canvas de fitas, que ocupa a viewport inteira. No modo detalhe (prompt 4) ela volta a ser `relative`.
- `--rack-extra` tem fallback `0px` no `calc()` para o layout não quebrar no primeiro frame, antes de o JS rodar.
- `.stage` sticky com `top: 0; height: 100svh` é o que segura o canvas fixo enquanto `.rack-scroll` rola: essa dupla (wrapper alto + palco grudado) é o mecanismo inteiro do scroll-driven 3D. Use `svh`, não `vh`, para não brigar com a barra de endereço em mobile.
- O trilho lateral usa `position: fixed` a 34px da esquerda, centralizado verticalmente por `top: 50%` + `translateY(-50%)`. O `?` tem `margin-top: 245px` — é um deslocamento intencional que o joga para bem abaixo dos marcadores.
- `.status-dot` e `.live-dot` compartilham a mesma regra: bolinha verde `#c7ec7b` de 6px com halo `0 0 12px #a8c66c`. `.live-dot` só é usada na rota `/2` (prompt 9), mas a regra mora aqui.
- A regra `#app:not(.mode-detail) .bottom-note { display: none; }` é mantida por compatibilidade mesmo sem elemento correspondente no HTML atual; não a remova.
- Em telas ≤720px a topbar encolhe para 72px e o meta esconde tudo que não seja o ponto de status e o último filho — ou seja, sobram só a bolinha verde e o relógio; o texto "LOCAL MODE" e o divisor somem.

Ao final, `npm run dev`: abrindo `/` você deve ver o fundo `#201819`, a topbar flutuando, o trilho à esquerda, a pilha de 8 fitas vista de cima em leve inclinação, o cursor virando `pointer` sobre uma fita, a fita inclinando e avançando no hover, e a rolagem da página deslizando a câmera do topo ao fim da pilha. Clicar numa fita entra em modo detalhe (que o prompt 4 vai completar).

---
