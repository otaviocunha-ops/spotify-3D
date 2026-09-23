# Prompt 6 — O fio Verlet que liga a fita 3D ao iPod

Você está construindo o projeto "Spotify 3D", um site Astro com uma estante 3D de fitas cassete (Three.js) e um player estilo iPod em HTML/CSS ao lado. Os prompts 1 a 5 já foram executados: a fundação Astro, a fita 3D, a tela de coleção, a tela de detalhe e o player iPod já existem. Falta a peça que amarra os dois mundos: **um cabo de áudio simulado com física de Verlet, desenhado em SVG, que sai do conector da fita cassete renderizada em WebGL e termina no plugue P2 do iPod, que é um elemento do DOM**. Esse é o ponto do design: um extremo do fio vive no mundo 3D e o outro no mundo do documento, e mesmo assim eles parecem fisicamente conectados.

Crie o arquivo `src/scripts/tape-cable.js` e faça a fiação em `src/pages/index.astro` (markup SVG, CSS e instanciação).

## 1. Dependências que já existem (use, não recrie)

- `src/scripts/tape-shelf.js` exporta `createTapeShelf(...)`, e o objeto retornado tem o método **`getFocusedCableAnchor()`**, que devolve `{ x, y }` em coordenadas de tela (pixels do viewport, mesmo referencial de `clientX`/`clientY`) ou `null`. Internamente ele parte de um `THREE.Group` posicionado no conector da fita em foco e faz:

  ```js
  const point = anchor.getWorldPosition(cableWorldPoint).project(camera);
  const rect = renderer.domElement.getBoundingClientRect();
  return {
    x: rect.left + (point.x + 1) * 0.5 * rect.width,
    y: rect.top + (1 - point.y) * 0.5 * rect.height,
  };
  ```

  Ou seja: posição no mundo → projeção NDC pela câmera → conversão para pixels usando o retângulo do canvas. Devolve `null` quando não se está em modo detalhe ou quando não há fita em foco. Se esse método ainda não existir no seu `tape-shelf.js`, implemente-o exatamente assim.
- `src/pages/index.astro` já tem o player iPod com o elemento `<span class="player-jack" id="player-jack">`, o plugue metálico branco que sai do topo da carcaça.

## 2. `src/scripts/tape-cable.js`

### 2.1 Constantes de módulo

```js
const NODE_COUNT = 22;
const GRAVITY = 760;
const ITERATIONS = 7;
const CABLE_SLACK = 1.34;
```

`NODE_COUNT = 22` é o número de nós da corda (contando as duas pontas). `GRAVITY = 760` é aceleração em pixels por segundo ao quadrado. `ITERATIONS = 7` é o número de passadas do solver de distância por frame. `CABLE_SLACK = 1.34` significa que o fio tem 34% mais comprimento do que a distância em linha reta entre as pontas — é isso que produz a barriga pendurada.

### 2.2 Funções auxiliares de módulo

```js
function pointDistance(a, b) {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

function closestNode(points, point) {
	let closest = 1;
	let distance = Infinity;
	for (let index = 1; index < points.length - 1; index += 1) {
		const candidate = pointDistance(points[index], point);
		if (candidate < distance) {
			distance = candidate;
			closest = index;
		}
	}
	return { index: closest, distance };
}
```

`closestNode` percorre de `1` até `points.length - 2`, isto é, **ignora as duas extremidades** — elas são presas e não podem ser agarradas.

### 2.3 A classe

Exporte `class TapeCable` (exportação nomeada, o arquivo é um módulo ESM sem default export). O construtor:

```js
export class TapeCable {
	constructor({ svg, getTapeAnchor, getPlayerAnchor }) {
		this.svg = svg;
		this.getTapeAnchor = getTapeAnchor;
		this.getPlayerAnchor = getPlayerAnchor;
		this.path = svg?.querySelector('.cable-main');
		this.shadow = svg?.querySelector('.cable-shadow');
		this.active = false;
		this.points = [];
		this.previous = [];
		this.pointer = { x: 0, y: 0, vx: 0, vy: 0, active: false };
		this.grabIndex = null;
		this.lastTime = performance.now();
		this.frame = null;
		this.render = this.render.bind(this);
		this.handlePointerMove = this.handlePointerMove.bind(this);
		this.handlePointerDown = this.handlePointerDown.bind(this);
		this.handlePointerUp = this.handlePointerUp.bind(this);
		window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
		window.addEventListener('pointerdown', this.handlePointerDown, { passive: true });
		window.addEventListener('pointerup', this.handlePointerUp, { passive: true });
		window.addEventListener('pointercancel', this.handlePointerUp, { passive: true });
	}
	// ... setActive, getAnchors, reset, handlePointer*, step, draw, render, destroy
}
```

Os quatro listeners são registrados **em `window`** (não no SVG, que tem `pointer-events: none`) e todos com `{ passive: true }`. Os quatro métodos são vinculados com `bind(this)` no construtor porque são usados como callbacks soltos — e é essa referência vinculada que `destroy()` remove.

`setActive(active)`:

```js
setActive(active) {
	this.active = Boolean(active);
	this.svg?.classList.toggle('is-active', this.active);
	if (this.active && this.frame === null) {
		this.lastTime = performance.now();
		this.frame = requestAnimationFrame(this.render);
	}
}
```

Ao ativar, o relógio é rezerado antes do primeiro frame (senão o primeiro `delta` seria gigante) e o laço só é iniciado se não houver um frame pendente. Ao desativar, nada é cancelado explicitamente: o próprio `render` verifica `this.active` e para.

`getAnchors()` chama as duas funções injetadas e devolve `{ tape, player }` **somente se ambas retornarem algo truthy**; caso contrário `null`. É assim que o fio simplesmente não desenha quando não há fita em foco.

```js
getAnchors() {
	const tape = this.getTapeAnchor?.();
	const player = this.getPlayerAnchor?.();
	return tape && player ? { tape, player } : null;
}
```

`reset({ tape, player })` inicializa a corda como um segmento reto entre as âncoras somado a **uma barriga senoidal de 82px**:

```js
reset({ tape, player }) {
	this.points = Array.from({ length: NODE_COUNT }, (_, index) => {
		const progress = index / (NODE_COUNT - 1);
		return {
			x: tape.x + (player.x - tape.x) * progress,
			y: tape.y + (player.y - tape.y) * progress + Math.sin(Math.PI * progress) * 82,
		};
	});
	this.previous = this.points.map((point) => ({ ...point }));
}
```

O `Math.sin(Math.PI * progress)` vale 0 nas pontas e 1 no meio; como `y` cresce para baixo, a corda já nasce pendurada. `this.previous` começa idêntico a `this.points` (velocidade inicial zero).

### 2.4 Ponteiro

```js
handlePointerMove(event) {
	const next = { x: event.clientX, y: event.clientY };
	this.pointer.vx = next.x - this.pointer.x;
	this.pointer.vy = next.y - this.pointer.y;
	this.pointer.x = next.x;
	this.pointer.y = next.y;
	this.pointer.active = true;
}

handlePointerDown(event) {
	if (!this.active || this.points.length < 3) return;
	const hit = closestNode(this.points, event);
	if (hit.distance > 22) return;
	this.grabIndex = hit.index;
	this.pointer.x = event.clientX;
	this.pointer.y = event.clientY;
	this.pointer.vx = 0;
	this.pointer.vy = 0;
}

handlePointerUp() {
	this.grabIndex = null;
}
```

A velocidade do ponteiro é a diferença **por evento**, em pixels, não normalizada por tempo. O raio de agarre é de **22px**: cliques mais longe que isso do nó mais próximo não pegam o fio (e, como o SVG tem `pointer-events: none`, esses cliques seguem para a página normalmente). Ao agarrar, a velocidade do ponteiro é zerada para o fio não sair arremessado. Note que `closestNode(this.points, event)` recebe o próprio `PointerEvent`, que já expõe `.x`/`.y` equivalentes a `clientX`/`clientY` — mantenha assim.

### 2.5 `step(anchors, delta)` — integração e restrições

Assinatura: `step(anchors, delta) { ... }`. Primeiro, `if (this.points.length !== NODE_COUNT) this.reset(anchors);` — é isso que reinicializa a corda na primeira execução e sempre que a contagem de nós divergir.

Depois, **prenda as duas extremidades** nas âncoras e sincronize as posições anteriores delas, para que não acumulem velocidade:

```js
const { tape, player } = anchors;
const first = this.points[0];
const last = this.points.at(-1);
first.x = tape.x;
first.y = tape.y;
last.x = player.x;
last.y = player.y;
this.previous[0] = { ...first };
this.previous[this.previous.length - 1] = { ...last };
```

Em seguida, a **integração de Verlet** para os nós internos (índices 1 a `length - 2`):

```js
for (let index = 1; index < this.points.length - 1; index += 1) {
	const point = this.points[index];
	const prior = this.previous[index];
	const velocityX = (point.x - prior.x) * 0.985;
	const velocityY = (point.y - prior.y) * 0.985;
	prior.x = point.x;
	prior.y = point.y;
	point.x += velocityX;
	point.y += velocityY + GRAVITY * delta * delta;
	if (this.grabIndex === index) {
		point.x = this.pointer.x;
		point.y = this.pointer.y;
		prior.x = point.x - this.pointer.vx * 1.8;
		prior.y = point.y - this.pointer.vy * 1.8;
	} else if (this.pointer.active) {
		const distance = pointDistance(point, this.pointer);
		if (distance < 105) {
			const pull = (1 - distance / 105) * 0.12;
			point.x += this.pointer.vx * pull;
			point.y += this.pointer.vy * pull;
		}
	}
}
```

Detalhes que definem o "toque" do fio:
- A velocidade é a diferença entre posição atual e anterior multiplicada por **0.985** (amortecimento do ar). A posição anterior é atualizada **antes** de mover o ponto — essa ordem é a integração de Verlet correta.
- A gravidade entra como `GRAVITY * delta * delta`, só em `y`.
- O nó agarrado é **fixado** no ponteiro, e sua posição anterior é reescrita como `posição - velocidadeDoPonteiro * 1.8`: ao soltar, o fio herda um chicote proporcional ao movimento da mão.
- Os demais nós sofrem uma **repulsão suave** dentro de um raio de **105px**, com força `(1 - distância / 105) * 0.12` aplicada sobre a velocidade do ponteiro — o fio balança quando o mouse passa perto, sem ser agarrado. Isso só acontece se o ponteiro já se moveu ao menos uma vez (`pointer.active`).

Por fim, a **relaxação de distância**:

```js
const directDistance = pointDistance(tape, player);
const segmentLength = Math.max(13, (directDistance * CABLE_SLACK) / (NODE_COUNT - 1));
for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
	this.points[0].x = tape.x;
	this.points[0].y = tape.y;
	this.points.at(-1).x = player.x;
	this.points.at(-1).y = player.y;
	for (let index = 0; index < this.points.length - 1; index += 1) {
		const a = this.points[index];
		const b = this.points[index + 1];
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		const distance = Math.max(Math.hypot(dx, dy), 0.001);
		const correction = ((distance - segmentLength) / distance) * 0.5;
		const offsetX = dx * correction;
		const offsetY = dy * correction;
		if (index !== 0) {
			a.x += offsetX;
			a.y += offsetY;
		}
		if (index + 1 !== this.points.length - 1) {
			b.x -= offsetX;
			b.y -= offsetY;
		}
	}
}
```

Pontos essenciais: o comprimento de segmento é recalculado **a cada frame** a partir da distância direta entre as âncoras multiplicada por `CABLE_SLACK` e dividida por `NODE_COUNT - 1` (21 segmentos), com piso de **13px** para o fio não colapsar quando fita e iPod estiverem quase colados. As âncoras são re-fixadas **no início de cada uma das 7 iterações**. A correção de `0.5` é dividida entre os dois pontos do segmento, mas **as extremidades nunca são movidas** — daí os testes `index !== 0` e `index + 1 !== this.points.length - 1`. O `Math.max(..., 0.001)` evita divisão por zero quando dois nós coincidem.

### 2.6 `draw()` — o path SVG

```js
draw() {
	if (!this.path || this.points.length < 2) return;
	let d = `M ${this.points[0].x.toFixed(1)} ${this.points[0].y.toFixed(1)}`;
	for (let index = 1; index < this.points.length - 1; index += 1) {
		const point = this.points[index];
		const next = this.points[index + 1];
		const midpointX = (point.x + next.x) * 0.5;
		const midpointY = (point.y + next.y) * 0.5;
		d += ` Q ${point.x.toFixed(1)} ${point.y.toFixed(1)} ${midpointX.toFixed(1)} ${midpointY.toFixed(1)}`;
	}
	const end = this.points.at(-1);
	d += ` T ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
	this.path.setAttribute('d', d);
	this.shadow?.setAttribute('d', d);
}
```

A curva é a técnica clássica de suavização: cada nó interno vira o **ponto de controle** de uma quadrática cujo destino é o **ponto médio** entre ele e o próximo. O fecho usa `T` (quadrática suave, refletindo o controle anterior) até a última âncora, garantindo que o fio chegue exatamente no plugue sem quina. Todos os números são arredondados com **uma casa decimal** (`toFixed(1)`) — isso reduz o tamanho do atributo e o trabalho de reparse, e não é opcional. O **mesmo** `d` é aplicado aos dois paths (traço e sombra).

### 2.7 `render(now)` e `destroy()`

```js
render(now) {
	this.frame = null;
	if (!this.active) return;
	const anchors = this.getAnchors();
	if (anchors) {
		this.step(anchors, Math.min(0.028, (now - this.lastTime) / 1000));
		this.draw();
	}
	this.pointer.vx *= 0.83;
	this.pointer.vy *= 0.83;
	this.lastTime = now;
	this.frame = requestAnimationFrame(this.render);
}

destroy() {
	if (this.frame !== null) cancelAnimationFrame(this.frame);
	window.removeEventListener('pointermove', this.handlePointerMove);
	window.removeEventListener('pointerdown', this.handlePointerDown);
	window.removeEventListener('pointerup', this.handlePointerUp);
	window.removeEventListener('pointercancel', this.handlePointerUp);
}
```

O `delta` é o tempo real do frame em segundos, **limitado a 0.028** (~36 fps): sem esse teto, voltar de uma aba em segundo plano explodiria a simulação. A velocidade do ponteiro é amortecida em **0.83 por frame**, de modo que o empurrão do mouse decai suavemente quando ele para. O `lastTime` é atualizado mesmo quando não há âncoras. `this.frame = null` no começo e reatribuído no fim mantém coerente a checagem de `setActive`.

## 3. Fiação em `src/pages/index.astro`

### 3.1 Markup

Como filho direto de `<div id="app">`, antes do `<header class="topbar">`:

```html
<svg id="cassette-cable" aria-hidden="true">
	<path class="cable-shadow"></path>
	<path class="cable-main"></path>
</svg>
```

A sombra vem **antes** do traço principal na ordem do documento, para ficar por baixo.

### 3.2 CSS

No bloco `<style is:global>`:

```css
/* The cable lives behind the WebGL cassette and iPod. It can be seen in the
 * open space between them, but is naturally occluded where it passes through
 * either object instead of being painted over their surfaces. */
#cassette-cable { position: fixed; z-index: 1; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; opacity: 0; transition: opacity .45s ease; }
#cassette-cable.is-active { opacity: 1; }
.cable-shadow { fill: none; stroke: rgba(0, 0, 0, .52); stroke-linecap: round; stroke-width: 7px; filter: blur(2px); }
.cable-main { fill: none; stroke: #f4f0e8; stroke-linecap: round; stroke-width: 3.5px; filter: drop-shadow(0 1px 0 rgba(255,255,255,.7)) drop-shadow(0 5px 5px rgba(0,0,0,.5)); }
```

O `z-index: 1` é deliberado e **não** deve ser aumentado: o canvas WebGL da estante e o player iPod estão em `z-index: 2` (dentro de `.workspace`), então o fio passa **por trás** deles. O resultado é que ele aparece no vão entre a fita e o aparelho e some ao "entrar" em cada um — uma oclusão de graça, sem máscara. O SVG é `position: fixed` cobrindo o viewport inteiro, com `overflow: visible` (o path pode sair da caixa durante um arrasto), `pointer-events: none` (o SVG nunca rouba cliques da página) e aparece/desaparece por transição de opacidade de `.45s` controlada pela classe `is-active`.

O traço tem duas camadas: uma sombra preta de 7px desfocada em 2px, e o cabo em si, marfim `#f4f0e8` de 3.5px, com um brilho de 1px no topo e uma sombra projetada difusa. Ambos com `fill: none` e `stroke-linecap: round`.

### 3.3 Instanciação

No bloco `<script>`, importe e crie a instância depois que a estante existir:

```js
import { TapeCable } from '../scripts/tape-cable.js';

const cassetteCable = document.querySelector('#cassette-cable');
const playerJack = document.querySelector('#player-jack');
let tapeCable = null;

if (shelf && cassetteCable && playerJack) {
	tapeCable = new TapeCable({
		svg: cassetteCable,
		getTapeAnchor: () => shelf.getFocusedCableAnchor(),
		getPlayerAnchor: () => {
			const rect = playerJack.getBoundingClientRect();
			// The flexible cable meets the top of the rigid plug sleeve, not the
			// iPod body underneath it.
			return { x: rect.left + rect.width / 2, y: rect.top + 2 };
		},
	});
}
```

A âncora do lado do iPod é o **centro horizontal do `#player-jack` e 2px abaixo do seu topo** — ou seja, a ponta superior do plugue rígido, não o corpo do aparelho. Os `+2` importam: sem eles o fio nasce fora da luva metálica e a emenda fica visível.

E ligue o ciclo de vida:
- ao abrir um álbum (entrar no modo detalhe): `tapeCable?.setActive(true);`
- ao fechar o álbum (voltar para a coleção): `tapeCable?.setActive(false);`
- no `pagehide` não persistido, junto dos outros `destroy()` da aplicação: `tapeCable?.destroy();`

## 4. API pública resumida

```js
const cable = new TapeCable({ svg, getTapeAnchor, getPlayerAnchor });
cable.setActive(true);   // liga o rAF e faz o fade-in via classe is-active
cable.setActive(false);  // fade-out; o laço para no próximo frame
cable.destroy();         // cancela o frame e remove os 4 listeners de ponteiro
```

`getTapeAnchor` e `getPlayerAnchor` são funções sem argumentos que devolvem `{ x, y }` em pixels do viewport ou algo falsy. Enquanto qualquer uma delas devolver falsy, o fio simplesmente não é redesenhado (o último `d` permanece, mas o SVG está com opacidade 0 nesse cenário).

Ao terminar, confira os valores: `NODE_COUNT = 22`, `GRAVITY = 760`, `ITERATIONS = 7`, `CABLE_SLACK = 1.34`, amortecimento `0.985`, delta máximo `0.028`, piso de segmento `13`, correção `0.5`, raio de agarre `22`, multiplicador de arremesso `1.8`, raio de repulsão `105`, força `0.12`, decaimento do ponteiro `0.83`, barriga inicial `82`, `toFixed(1)` no path.
