# Prompt 7 — Fundo "Fluted Veil" e a paleta extraída da capa

Você está continuando a construção do projeto Astro **Spotify 3D** (uma estante 3D de fitas cassete com Three.js). Os prompts 1 a 6 já foram executados: o projeto Astro existe, a dependência `three` (versão `^0.185.1`) já está instalada, o catálogo `src/data/albums.json` já existe, a página `src/pages/index.astro` já existe com o markup, o CSS e o `<script>` de controle, e a estante 3D e o player já estão funcionando. Sua tarefa agora é criar dois módulos novos e integrá-los.

O objetivo desta etapa: **o fundo da tela inteira muda de cor conforme a fita escolhida**. Quando o usuário abre um álbum, a capa daquele álbum é analisada, dela é extraída uma paleta de três cores, e essa paleta alimenta um shader GLSL de tela cheia que desenha um "véu canelado" (vidro fluted) atrás de tudo — colunas verticais de vidro que refratam um campo de calor animado. Cada fita produz um fundo diferente.

---

## 1. Arquivo `src/scripts/color-palette.js`

Crie exatamente este módulo. Ele extrai a paleta dominante de uma imagem de capa.

```js
import { Color } from 'three';

const DEFAULT_PALETTE = { top: '#ff6b3d', bottom: '#3366ff', accent: '#f4b45d' };

function colorDistance(a, b) {
	return Math.sqrt(((a.r - b.r) ** 2) + ((a.g - b.g) ** 2) + ((a.b - b.b) ** 2));
}

/** Extract a contrast-friendly palette from the active cassette cover. */
export function extractCoverPalette(src, fallback = {}) {
	const fallbackPalette = { ...DEFAULT_PALETTE, ...fallback };
	if (!src) return Promise.resolve(fallbackPalette);
	return new Promise((resolve) => {
		const image = new Image();
		image.decoding = 'async';
		image.onload = () => {
			try {
				const size = 48;
				const canvas = document.createElement('canvas');
				canvas.width = size;
				canvas.height = size;
				const context = canvas.getContext('2d', { willReadFrequently: true });
				if (!context) throw new Error('Canvas de paleta indisponível');
				context.drawImage(image, 0, 0, size, size);
				const pixels = context.getImageData(0, 0, size, size).data;
				const buckets = new Map();
				for (let index = 0; index < pixels.length; index += 4) {
					if (pixels[index + 3] < 128) continue;
					const red = Math.min(255, Math.round(pixels[index] / 24) * 24);
					const green = Math.min(255, Math.round(pixels[index + 1] / 24) * 24);
					const blue = Math.min(255, Math.round(pixels[index + 2] / 24) * 24);
					const color = new Color(`rgb(${red}, ${green}, ${blue})`);
					const max = Math.max(red, green, blue);
					const min = Math.min(red, green, blue);
					const saturation = max ? (max - min) / max : 0;
					const key = `${red},${green},${blue}`;
					const bucket = buckets.get(key) || { color, count: 0, saturation };
					bucket.count += 1;
					buckets.set(key, bucket);
				}
				const ranked = [...buckets.values()].sort((a, b) => {
					const scoreA = a.count * (0.7 + a.saturation * 1.1);
					const scoreB = b.count * (0.7 + b.saturation * 1.1);
					return scoreB - scoreA;
				});
				const selected = [];
				for (const candidate of ranked) {
					if (selected.every((item) => colorDistance(item.color, candidate.color) > 0.16)) selected.push(candidate);
					if (selected.length === 4) break;
				}
				if (!selected.length) throw new Error('Paleta vazia');
				const byLightness = [...selected].sort((a, b) => a.color.getHSL({}).l - b.color.getHSL({}).l);
				const darkest = byLightness[0].color;
				const brightest = byLightness.at(-1).color;
				const accent = selected.find((item) => item.saturation > 0.26)?.color || brightest;
				resolve({ top: `#${brightest.getHexString()}`, bottom: `#${darkest.getHexString()}`, accent: `#${accent.getHexString()}` });
			} catch {
				resolve(fallbackPalette);
			}
		};
		image.onerror = () => resolve(fallbackPalette);
		image.src = src;
	});
}
```

Pontos que precisam ser respeitados literalmente, porque cada um muda o resultado visual:

- O canvas de amostragem tem **48 × 48** pixels. A capa inteira é reescalada para esse tamanho com `drawImage(image, 0, 0, 48, 48)`; nunca leia o bitmap em tamanho natural. O contexto 2D é criado com `{ willReadFrequently: true }` porque `getImageData` é chamado logo em seguida.
- Pixels com alfa abaixo de **128** são descartados.
- Cada canal é quantizado em **passos de 24** (`Math.round(canal / 24) * 24`, com teto em 255). Isso reduz milhares de tons a poucas dezenas de baldes; o passo 24 é o que decide o quão "grosseira" é a paleta — não troque por 16 nem por 32.
- A chave do balde é a string `"r,g,b"` do valor quantizado. Cada balde guarda um `Color` do Three.js (que já converte de sRGB para o espaço linear interno da biblioteca), o `count` acumulado e a `saturation` calculada no espaço 0–255 como `(max - min) / max` (zero quando `max` é zero).
- A ordenação é por `count * (0.7 + saturation * 1.1)`, decrescente. Ou seja: frequência é a base, mas cores saturadas ganham até 1.8× de peso, de modo que um vermelho vibrante minoritário possa vencer um cinza majoritário.
- A seleção percorre o ranking e só aceita um candidato se ele estiver a uma **distância euclidiana RGB maior que 0.16** de *todas* as cores já selecionadas (a distância é medida sobre os componentes `r`,`g`,`b` normalizados 0–1 do `Color` do Three.js). Para no máximo **4** cores.
- Se nenhuma cor sobreviveu, lança e cai no fallback.
- As selecionadas são reordenadas por **lightness** (`color.getHSL({}).l`, crescente). `bottom` é a mais escura, `top` é a mais clara.
- `accent` é **a primeira cor do ranking original (não do ordenado por lightness)** cuja saturação passa de **0.26**; se nenhuma passar, o accent é a mais clara.
- Qualquer erro — canvas indisponível, imagem de outra origem que suja o canvas (`getImageData` lança `SecurityError`), paleta vazia, `onerror` da imagem — resolve com o `fallbackPalette`, nunca rejeita. A função **sempre** devolve uma Promise resolvida com `{ top, bottom, accent }` em hexadecimal com `#`.
- A paleta padrão do módulo é `{ top: '#ff6b3d', bottom: '#3366ff', accent: '#f4b45d' }` e o segundo argumento `fallback` é mesclado por cima dela (`{ ...DEFAULT_PALETTE, ...fallback }`).

---

## 2. Arquivo `src/scripts/fluted-background.js`

Crie exatamente este módulo.

### 2.1 Imports e constantes

```js
import {
	Color,
	Mesh,
	OrthographicCamera,
	PlaneGeometry,
	Scene,
	ShaderMaterial,
	SRGBColorSpace,
	Vector2,
	WebGLRenderer,
} from 'three';

const DEFAULT_PALETTE = { top: '#6fbd64', accent: '#36a84a', bottom: '#0d4f2c' };
const MAX_PIXEL_RATIO = 1.5;
const TARGET_FRAME_INTERVAL = 1000 / 30;
```

Atenção: a paleta padrão **deste** módulo é verde e é diferente da paleta padrão de `color-palette.js`. Ela só aparece antes da primeira chamada de `setPalette`, e serve de base para o merge `{ ...DEFAULT_PALETTE, ...palette }` (assim uma paleta parcial nunca deixa um uniform indefinido). Mantenha os dois valores diferentes exatamente como está.

### 2.2 O mapeamento da paleta para as 7 cores do gradiente térmico

Este é o coração do "muda de cor conforme a fita". O shader não recebe as três cores da capa: ele recebe **sete** cores, que são os sete degraus de uma rampa térmica (do vazio frio ao branco quente). As três cores da capa são interpoladas entre si para gerar essas sete. Como todas as sete derivam de `top`/`bottom`/`accent`, trocar de fita reescreve a rampa inteira e o fundo inteiro muda de tonalidade sem que a estrutura do desenho mude.

```js
function variantPalette(palette) {
	const deep = new Color(palette.bottom);
	const mid = new Color(palette.accent);
	const top = new Color(palette.top);
	return {
		voidColor: deep.clone().multiplyScalar(0.3),
		plum: deep.clone().lerp(mid, 0.22),
		lavender: mid.clone().lerp(top, 0.2),
		mauve: mid.clone().lerp(top, 0.52),
		deep,
		red: mid.clone().lerp(top, 0.45),
		hot: top.clone().lerp(new Color('#ffffff'), 0.24),
	};
}
```

Leitura degrau a degrau:

- `voidColor` = `bottom` multiplicado por **0.3** — quase preto, tingido pela cor escura da capa. É o fundo das regiões frias.
- `plum` = `bottom` interpolado **22%** na direção do `accent`.
- `lavender` = `accent` interpolado **20%** na direção do `top`.
- `mauve` = `accent` interpolado **52%** na direção do `top`.
- `deep` = o `bottom` puro. Note que ele reaparece **no meio** da rampa (posição 5 de 7), não no começo — é o que cria o "vinco" escuro no miolo do gradiente.
- `red` = `accent` interpolado **45%** na direção do `top`. Fica entre `lavender` e `mauve` em termos de mistura, mas ocupa a faixa quente da rampa.
- `hot` = `top` interpolado **24%** na direção do branco puro — o topo incandescente.

Use `clone()` antes de cada `lerp`/`multiplyScalar`, senão você muta `deep`, `mid` e `top` em cascata. `deep` é o único devolvido sem clone, e é devolvido depois que `plum` já usou sua cópia.

### 2.3 Os shaders — transcreva literalmente

Vertex shader (um quad de tela cheia; a posição já vem em espaço de clipe porque a geometria é um plano 2×2 e a câmera é ortográfica de -1 a 1):

```js
const vertexShader = /* glsl */ `
	void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
```

Fragment shader — copie caractere por caractere:

```js
// Fluted Veil keeps the original vertical-lens character, but folds the field
// with three compact FBM passes instead of recomputing five warped fields per pixel.
const fragmentShader = /* glsl */ `
	precision highp float;
	#define PI 3.14159265
	uniform vec2 uRes;
	uniform float uTime;
	uniform vec3 ucVoid, ucPlum, ucLav, ucMauve, ucDeep, ucRed, ucHot;

	float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
	float noise(vec2 p) {
		vec2 i = floor(p), f = fract(p); float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
		vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
	}
	float fbm(vec2 p) {
		float sum = 0.0, amplitude = 0.5;
		for (int i = 0; i < 4; i++) { sum += amplitude * noise(p); p = p * 2.02 + vec2(11.3, 7.7); amplitude *= 0.5; }
		return sum;
	}
	vec3 heatRamp(float heat) {
		heat = clamp(heat, 0.0, 1.0); vec3 color = ucVoid;
		color = mix(color, ucPlum, smoothstep(0.00, 0.16, heat));
		color = mix(color, ucLav, smoothstep(0.16, 0.40, heat));
		color = mix(color, ucMauve, smoothstep(0.40, 0.55, heat));
		color = mix(color, ucDeep, smoothstep(0.55, 0.68, heat));
		color = mix(color, ucRed, smoothstep(0.68, 0.84, heat));
		return mix(color, ucHot, smoothstep(0.84, 1.00, heat));
	}
	float fieldHeat(vec2 uv) {
		vec2 p = uv - 0.5; p.x *= uRes.x / uRes.y; p *= 2.3;
		float t = uTime * 0.08; vec2 fp = p + vec2(0.0, t * 0.4);
		vec2 warp = vec2(fbm(fp * 1.68), fbm(fp * 1.68 + vec2(3.1, 1.7)));
		float n = fbm(fp * 1.68 + (warp - 0.5) * 1.0);
		float bend = (n * 2.0 - 1.0) * 4.75 + sin(p.x * 1.7 + t) * 0.8;
		float wave = sin(p.y * 6.5 + bend + uTime * 0.34);
		float ridge = pow(max(0.0, 1.0 - abs(wave)), 2.5);
		return 0.1 + (n - 0.5) * 2.0 + ridge * 0.43 + 0.59 * (1.0 - uv.x);
	}
	void main() {
		vec2 uv = gl_FragCoord.xy / uRes;
		float flute = uv.x * 44.0; float fluteIndex = floor(flute); float lens = fract(flute) - 0.5;
		float jitter = (hash(vec2(fluteIndex, 7.3)) - 0.5) * 0.4;
		float refraction = (-sin(lens * PI) * 0.9) / 44.0;
		vec2 sampleUv = uv + vec2(refraction + jitter / 44.0, 0.0);
		vec3 color = heatRamp(fieldHeat(sampleUv)) * 0.89;
		float edge = abs(lens) * 2.0;
		float groove = smoothstep(0.6, 1.0, edge);
		color *= 1.0 - 0.53 * groove;
		float seam = smoothstep(0.86, 1.0, edge);
		color += seam * 0.25 * vec3(1.0, 0.93, 0.9);
		color += (hash(gl_FragCoord.xy + uTime) - 0.5) * 0.055;
		gl_FragColor = vec4(color, 1.0);
	}
`;
```

Notas de execução para você não "melhorar" nada por engano:

- Os sete uniforms de cor são declarados numa única linha `uniform vec3 ucVoid, ucPlum, ucLav, ucMauve, ucDeep, ucRed, ucHot;` — os nomes exatos importam porque o JS os referencia por esses nomes.
- `hash` é um hash de duas dimensões por `fract`; `noise` é value-noise bilinear com suavização `f*f*(3-2f)`; `fbm` são **4 oitavas** com amplitude inicial 0.5 caindo pela metade e o domínio multiplicado por **2.02** mais o deslocamento `vec2(11.3, 7.7)` a cada oitava (o offset é o que quebra o alinhamento de padrões entre oitavas).
- `heatRamp` empilha **6** `mix` sobre a cor base `ucVoid`, com os `smoothstep` nos limiares **0.00/0.16 · 0.16/0.40 · 0.40/0.55 · 0.55/0.68 · 0.68/0.84 · 0.84/1.00**. Cada degrau sobrescreve o anterior progressivamente; é essa cascata (e não uma interpolação por segmentos) que dá o aspecto de metal aquecido.
- `fieldHeat` centraliza o UV, corrige o aspecto pela razão `uRes.x / uRes.y` e amplia por **2.3**. O tempo entra em duas velocidades: `t = uTime * 0.08` para o campo, e `uTime * 0.34` direto na fase da onda. O campo deriva verticalmente em `t * 0.4`.
- O *domain warping*: duas amostras de `fbm` na mesma escala `1.68` (a segunda deslocada por `vec2(3.1, 1.7)`) formam o vetor `warp`, que é recentrado (`warp - 0.5`) e somado ao domínio de uma terceira amostra `fbm`. É isso que curva as faixas em vez de deixá-las retas.
- `bend` = ruído bipolarizado × **4.75** mais `sin(p.x * 1.7 + t) * 0.8`. `wave` = `sin(p.y * 6.5 + bend + uTime * 0.34)`. `ridge` = `pow(max(0, 1 - |wave|), 2.5)` — uma crista fina onde a onda cruza zero.
- O retorno soma um piso **0.1**, o ruído bipolar em ganho **2.0**, a crista em **0.43** e um gradiente horizontal `0.59 * (1.0 - uv.x)` que torna o lado esquerdo da tela sistematicamente mais quente.
- No `main`, o efeito de vidro canelado: **44 canelas** verticais (`uv.x * 44.0`). `lens` é a posição dentro da caneluras no intervalo −0.5…0.5. `jitter` é um deslocamento pseudoaleatório por índice de caneluras, amplitude **0.4** de uma caneluras, para que as colunas não fiquem idênticas. A refração é `(-sin(lens * PI) * 0.9) / 44.0`: máxima no meio-caminho entre o centro e a borda de cada caneluras, nula no centro e nas bordas, e dividida por 44 para ficar em unidades de UV.
- O sulco: `edge = |lens| * 2.0` (0 no centro da caneluras, 1 na borda), `groove = smoothstep(0.6, 1.0, edge)`, escurecendo até **53%**. A emenda: `seam = smoothstep(0.86, 1.0, edge)` somando **0.25** de um branco levemente quente `vec3(1.0, 0.93, 0.9)` — é o brilho de aresta entre duas canelas.
- A cor do campo é atenuada por **0.89** antes das canelas, e no fim leva um grão animado `(hash(gl_FragCoord.xy + uTime) - 0.5) * 0.055`.
- Alfa é sempre 1.0; o fundo é opaco.

### 2.4 A classe `FlutedBackground`

```js
export class FlutedBackground {
	constructor(canvas) {
		this.canvas = canvas;
		this.scene = new Scene();
		this.camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
		this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
		this.renderer.outputColorSpace = SRGBColorSpace;
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
		this.renderer.setClearColor(0x000000, 1);
		this.geometry = new PlaneGeometry(2, 2);
		this.material = new ShaderMaterial({
			uniforms: {
				uRes: { value: new Vector2(1, 1) }, uTime: { value: 0 },
				ucVoid: { value: new Color() }, ucPlum: { value: new Color() }, ucLav: { value: new Color() }, ucMauve: { value: new Color() }, ucDeep: { value: new Color() }, ucRed: { value: new Color() }, ucHot: { value: new Color() },
			},
			vertexShader,
			fragmentShader,
			depthTest: false,
			depthWrite: false,
		});
		this.quad = new Mesh(this.geometry, this.material);
		this.quad.frustumCulled = false;
		this.scene.add(this.quad);
		this.active = false;
		this.destroyed = false;
		this.animationFrame = null;
		this.lastFrame = 0;
		this.lastRenderTime = 0;
		this.resizeObserver = new ResizeObserver(() => this.resize());
		this.resizeObserver.observe(canvas.parentElement || canvas);
		this.resize();
		this.renderFrame = this.renderFrame.bind(this);
		this.handleVisibilityChange = () => {
			if (document.hidden) this.stopLoop();
			else if (this.active) this.startLoop();
		};
		document.addEventListener('visibilitychange', this.handleVisibilityChange);
	}

	setPalette(palette = {}) {
		const colors = variantPalette({ ...DEFAULT_PALETTE, ...palette });
		this.material.uniforms.ucVoid.value.copy(colors.voidColor);
		this.material.uniforms.ucPlum.value.copy(colors.plum);
		this.material.uniforms.ucLav.value.copy(colors.lavender);
		this.material.uniforms.ucMauve.value.copy(colors.mauve);
		this.material.uniforms.ucDeep.value.copy(colors.deep);
		this.material.uniforms.ucRed.value.copy(colors.red);
		this.material.uniforms.ucHot.value.copy(colors.hot);
	}

	setActive(active) {
		if (this.destroyed || this.active === Boolean(active)) return;
		this.active = Boolean(active);
		if (this.active) { this.resize(); this.startLoop(); } else this.stopLoop();
	}

	startLoop() {
		if (this.destroyed || !this.active || document.hidden || this.animationFrame !== null) return;
		this.lastFrame = performance.now();
		this.lastRenderTime = 0;
		this.animationFrame = requestAnimationFrame(this.renderFrame);
	}

	stopLoop() {
		if (this.animationFrame === null) return;
		cancelAnimationFrame(this.animationFrame);
		this.animationFrame = null;
	}

	resize() {
		if (this.destroyed) return;
		const parent = this.canvas.parentElement || this.canvas;
		const width = Math.max(1, parent.clientWidth);
		const height = Math.max(1, parent.clientHeight);
		this.renderer.setSize(width, height, false);
		this.material.uniforms.uRes.value.set(width * this.renderer.getPixelRatio(), height * this.renderer.getPixelRatio());
	}

	renderFrame(now) {
		this.animationFrame = null;
		if (this.destroyed || !this.active || document.hidden) return;
		this.animationFrame = requestAnimationFrame(this.renderFrame);
		if (now - this.lastRenderTime < TARGET_FRAME_INTERVAL) return;
		const delta = Math.min(0.05, (now - this.lastFrame) / 1000);
		this.lastFrame = now;
		this.lastRenderTime = now;
		this.material.uniforms.uTime.value += delta;
		this.renderer.render(this.scene, this.camera);
	}

	destroy() {
		if (this.destroyed) return;
		this.destroyed = true;
		this.stopLoop();
		document.removeEventListener('visibilitychange', this.handleVisibilityChange);
		this.resizeObserver.disconnect();
		this.geometry.dispose();
		this.material.dispose();
		this.renderer.dispose();
		this.renderer.forceContextLoss?.();
	}
}
```

Razões de cada escolha, para que você não substitua nenhuma:

- `OrthographicCamera(-1, 1, 1, -1, 0, 1)` combinada com `PlaneGeometry(2, 2)` cobre exatamente o clipe −1…1 nos dois eixos. Ainda assim o vertex shader escreve `gl_Position` diretamente, então nem a câmera nem a matriz importam para o resultado — a câmera existe só porque `renderer.render` exige uma.
- `frustumCulled = false` no quad: sem isso, com `gl_Position` escrito à mão, o Three.js pode descartar o mesh por bounding sphere e a tela fica preta.
- `depthTest: false` e `depthWrite: false`: é um fundo, não participa do buffer de profundidade.
- `setPixelRatio` limitado a **1.5**: um shader FBM de tela cheia em telas 3× dobra o custo por nada.
- `setClearColor(0x000000, 1)` e `alpha: false`: o canvas é opaco; a transparência do fundo é feita pelo CSS via `opacity` do contêiner.
- `outputColorSpace = SRGBColorSpace`: as cores dos uniforms são `Color` do Three.js (espaço linear); sem esta linha o fundo sai lavado.
- `uRes` é atualizado em **pixels de dispositivo** (`clientWidth * pixelRatio`), porque o shader lê `gl_FragCoord`, que é em pixels de framebuffer, não em CSS pixels.
- `resize()` mede o **elemento pai** do canvas, e o `ResizeObserver` observa esse mesmo pai. O canvas em si tem `width: 100%; height: 100%` no CSS e não tem dimensão intrínseca própria; medir o canvas geraria realimentação.
- `renderer.setSize(width, height, false)` — o terceiro argumento `false` impede o Three.js de escrever o estilo inline do canvas, o que brigaria com o CSS.
- O throttle: o loop pede `requestAnimationFrame` sempre, mas só renderiza se passaram **1000/30 ms** desde o último desenho. `delta` (usado para avançar `uTime`) é limitado a **0.05 s**, para que uma aba retomada do background não dê um salto na animação.
- `visibilitychange` para o loop quando a aba some e o retoma quando ela volta, mas só se `active` continuar verdadeiro.
- `setActive` sai cedo se o estado não mudou, e chama `resize()` antes de iniciar o loop (o contêiner pode ter mudado de tamanho enquanto estava inativo, com o `ResizeObserver` disparando sobre um elemento de dimensão zero).
- `destroy` é idempotente, remove o listener, desconecta o observer, faz `dispose` de geometria, material e renderer, e chama `forceContextLoss?.()` para liberar o contexto WebGL de imediato.

---

## 3. Integração em `src/pages/index.astro`

### 3.1 Markup

Como **primeiro** filho de `<div id="app">`, antes de qualquer outra coisa:

```html
<div id="detail-background" aria-hidden="true">
	<canvas id="detail-background-canvas"></canvas>
</div>
```

### 3.2 CSS (dentro do `<style>` da página)

```css
#app { --tint: #886644; position: relative; min-height: 100svh; overflow-x: clip; background: #201819; transition: background 1.1s ease; }
#app.mode-detail { background: transparent; }
#detail-background { position: fixed; z-index: 0; inset: 0; overflow: hidden; opacity: 0; pointer-events: none; transition: opacity .8s ease; }
#detail-background canvas { display: block; width: 100%; height: 100%; filter: brightness(.86) saturate(.96) contrast(1.02); }
#app.mode-detail #detail-background { opacity: 1; }
#app.mode-detail::after { position: fixed; z-index: 1; inset: 0; background: radial-gradient(ellipse 58% 70% at 50% 53%, transparent 38%, rgba(5,6,8,.035) 66%, rgba(4,5,7,.16) 100%); content: ''; pointer-events: none; }
```

O fundo é `position: fixed` e cobre a viewport inteira em `z-index: 0`, sob todo o resto. Na tela de coleção ele fica com `opacity: 0`; ao entrar no modo detalhe (`#app.mode-detail`) ele vai a `opacity: 1` com transição de **.8s**, e o `#app` deixa de pintar o próprio `background: #201819` (vira `transparent`) para que o shader apareça. O filtro `brightness(.86) saturate(.96) contrast(1.02)` no canvas é o que impede o gradiente de brigar com o texto por cima: escurece quase 15%, tira um resto de saturação e ganha um pouco de contraste. O pseudo-elemento `::after` do modo detalhe adiciona uma vinheta radial muito sutil por cima do fundo.

`--tint` é uma variável CSS declarada em `#app` com o valor inicial `#886644`. Ela é reescrita em JS e é consumida por outros elementos da página, por exemplo o halo elíptico sob a fita 3D:

```css
#app.mode-detail .stage::before { position: absolute; top: 50%; left: 50%; z-index: 0; width: 82%; height: 61%; border-radius: 50%; background: radial-gradient(ellipse at center, rgba(0,0,0,.18) 0%, rgba(0,0,0,.1) 39%, color-mix(in srgb, var(--tint) 36%, transparent) 57%, transparent 76%); content: ''; filter: blur(52px); opacity: .58; pointer-events: none; transform: translate(-50%, -50%); }
```

### 3.3 JavaScript (dentro do `<script>` da página)

Imports e instanciação, junto dos que já existem:

```js
import { FlutedBackground } from '../scripts/fluted-background.js';
import { extractCoverPalette } from '../scripts/color-palette.js';

const root = document.querySelector('#app');
const detailBackgroundCanvas = document.querySelector('#detail-background-canvas');
const detailBackground = detailBackgroundCanvas ? new FlutedBackground(detailBackgroundCanvas) : null;
const coverPaletteCache = new Map();
```

A função de sincronização:

```js
async function syncCoverPalette(album) {
	if (!album?.cover) return;
	let palette = coverPaletteCache.get(album.cover);
	if (!palette) {
		palette = await extractCoverPalette(album.cover, {
			top: album.accent || album.color || '#ff6b3d',
			bottom: album.color || '#3366ff',
			accent: album.accent || '#f4b45d',
		});
		coverPaletteCache.set(album.cover, palette);
	}
	if (currentAlbum() !== album) return;
	detailBackground?.setPalette(palette);
	root.style.setProperty('--tint', palette.accent);
}
```

Quatro detalhes indispensáveis:

1. **Cache por URL de capa** (`Map` com chave `album.cover`). A extração envolve carregar a imagem e ler pixels; sem cache, cada retorno a um álbum já visto refaz o trabalho. O cache guarda o resultado final, não a promessa.
2. **Fallback derivado do próprio álbum**: cada objeto do catálogo tem os campos `color` (a cor escura da fita) e `accent` (a cor vibrante da etiqueta). Se a extração falhar — capa ausente, erro de rede, canvas contaminado por CORS — a paleta cai para `top: album.accent || album.color || '#ff6b3d'`, `bottom: album.color || '#3366ff'`, `accent: album.accent || '#f4b45d'`. O fundo continua combinando com a fita mesmo sem análise de imagem.
3. **A guarda pós-`await`**: `if (currentAlbum() !== album) return;`. A extração é assíncrona; se o usuário trocar de fita antes de ela terminar, o resultado da fita antiga chegaria depois e sobrescreveria o fundo da nova. A comparação é por **identidade de objeto** com o álbum atualmente selecionado.
4. **`--tint` recebe o `accent` da paleta extraída**, escrito em `root.style` como propriedade customizada inline (que vence a declaração do CSS).

Nos pontos de troca de tela, ao abrir um álbum:

```js
root.classList.add('mode-detail');
detailBackground?.setActive(true);
root.style.setProperty('--tint', currentAlbum()?.color || '#886644');
syncCoverPalette(currentAlbum());
```

Repare na ordem: `--tint` recebe primeiro a cor **imediata** do álbum (`album.color`), síncrona, para que a página não fique com o tint da fita anterior durante a extração; em seguida `syncCoverPalette` a substitui pelo accent extraído quando ficar pronto. `syncCoverPalette` é chamada sem `await` (é fire-and-forget).

Ao fechar o álbum:

```js
detailBackground?.setActive(false);
root.classList.remove('mode-detail');
```

E na liberação de recursos, num listener de `pagehide` que só destrói quando a página realmente está saindo (não em restaurações de bfcache):

```js
window.addEventListener('pagehide', (event) => {
	if (!event.persisted) {
		detailBackground?.destroy();
	}
}, { once: true });
```

## 4. Critérios de aceite

- Abrir uma fita faz o fundo de tela cheia aparecer em 0.8 s com colunas verticais de vidro canelado sobre um campo de calor lentamente ondulante, nas cores daquela capa.
- Trocar de fita muda todas as sete cores da rampa; a estrutura das canelas e das ondas não muda.
- Voltar para a coleção some com o fundo e para o loop de render (nenhum `requestAnimationFrame` ativo).
- Trocar de aba para o fundo e voltar não produz salto na animação.
- Redimensionar a janela reajusta o canvas e o `uRes` sem distorcer a proporção das canelas.
- Uma capa que não carrega não quebra nada: o fundo usa o `color`/`accent` do álbum.

---
