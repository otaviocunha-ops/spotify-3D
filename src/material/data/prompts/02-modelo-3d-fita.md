# Prompt 2 — Modelo 3D da fita cassete

Você vai criar o arquivo `src/scripts/tape-shelf.js` de um projeto Astro chamado "Spotify 3D", que renderiza uma estante 3D de fitas cassete com Three.js. Neste prompt você implementa **apenas o modelo 3D da fita cassete**: constantes de dimensão, texturas procedurais, texturas de canvas 2D (rótulo de lombada e face impressa), materiais, peças internas do modo detalhe, iluminação, setup do renderer, giro dos carretéis, carregamento assíncrono da capa e `destroy()`. A lógica de câmera, scroll, hover, transição entre telas, player de áudio, fio/cabo flexível e shaders de fundo virão em prompts seguintes — não invente essas partes além do mínimo indicado aqui.

**Dependências e ambiente.** O projeto usa `astro` ^7.2.6 e `three` ^0.185.1 (Node >= 22.12.0), com `"type": "module"`. Escreva ES modules puros, com tabulação como indentação e aspas simples em strings JavaScript. Importe de `'three'` exatamente: `Scene, PerspectiveCamera, WebGLRenderer, AmbientLight, DirectionalLight, HemisphereLight, MeshPhysicalMaterial, CylinderGeometry, ExtrudeGeometry, Shape, Path, Mesh, Group, CanvasTexture, Raycaster, Vector2, Vector3, Color, Clock, NoColorSpace, SRGBColorSpace, RepeatWrapping`; e importe `RoundedBoxGeometry` de `'three/examples/jsm/geometries/RoundedBoxGeometry.js'`.

**Contrato de interface (obrigatório, exatamente assim).** O arquivo exporta uma única função nomeada:

```js
export function createTapeShelf({ container, albums, onSelect, layout = 'stack' }) { ... }
```

e essa função retorna um objeto com exatamente estes métodos: `getFocusedCableAnchor()`, `setScroll(progress)`, `setPlayback(index, playing)`, `enter(index)`, `exit()`, `destroy()`. Cada item de `albums` tem o formato `{ id, title, shortTitle, artist, year, color, accent, ink, cover, tracks: [{ title, src, duration }] }`, onde `color` é a cor da carcaça em hexadecimal (ex.: `"#171419"`), `accent` é a cor de destaque (ex.: `"#ed2447"`), `ink` a cor de tinta, `cover` um caminho público de imagem (ex.: `"/covers/acdc-back-in-black.jpg"`) e `year` um número. Os dados vêm de `src/data/albums.json`. Mesmo que a lógica de modo/câmera venha depois, a assinatura e o formato de dados precisam ser exatamente estes desde já.

---

#### 1. Constantes de dimensão (no topo do módulo, fora da função)

```js
const SPINE_WIDTH = 4.25;
const SPINE_HEIGHT = 0.52;
const SPINE_DEPTH = SPINE_WIDTH / 1.56;
const SHELL_RADIUS = 0.15;
const SHELL_SEGMENTS = 8;
const GAP = 0.4;
const LIST_PITCH = -0.26;
const LIST_CAMERA_OFFSET = 2.1;
const LABEL_W = 2048;
const LABEL_H = Math.round(LABEL_W * SPINE_HEIGHT / SPINE_WIDTH);
const FACE_W = 1800;
const FACE_H = Math.round(FACE_W / 1.56);
const REEL_RADIUS = SPINE_DEPTH * 0.08;
const REEL_OFFSET_X = SPINE_WIDTH * 0.182;
const REEL_OFFSET_Z = SPINE_DEPTH * 0.16;
const CABLE_OUTLET_X = SPINE_WIDTH / 2;
const CABLE_OUTLET_Y = -SPINE_HEIGHT * 0.12;
const CABLE_OUTLET_Z = SPINE_DEPTH * 0.4;
const REEL_Y = SPINE_HEIGHT / 2 + 0.002;
const REEL_SPIN_SPEED = 0.045;
const REEL_DEPTH = 0.008;
const REEL_CAVITY_DEPTH = 0.014;
const WINDOW_WIDTH = SPINE_WIDTH * 0.7;
const WINDOW_DEPTH = SPINE_DEPTH * 0.22;
```

Mantenha as fórmulas literais (`SPINE_WIDTH / 1.56`, `SPINE_DEPTH * 0.08` etc.), não substitua por números já calculados. Justificativa física de cada uma, que você deve preservar como comentários no código:

- `SPINE_WIDTH = 4.25` e `SPINE_HEIGHT = 0.52`: na vista de coleção a fita aparece deitada, mostrando a lombada longa; 0.52 de altura é grosso o bastante para não parecer uma tira esticada.
- `SPINE_DEPTH = SPINE_WIDTH / 1.56`: uma carcaça real de cassete mede ~100 mm × 64 mm, ou seja ~1.56:1. Essa é a proporção da face `+y` ("topo") quando ela é inclinada em direção à câmera. Se a profundidade fosse a fatia fina que a metáfora de "lombada de livro" sugere, a face impressa sairia esticada e cortada nas bordas quando focada. Resultado ≈ 2.7244.
- `SHELL_RADIUS = 0.15` e `SHELL_SEGMENTS = 8`: carcaças de cassete são plástico injetado — toda aresta e canto é suavemente arredondado, não 90° duro. Use um único raio compartilhado, ligeiramente cheio, para todas as arestas, para que frente, topo e laterais leiam como um corpo injetado contínuo. Os segmentos extras deixam a silhueta lisa sem alterar as dimensões externas.
- `GAP = 0.4`: espaço vertical entre fitas empilhadas.
- `LIST_PITCH = -0.26` e `LIST_CAMERA_OFFSET = 2.1`: apenas declare-os (serão consumidos pelo prompt de câmera). Não os use no modelo.
- `LABEL_H = Math.round(LABEL_W * SPINE_HEIGHT / SPINE_WIDTH)` = 251 px: casa a textura do rótulo com a proporção real da face `+z` para que a tipografia não fique horizontalmente distorcida quando o Three.js a mapeia na caixa arredondada.
- `FACE_H = Math.round(FACE_W / 1.56)` = 1154 px: mesma proporção 1.56:1 da face superior.
- `REEL_RADIUS`, `REEL_OFFSET_X`, `REEL_OFFSET_Z`: posição/tamanho reais dos dois cubos de carretel na face `+y`, casando com a janela desenhada em `drawCassetteFace` (as frações `winX/winW/winY/winH` descritas adiante). Eles alimentam discos 3D girantes de verdade em vez de um desenho estático, para que os carretéis possam rodar durante a reprodução.
- `CABLE_OUTLET_X/Y/Z`: a saída de fone fica na aresta direita da carcaça, não na face impressa; o plugue portanto acompanha esse lado físico quando a fita gira.
- `REEL_Y = SPINE_HEIGHT / 2 + 0.002`: mantém as peças móveis parcialmente afundadas na carcaça — as bordas superiores ainda pegam luz, mas os dentes leem como estando dentro da janela do cassete.
- `REEL_SPIN_SPEED = 0.045`, `REEL_DEPTH = 0.008`, `REEL_CAVITY_DEPTH = 0.014`, `WINDOW_WIDTH = SPINE_WIDTH * 0.7`, `WINDOW_DEPTH = SPINE_DEPTH * 0.22`.

---

#### 2. Funções utilitárias de cor

```js
function mix(hex, target, amount) {
	const c = new Color(hex || '#888888');
	c.lerp(new Color(target), amount);
	return `#${c.getHexString()}`;
}

function luminance(hex) {
	const c = new Color(hex || '#888888');
	return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
}

function reelTint(hex) {
	const color = new Color(hex || '#888888');
	const hsl = {};
	color.getHSL(hsl);
	const shellIsDark = luminance(hex) < 0.42;
	const saturation = Math.min(0.78, Math.max(hsl.s, 0.18));
	const lightness = shellIsDark
		? Math.min(0.68, Math.max(0.5, hsl.l + 0.28))
		: Math.max(0.18, hsl.l - 0.25);
	color.setHSL(hsl.h, saturation, lightness);
	return `#${color.getHexString()}`;
}

function labelBackground(album) {
	const shell = album.color || '#888888';
	const shellIsDark = luminance(shell) < 0.3;
	return mix(shell, '#ffffff', shellIsDark ? 0.62 : 0.34);
}

function labelAccent(album) {
	const color = new Color(album.accent || album.color || '#d1a95a');
	const hsl = {};
	color.getHSL(hsl);
	color.setHSL(hsl.h, Math.max(0.34, hsl.s), Math.max(0.58, Math.min(0.74, hsl.l + 0.16)));
	return `#${color.getHexString()}`;
}
```

`reelTint` preserva o matiz do álbum e desloca só o valor o suficiente para longe da carcaça, revelando os dentes moldados; o piso de saturação em 0.18 impede que capas pálidas ou quase pretas colapsem num carretel bege/cinza genérico. `labelBackground` é declarada e mantida no módulo mesmo não sendo consumida no desenho final do rótulo — mantenha-a. Observe que `luminance` usa limiar 0.42 em `reelTint` e 0.3 em `labelBackground`; não unifique.

---

#### 3. Ruído semeado e mapas procedurais de superfície

Implemente exatamente (o hash é FNV-1a seguido de um xorshift de 32 bits; qualquer outro gerador muda visualmente o grão):

```js
function seededRandom(seed) {
	let state = 2166136261;
	for (const char of String(seed)) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
	return () => {
		state += state << 13;
		state ^= state >>> 7;
		state += state << 3;
		state ^= state >>> 17;
		state += state << 5;
		return (state >>> 0) / 4294967296;
	};
}

function fract(value) {
	return value - Math.floor(value);
}

function createValueNoise(seed, cells = 24) {
	const random = seededRandom(seed);
	const grid = Array.from({ length: cells }, () =>
		Array.from({ length: cells }, () => random()),
	);

	return (u, v, frequency = 1) => {
		const x = fract(u * frequency) * cells;
		const y = fract(v * frequency) * cells;
		const x0 = Math.floor(x);
		const y0 = Math.floor(y);
		const x1 = (x0 + 1) % cells;
		const y1 = (y0 + 1) % cells;
		const tx = x - x0;
		const ty = y - y0;
		const sx = tx * tx * (3 - 2 * tx);
		const sy = ty * ty * (3 - 2 * ty);
		const top = grid[y0][x0] * (1 - sx) + grid[y0][x1] * sx;
		const bottom = grid[y1][x0] * (1 - sx) + grid[y1][x1] * sx;
		return top * (1 - sy) + bottom * sy;
	};
}

function fbm(noise, u, v, frequency, octaves = 3) {
	let total = 0;
	let amplitude = 0.5;
	let normalization = 0;
	for (let i = 0; i < octaves; i += 1) {
		total += noise(u, v, frequency) * amplitude;
		normalization += amplitude;
		frequency *= 2;
		amplitude *= 0.5;
	}
	return total / normalization;
}
```

E a fábrica de mapas, também literal:

```js
function createSurfaceMaps(seed, { paper = false } = {}) {
	const size = 128;
	const noise = createValueNoise(seed, 24);
	const heightAt = (u, v) => {
		const macro = fbm(noise, u, v, 2, 3);
		const micro = fbm(noise, u, v, paper ? 18 : 28, 2);
		if (!paper) return macro * 0.42 + micro * 0.58;
		const fibers = Math.sin((u * 64 + v * 5) * Math.PI * 2) * 0.5 + 0.5;
		return macro * 0.34 + micro * 0.46 + fibers * 0.2;
	};

	const roughCanvas = document.createElement('canvas');
	roughCanvas.width = size;
	roughCanvas.height = size;
	const normalCanvas = document.createElement('canvas');
	normalCanvas.width = size;
	normalCanvas.height = size;
	const roughContext = roughCanvas.getContext('2d');
	const normalContext = normalCanvas.getContext('2d');
	const roughData = roughContext.createImageData(size, size);
	const normalData = normalContext.createImageData(size, size);
	const encode = (value) => Math.max(0, Math.min(255, Math.round(value)));

	for (let y = 0; y < size; y += 1) {
		for (let x = 0; x < size; x += 1) {
			const u = x / size;
			const v = y / size;
			const height = heightAt(u, v);
			const offset = (y * size + x) * 4;
			const roughness = paper
				? 0.82 + (height - 0.5) * 0.16
				: 0.65 + (height - 0.5) * 0.23;
			const dx = heightAt(u + 1 / size, v) - heightAt(u - 1 / size, v);
			const dy = heightAt(u, v + 1 / size) - heightAt(u, v - 1 / size);
			roughData.data[offset] = encode(roughness * 255);
			roughData.data[offset + 1] = encode(roughness * 255);
			roughData.data[offset + 2] = encode(roughness * 255);
			roughData.data[offset + 3] = 255;
			const normalStrength = paper ? 300 : 240;
			normalData.data[offset] = encode(128 - dx * normalStrength);
			normalData.data[offset + 1] = encode(128 - dy * normalStrength);
			normalData.data[offset + 2] = 255;
			normalData.data[offset + 3] = 255;
		}
	}

	roughContext.putImageData(roughData, 0, 0);
	normalContext.putImageData(normalData, 0, 0);
	const configureMap = (canvas, repeat) => {
		const texture = new CanvasTexture(canvas);
		texture.colorSpace = NoColorSpace;
		texture.wrapS = RepeatWrapping;
		texture.wrapT = RepeatWrapping;
		texture.repeat.set(repeat, repeat);
		texture.anisotropy = 8;
		texture.needsUpdate = true;
		return texture;
	};
	return {
		roughnessMap: configureMap(roughCanvas, paper ? 2 : 3),
		normalMap: configureMap(normalCanvas, paper ? 2 : 3),
	};
}
```

Pontos que não podem mudar: tamanho 128×128; grid de ruído 24×24; `NoColorSpace` (mapas de dados, não de cor); `RepeatWrapping` nos dois eixos; `repeat` 2 para papel e 3 para plástico; `anisotropy = 8`; derivadas centrais com passo `1 / size`; sinal negativo em `128 - d * normalStrength`; canal azul fixo em 255. A variante `paper` adiciona fibras senoidais de alta frequência em U (`u * 64 + v * 5`), reduz o peso do macro/micro e usa `normalStrength` 300 em vez de 240.

---

#### 4. Helpers de canvas

```js
function roundRect(ctx, x, y, w, h, r) {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.arcTo(x + w, y, x + w, y + h, r);
	ctx.arcTo(x + w, y + h, x, y + h, r);
	ctx.arcTo(x, y + h, x, y, r);
	ctx.arcTo(x, y, x + w, y, r);
	ctx.closePath();
}

function drawImageCover(ctx, img, x, y, w, h) {
	const scale = Math.max(w / img.width, h / img.height);
	const sw = w / scale;
	const sh = h / scale;
	const sx = (img.width - sw) / 2;
	const sy = (img.height - sh) / 2;
	ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}
```

`roundRect` apenas monta o caminho — ela **não** preenche nem traça. Vários trechos abaixo dependem de chamar `ctx.fill()` logo depois com um estilo diferente, reaproveitando o mesmo caminho ainda aberto no contexto. Preserve essa mecânica.

---

#### 5. `drawLabel(album, coverImage)` — textura da lombada (`+z`), 2048 × 251

Crie um `<canvas>` de `LABEL_W` × `LABEL_H`, contexto 2D, e desenhe **nesta ordem exata**:

1. `const shell = album.color || '#888888'; const accent = labelAccent(album); const darkLabel = mix(shell, '#07080a', 0.82);`
2. Fundo total: `ctx.fillStyle = '#08090a'; ctx.fillRect(0, 0, width, height);`
3. `const inset = 16;` monte `roundRect(ctx, inset, inset, width - inset * 2, height - inset * 2, 26)`, `ctx.fillStyle = darkLabel; ctx.fill();`
4. Brilho (sheen): `ctx.createLinearGradient(0, 0, width, height)` com paradas `0 → 'rgba(255,255,255,.13)'`, `0.28 → 'rgba(255,255,255,0)'`, `1 → 'rgba(0,0,0,.2)'`; `ctx.fillStyle = sheen; ctx.fill();` — sem recriar o caminho, ou seja, o degradê preenche o **mesmo** retângulo arredondado do passo 3.
5. Barra de accent na borda esquerda: `ctx.fillStyle = accent; ctx.fillRect(inset, inset, 9, height - inset * 2);`
6. Grão semeado: `const grain = seededRandom(`${album.id || album.title}-spine`);` depois `ctx.save()`, remonte o mesmo `roundRect(inset, inset, width - 32, height - 32, 26)`, `ctx.clip()`, e faça 900 iterações:
   ```js
   for (let i = 0; i < 900; i += 1) {
   	const alpha = 0.012 + grain() * 0.022;
   	ctx.fillStyle = grain() > 0.52 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
   	ctx.fillRect(grain() * width, grain() * height, 1 + grain() * 2, 1 + grain());
   }
   ```
   A ordem das chamadas a `grain()` importa (são 6 por partícula, nesta sequência); qualquer reordenação muda o padrão. Depois `ctx.restore()`.
7. Miniatura da capa: `const coverSize = height - 54; const coverX = 46; const coverY = (height - coverSize) / 2;` → `ctx.save()`, `roundRect(ctx, coverX, coverY, coverSize, coverSize, 12)`, `ctx.clip()`. Se `coverImage` existir, `drawImageCover(ctx, coverImage, coverX, coverY, coverSize, coverSize)`. Senão, degradê linear de `(coverX, coverY)` a `(coverX + coverSize, coverY + coverSize)` com `0 → accent` e `1 → shell`, preenchendo o quadrado, e por cima a inicial do título: `ctx.fillStyle = 'rgba(0,0,0,.38)'`, `ctx.font = `700 ${Math.round(coverSize * 0.39)}px Georgia, serif``, `textAlign = 'center'`, `textBaseline = 'middle'`, texto `(album.title || '?').slice(0, 1).toUpperCase()` no centro do quadrado. `ctx.restore()`. Depois, fora do clip, contorne: `ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3;` mesmo `roundRect(..., 12)` e `ctx.stroke()`.
8. Tipografia (todas as coordenadas em pixels do canvas de 2048 × 251):
   - `const textX = coverX + coverSize + 38; const yearX = width - 54;`
   - Artista: `ctx.fillStyle = accent; ctx.font = '700 23px "JetBrains Mono", monospace'; ctx.letterSpacing = '3px'; ctx.textBaseline = 'middle'; ctx.fillText((album.artist || 'ARTISTA').toUpperCase(), textX, 68);`
   - `ctx.letterSpacing = '0px';`
   - Título: `ctx.fillStyle = '#fffdf7'; ctx.font = '700 62px Georgia, "Times New Roman", serif'; ctx.fillText(album.title || '', textX, 136, yearX - textX - 32);` (o terceiro argumento é `maxWidth`, comprimindo títulos longos).
   - Legenda: `ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '400 21px "JetBrains Mono", monospace'; ctx.fillText('ARQUIVO DE FITAS · SIDE A', textX, 184);`
   - Ano alinhado à direita: `ctx.textAlign = 'right'; ctx.fillStyle = accent; ctx.font = '700 26px "JetBrains Mono", monospace'; ctx.fillText(String(album.year || ''), yearX, height / 2); ctx.textAlign = 'left';`
9. Retorne `new CanvasTexture(canvas)` com `colorSpace = SRGBColorSpace` e `anisotropy = 8`.

---

#### 6. `drawIntegratedReel(ctx, x, y, radius, color)` — carretel "assado" na textura

```js
function drawIntegratedReel(ctx, x, y, radius, color) {
	ctx.save();
	ctx.beginPath();
	ctx.arc(x, y, radius * 1.12, 0, Math.PI * 2);
	ctx.fillStyle = 'rgba(0,0,0,.76)';
	ctx.fill();

	ctx.beginPath();
	const points = 24;
	for (let index = 0; index <= points; index += 1) {
		const angle = index / points * Math.PI * 2;
		const outer = index % 2 === 0 ? radius : radius * 0.82;
		const px = x + Math.cos(angle) * outer;
		const py = y + Math.sin(angle) * outer;
		if (index === 0) ctx.moveTo(px, py);
		else ctx.lineTo(px, py);
	}
	ctx.closePath();
	ctx.fillStyle = color;
	ctx.fill();
	ctx.strokeStyle = 'rgba(255,255,255,.24)';
	ctx.lineWidth = Math.max(1, radius * 0.07);
	ctx.stroke();

	ctx.beginPath();
	ctx.arc(x, y, radius * 0.31, 0, Math.PI * 2);
	ctx.fillStyle = '#0b0a09';
	ctx.fill();
	ctx.strokeStyle = 'rgba(255,255,255,.2)';
	ctx.stroke();
	ctx.restore();
}
```

Isto é o **LOD da coleção**: na vista de estante, onde todas as fitas aparecem pequenas e vistas de lado, os cubos dos carretéis são pintados dentro da própria textura da carcaça, de modo que o cassete é uma superfície única e ininterrupta em ângulos rasantes — sem geometria extra, sem custo de draw call, sem z-fighting de peças coplanares. Só a fita selecionada troca essa sugestão plana pelo mecanismo 3D embutido e giratório descrito na seção 8. Os dois níveis coexistem: o desenho continua na textura mesmo no modo detalhe, ficando escondido atrás das peças 3D que se sobrepõem exatamente nas mesmas posições.

---

#### 7. `drawCassetteFace(album, coverImage)` — textura da face superior (`+y`), 1800 × 1154

Canvas de `FACE_W` × `FACE_H`. Variáveis iniciais: `const shell = album.color || '#c23b3b'; const accent = album.accent || '#f2c14e'; const ink = album.ink || '#f4ede0';` (declare `ink` mesmo sem consumi-lo), `const w = canvas.width; const h = canvas.height; const r = w * 0.03;`. Ordem exata:

1. **Carcaça**: `roundRect(ctx, 0, 0, w, h, r)`, `ctx.fillStyle = shell; ctx.fill();`
2. **Sombreamento**: `ctx.createLinearGradient(0, 0, w, h)` com `0 → 'rgba(255,255,255,.10)'`, `0.4 → 'rgba(255,255,255,0)'`, `1 → 'rgba(0,0,0,.16)'`; `ctx.fillStyle = shading; ctx.fill();` (de novo reaproveitando o caminho arredondado ainda ativo).
3. `ctx.save()`, `roundRect(ctx, 0, 0, w, h, r)`, `ctx.clip()` — tudo dos passos 4 a 13 fica recortado dentro da carcaça.
4. **Grão plástico semeado**: `const plasticGrain = seededRandom(`${album.id || album.title}-${shell}-plastic`);` e 850 partículas:
   ```js
   for (let i = 0; i < 850; i += 1) {
   	const alpha = 0.012 + plasticGrain() * 0.025;
   	ctx.fillStyle = plasticGrain() > 0.5
   		? `rgba(255,255,255,${alpha})`
   		: `rgba(0,0,0,${alpha})`;
   	ctx.fillRect(plasticGrain() * w, plasticGrain() * h, 1 + plasticGrain() * 3, 1 + plasticGrain() * 2);
   }
   ```
   Um micro-padrão semeado diferente por álbum faz o plástico moldado ler como material, não como cor chapada perfeita.
5. **Placa escura**: `const plateM = w * 0.032; const plateH = h * 0.52;` → `roundRect(ctx, plateM, plateM, w - plateM * 2, plateH - plateM, w * 0.022)`, `ctx.fillStyle = mix(shell, '#000000', 0.72); ctx.fill();`
6. **Etiqueta "SIDE A"**: `const tagW = w * 0.1; const tagH = plateH * 0.4; const tagX = plateM * 2.4; const tagY = plateM * 2.4;` → `roundRect(ctx, tagX, tagY, tagW, tagH, w * 0.01)`, `ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = w * 0.004; ctx.stroke();` Depois `ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';` `ctx.font = `700 ${Math.round(h * 0.03)}px Arial, sans-serif`` e `ctx.fillText('SIDE', tagX + tagW / 2, tagY + tagH * 0.42);` seguido de `ctx.font = `700 ${Math.round(h * 0.06)}px Georgia, serif`` e `ctx.fillText('A', tagX + tagW / 2, tagY + tagH * 0.92);`
7. **Geometria da foto e largura útil do texto** (calculadas antes de desenhar o texto):
   ```js
   const photoM = plateM * 1.4;
   const photoSize = plateH - photoM * 2;
   const photoX = w - plateM * 2.4 - photoSize;
   const photoY = photoM;
   const textMaxWidth = coverImage
   	? photoX - (tagX + tagW) - plateM * 1.8
   	: w - tagX - tagW - plateM * 3.4;
   ```
   A foto fica no canto superior direito da placa, como os encartes prensados imprimiam a foto da banda ao lado do bloco de título.
8. **Bloco título/artista**: `ctx.textAlign = 'left'; ctx.fillStyle = accent;` e
   ```js
   const titleSize = Math.min(h * 0.09, textMaxWidth / Math.max((album.title || '').length, 6) * 1.7);
   ```
   `ctx.font = `800 ${Math.round(titleSize)}px Georgia, serif`;` `ctx.fillText((album.title || '').toUpperCase(), tagX + tagW + plateM * 1.4, tagY + tagH * 0.62, textMaxWidth);` Em seguida `ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.font = `italic ${Math.round(h * 0.04)}px Georgia, serif`; ctx.fillText(album.artist || '', tagX + tagW + plateM * 1.4, tagY + tagH * 0.96, textMaxWidth);`
9. **Foto quadrada da capa** (somente se `coverImage`): três passes.
   - Sombra: `ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.36)'; ctx.shadowBlur = w * 0.012; ctx.shadowOffsetY = h * 0.008;` `roundRect(ctx, photoX, photoY, photoSize, photoSize, w * 0.008); ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fill(); ctx.restore();`
   - Imagem: `ctx.save(); roundRect(ctx, photoX, photoY, photoSize, photoSize, w * 0.008); ctx.clip(); drawImageCover(ctx, coverImage, photoX, photoY, photoSize, photoSize); ctx.restore();`
   - Borda dupla: `ctx.strokeStyle = 'rgba(255,255,255,.48)'; ctx.lineWidth = w * 0.0025;` no mesmo `roundRect(..., w * 0.008)` e `stroke()`; depois `ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = w * 0.0015;` num `roundRect(ctx, photoX + w * 0.006, photoY + h * 0.006, photoSize - w * 0.012, photoSize - h * 0.012, w * 0.006)` e `stroke()`.
10. **Três linhas pautadas** (área "manuscrita"): `ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = w * 0.0025;`
    ```js
    const lineStartX = tagX + tagW + plateM * 1.4;
    const lineEndX = coverImage ? photoX - photoM * 0.55 : w - plateM * 2.4;
    const lineStartY = tagY + tagH + h * 0.035;
    for (let i = 0; i < 3; i += 1) {
    	const ly = lineStartY + i * (h * 0.04);
    	ctx.beginPath();
    	ctx.moveTo(lineStartX, ly);
    	ctx.lineTo(lineEndX, ly);
    	ctx.stroke();
    }
    ```
11. **Janela da fita**: `const winW = w * 0.7; const winH = h * 0.19; const winX = (w - winW) / 2; const winY = plateH + h * 0.045;` → `roundRect(ctx, winX, winY, winW, winH, h * 0.02); ctx.fillStyle = '#0b0a09'; ctx.fill();` depois `ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = h * 0.005;` e remonte o mesmo `roundRect` antes de `ctx.stroke()`. Degradê marrom da fita magnética: `ctx.createLinearGradient(winX, 0, winX + winW, 0)` com `0 → 'rgba(120,86,52,.55)'`, `0.5 → 'rgba(60,44,30,.3)'`, `1 → 'rgba(120,86,52,.55)'`, preenchido em `ctx.fillRect(winX + winW * 0.08, winY + winH * 0.42, winW * 0.84, winH * 0.16)`.
12. **Carretéis integrados (LOD)**: `const integratedReelColor = reelTint(shell);` e duas chamadas: `drawIntegratedReel(ctx, winX + winW * 0.27, winY + winH * 0.5, winH * 0.34, integratedReelColor)` e `drawIntegratedReel(ctx, winX + winW * 0.73, winY + winH * 0.5, winH * 0.34, integratedReelColor)`.
13. **Selos "HIGH QUALITY" / "STEREO"**: `ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.textAlign = 'left'; ctx.font = `700 ${Math.round(h * 0.032)}px Arial, sans-serif`; ctx.fillText('HIGH QUALITY', winX, winY + winH + h * 0.05);` depois `ctx.textAlign = 'right'; ctx.fillText('STEREO', winX + winW, winY + winH + h * 0.05); ctx.textAlign = 'left';`
14. **Três pés inferiores + faixa de base**: `const footY = h * 0.86; ctx.fillStyle = mix(shell, '#000000', 0.35);` e `[0.1, 0.4, 0.7].forEach((f) => { roundRect(ctx, w * f, footY, w * 0.2, h * 0.1, h * 0.018); ctx.fill(); });` Em seguida `ctx.fillStyle = mix(shell, '#000000', 0.55); ctx.fillRect(0, h * 0.965, w, h * 0.035);`
15. `ctx.restore()` — fim do clip.
16. **Borda externa**: `roundRect(ctx, 0, 0, w, h, r); ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = w * 0.006; ctx.stroke();`
17. **Quatro parafusos** (desenhados fora do clip, por último):
    ```js
    const screwR = w * 0.016;
    [[w * 0.045, h * 0.045], [w * 0.955, h * 0.045], [w * 0.045, h * 0.955], [w * 0.955, h * 0.955]].forEach(([sx, sy]) => {
    	ctx.beginPath();
    	ctx.arc(sx, sy, screwR, 0, Math.PI * 2);
    	const g = ctx.createRadialGradient(sx - screwR * 0.3, sy - screwR * 0.3, screwR * 0.1, sx, sy, screwR);
    	g.addColorStop(0, 'rgba(255,255,255,.5)');
    	g.addColorStop(1, 'rgba(0,0,0,.6)');
    	ctx.fillStyle = g;
    	ctx.fill();
    	ctx.strokeStyle = 'rgba(0,0,0,.5)';
    	ctx.lineWidth = screwR * 0.22;
    	ctx.beginPath();
    	ctx.moveTo(sx - screwR * 0.55, sy);
    	ctx.lineTo(sx + screwR * 0.55, sy);
    	ctx.moveTo(sx, sy - screwR * 0.55);
    	ctx.lineTo(sx, sy + screwR * 0.55);
    	ctx.stroke();
    });
    ```
    O degradê radial com centro deslocado para cima e à esquerda dá a cabeça metálica abaulada; as duas linhas cruzadas são a fenda Phillips.
18. Retorne `new CanvasTexture(canvas)` com `colorSpace = SRGBColorSpace` e `anisotropy = 8`.

---

#### 8. Geometrias das peças internas

```js
function createToothedRingGeometry(radius, innerRadius, depth, teeth = 12) {
	const shape = new Shape();
	const points = teeth * 4;
	for (let i = 0; i <= points; i += 1) {
		const angle = (i / points) * Math.PI * 2;
		const phase = i % 4;
		const ring = phase === 1 || phase === 2 ? radius : radius * 0.76;
		const x = Math.cos(angle) * ring;
		const y = Math.sin(angle) * ring;
		if (i === 0) shape.moveTo(x, y);
		else shape.lineTo(x, y);
	}
	const hole = new Path();
	hole.absarc(0, 0, innerRadius, 0, Math.PI * 2, true);
	shape.holes.push(hole);
	const geometry = new ExtrudeGeometry(shape, {
		depth,
		bevelEnabled: true,
		bevelSegments: 2,
		bevelSize: 0.004,
		bevelThickness: 0.003,
		curveSegments: 3,
	});
	geometry.center();
	return geometry;
}

function createRingGeometry(outerRadius, innerRadius, depth) {
	const shape = new Shape();
	shape.absarc(0, 0, outerRadius, 0, Math.PI * 2, false);
	const hole = new Path();
	hole.absarc(0, 0, innerRadius, 0, Math.PI * 2, true);
	shape.holes.push(hole);
	const geometry = new ExtrudeGeometry(shape, {
		depth,
		bevelEnabled: true,
		bevelSegments: 2,
		bevelSize: 0.003,
		bevelThickness: 0.002,
		curveSegments: 32,
	});
	geometry.center();
	return geometry;
}
```

O anel dentado alterna o raio a cada 4 pontos: nas fases 1 e 2 usa `radius`, nas fases 0 e 3 usa `radius * 0.76`, gerando 12 dentes trapezoidais. O furo central é um `Path.absarc` no sentido horário (`true`) empurrado em `shape.holes`, o que faz o carretel ser genuinamente vazado — não uma engrenagem sólida pousada sobre o cassete. Ambas as geometrias são extrudadas em `+Z` local e depois centradas com `geometry.center()`, o que é o que permite girá-las em torno do próprio eixo.

Dentro de `createTapeShelf`, antes do laço de álbuns, crie as peças **compartilhadas** (uma instância só, reutilizada por todas as fitas):

```js
const reelGeometry = createToothedRingGeometry(REEL_RADIUS * 0.92, REEL_RADIUS * 0.32, REEL_DEPTH, 12);
const apertureGeometry = createRingGeometry(REEL_RADIUS * 1.12, REEL_RADIUS * 0.94, 0.008);
const apertureMaterial = new MeshPhysicalMaterial({
	color: '#11100f',
	roughness: 0.46,
	metalness: 0.12,
	clearcoat: 0.32,
	clearcoatRoughness: 0.18,
});
const cavityGeometry = new CylinderGeometry(REEL_RADIUS * 0.9, REEL_RADIUS * 0.9, REEL_CAVITY_DEPTH, 32);
const cavityMaterial = new MeshPhysicalMaterial({ color: '#080706', roughness: 0.7, metalness: 0.02 });
const windowGeometry = new RoundedBoxGeometry(WINDOW_WIDTH, 0.006, WINDOW_DEPTH, 3, 0.003);
const windowMaterial = new MeshPhysicalMaterial({
	color: '#090807',
	roughness: 0.28,
	metalness: 0.05,
	clearcoat: 0.7,
	clearcoatRoughness: 0.12,
});
const tapeStripGeometry = new RoundedBoxGeometry(WINDOW_WIDTH * 0.82, 0.004, 0.055, 2, 0.002);
const tapeStripMaterial = new MeshPhysicalMaterial({ color: '#60432a', roughness: 0.58, metalness: 0.04 });
const glassGeometry = new RoundedBoxGeometry(WINDOW_WIDTH * 0.92, 0.006, WINDOW_DEPTH * 0.72, 3, 0.0025);
const glassMaterial = new MeshPhysicalMaterial({
	color: '#ffffff',
	roughness: 0.015,
	metalness: 0,
	transmission: 0.9,
	thickness: 0.008,
	ior: 1.49,
	attenuationColor: '#eef5f2',
	attenuationDistance: 0.8,
	transparent: false,
	opacity: 1,
	depthWrite: true,
	clearcoat: 0.38,
	clearcoatRoughness: 0.025,
});
const cableSocketGeometry = new CylinderGeometry(0.083, 0.083, 0.016, 24);
const cableSocketMaterial = new MeshPhysicalMaterial({
	color: '#070707',
	roughness: 0.38,
	metalness: 0.38,
	clearcoat: 0.24,
});
const cablePlugGeometry = new RoundedBoxGeometry(0.22, 0.19, 0.175, 3, 0.03);
const cablePlugMaterial = new MeshPhysicalMaterial({
	color: '#efede7',
	roughness: 0.25,
	metalness: 0.02,
	clearcoat: 0.44,
	clearcoatRoughness: 0.16,
});
```

Notas obrigatórias, que devem virar comentários no código: o carretel é um anel de raio externo `REEL_RADIUS * 0.92` e furo `REEL_RADIUS * 0.32`; o aro (aperture) vai de `REEL_RADIUS * 0.94` a `REEL_RADIUS * 1.12`, deixando uma pequena folga radial em relação aos dentes para que os chanfros coplanares nunca disputem os mesmos pixels; a cavidade é um cilindro de raio `REEL_RADIUS * 0.9` e altura `REEL_CAVITY_DEPTH`. O vidro acrílico usa `transmission: 0.9` com `ior: 1.49` (índice de refração do PMMA real) e `attenuationColor: '#eef5f2'` para o leve tom esverdeado do acrílico grosso — e por isso `transparent` fica **false** com `depthWrite: true`: em `MeshPhysicalMaterial` a transmissão é resolvida por refração no buffer de transmissão, não por blending alfa, e marcar `transparent: true` aqui quebraria a ordenação de profundidade contra o mecanismo interno.

---

#### 9. Montagem de cada fita (o `albums.map`)

A montagem acontece dentro de `const spines = albums.map((album, index) => { ... });`, que retorna o `Group` externo de cada fita. Para cada `album`, `index`:

1. **Carcaça**: `new RoundedBoxGeometry(SPINE_WIDTH, SPINE_HEIGHT, SPINE_DEPTH, SHELL_SEGMENTS, SHELL_RADIUS)`. Um único volume arredondado para a carcaça inteira mantém o mesmo recorte em todas as faces, evitando a aparência de chapas montadas separadamente.
2. **Mapas procedurais por álbum**:
   ```js
   const plasticMaps = createSurfaceMaps(`${album.id || album.title}-${album.color || 'shell'}-plastic`);
   const paperMaps = createSurfaceMaps(`${album.id || album.title}-paper`, { paper: true });
   ```
3. **Materiais** (todos `MeshPhysicalMaterial`, valores exatos):
   ```js
   const reelMaterial = new MeshPhysicalMaterial({
   	color: reelTint(album.color),
   	roughness: 0.42,
   	metalness: 0.2,
   	clearcoat: 0.3,
   	clearcoatRoughness: 0.2,
   });
   const sideMaterial = new MeshPhysicalMaterial({
   	color: album.color || '#2a2622',
   	roughness: 0.34,
   	roughnessMap: plasticMaps.roughnessMap,
   	normalMap: plasticMaps.normalMap,
   	normalScale: new Vector2(0.045, 0.045),
   	metalness: 0.02,
   	clearcoat: 0.65,
   	clearcoatRoughness: 0.18,
   	reflectivity: 0.52,
   	transparent: true,
   });
   const labelMaterial = new MeshPhysicalMaterial({
   	map: drawLabel(album),
   	roughness: 0.9,
   	roughnessMap: paperMaps.roughnessMap,
   	normalMap: paperMaps.normalMap,
   	normalScale: new Vector2(0.055, 0.055),
   	metalness: 0,
   	clearcoat: 0.03,
   	clearcoatRoughness: 0.9,
   	transparent: true,
   });
   const faceMaterial = new MeshPhysicalMaterial({
   	map: drawCassetteFace(album),
   	roughness: 0.38,
   	roughnessMap: plasticMaps.roughnessMap,
   	normalMap: plasticMaps.normalMap,
   	normalScale: new Vector2(0.035, 0.035),
   	metalness: 0.015,
   	clearcoat: 0.58,
   	clearcoatRoughness: 0.16,
   	transparent: true,
   });
   ```
   As três superfícies visíveis são `transparent: true` porque um prompt posterior vai animar `material.opacity` para dissolver as fitas não focadas. O rótulo é papel fosco (`roughness 0.9`, `clearcoat 0.03`, `clearcoatRoughness 0.9`); a carcaça e a face são plástico injetado brilhante (clearcoat alto, normalScale baixíssimo — o relevo é micro-textura, não relevo real).
4. **Ordem dos 6 materiais**: a ordem de faces de uma `BoxGeometry`/`RoundedBoxGeometry` no Three.js é `[+x, -x, +y, -y, +z, -z]`. Portanto:
   ```js
   const materials = [sideMaterial, sideMaterial, faceMaterial, sideMaterial, labelMaterial, sideMaterial];
   const mesh = new Mesh(geometry, materials);
   mesh.userData.albumIndex = index;
   ```
   Essa ordem importa: o **topo** (`+y`) carrega a face impressa do cassete e a **lombada** (`+z`) carrega o rótulo. Inclinar o grupo no eixo X traz a face de topo para a câmera; se a face impressa estivesse em `+x`, a fita giraria como uma porta giratória em vez de tombar para frente. Os quatro índices restantes usam o mesmo `sideMaterial` compartilhado (uma única instância, não quatro cópias).
5. **Peças filhas do `mesh`** (todas adicionadas com `mesh.add(...)`, portanto em coordenadas locais da carcaça):
   ```js
   const windowMesh = new Mesh(windowGeometry, windowMaterial);
   windowMesh.position.set(0, SPINE_HEIGHT / 2 + 0.0005, REEL_OFFSET_Z);
   mesh.add(windowMesh);

   const tapeStrip = new Mesh(tapeStripGeometry, tapeStripMaterial);
   tapeStrip.position.set(0, REEL_Y + 0.0025, REEL_OFFSET_Z);
   mesh.add(tapeStrip);

   const glassMesh = new Mesh(glassGeometry, glassMaterial);
   glassMesh.position.set(0, REEL_Y + 0.009, REEL_OFFSET_Z);
   mesh.add(glassMesh);
   ```
   A fita magnética é a camada de fundo da janela; os carretéis ficam acima dela e continuam visivelmente embutidos em vez de ocultados. O acrílico é assentado bem perto das bordas dos carretéis para não haver folga de ar visível entre o mecanismo interno e a tampa transparente.
6. **Os dois conjuntos de carretel**, construídos como abertura rebaixada — cavidade escura embaixo, aro preto moldado, anel dentado claro e vazado girando ao redor da abertura; nada sólido se projeta para fora da face:
   ```js
   const cavities = [];
   const apertures = [];
   const reelHolders = [];
   const reels = [-REEL_OFFSET_X, REEL_OFFSET_X].map((x) => {
   	const cavity = new Mesh(cavityGeometry, cavityMaterial);
   	cavity.position.set(x, REEL_Y - 0.003, REEL_OFFSET_Z);
   	mesh.add(cavity);
   	cavities.push(cavity);
   	const aperture = new Mesh(apertureGeometry, apertureMaterial);
   	const apertureHolder = new Group();
   	apertureHolder.rotation.x = -Math.PI / 2;
   	apertureHolder.position.set(x, REEL_Y + 0.002, REEL_OFFSET_Z);
   	apertureHolder.add(aperture);
   	mesh.add(apertureHolder);
   	apertures.push(apertureHolder);
   	const reelMesh = new Mesh(reelGeometry, reelMaterial);
   	const reelHolder = new Group();
   	reelHolder.rotation.x = -Math.PI / 2;
   	reelHolder.position.set(x, REEL_Y + 0.003, REEL_OFFSET_Z);
   	reelHolder.add(reelMesh);
   	mesh.add(reelHolder);
   	reelHolders.push(reelHolder);
   	return reelMesh;
   });
   ```
   Note que a cavidade (cilindro do Three.js, cujo eixo já é Y) **não** recebe rotação, enquanto aro e carretel — extrudados no plano XY local — recebem `rotation.x = -Math.PI / 2` no seu `Group` pai para tombarem sobre a face de topo. O `map` retorna os `reelMesh` (os discos), não os holders.
7. **Grupo externo, socket, plugue e âncora do cabo**:
   ```js
   const group = new Group();
   group.add(mesh);
   const cableSocket = new Mesh(cableSocketGeometry, cableSocketMaterial);
   cableSocket.rotation.z = Math.PI / 2;
   cableSocket.position.set(CABLE_OUTLET_X + 0.002, CABLE_OUTLET_Y, CABLE_OUTLET_Z);
   mesh.add(cableSocket);
   const cablePlug = new Mesh(cablePlugGeometry, cablePlugMaterial);
   cablePlug.position.set(CABLE_OUTLET_X + 0.108, CABLE_OUTLET_Y, CABLE_OUTLET_Z);
   mesh.add(cablePlug);
   const cableAnchor = new Group();
   cableAnchor.position.set(CABLE_OUTLET_X + 0.23, CABLE_OUTLET_Y, CABLE_OUTLET_Z);
   mesh.add(cableAnchor);
   ```
   O `rotation.z = Math.PI / 2` deita o cilindro do socket para que seu eixo aponte em X, ou seja, para fora da aresta direita da carcaça — uma pequena saída rebaixada faz a conexão do cabo parecer embutida no cassete em vez de simplesmente terminar em cima do objeto. O `cableAnchor` é um `Group` vazio, sem geometria, posicionado na ponta do plugue branco rígido (`CABLE_OUTLET_X + 0.23`): é dali que o cabo flexível (outro prompt) vai nascer, o que faz a ligação com o cassete ler como física.
8. **Posicionamento e `userData`**. Antes do laço, calcule o layout:
   ```js
   const isShelfLayout = layout === 'shelf';
   const totalHeight = albums.length * SPINE_HEIGHT + Math.max(albums.length - 1, 0) * GAP;
   const startY = totalHeight / 2 - SPINE_HEIGHT / 2;
   const shelfGap = 0.16;
   const shelfWidth = albums.length * SPINE_HEIGHT + Math.max(albums.length - 1, 0) * shelfGap;
   ```
   E por fita:
   ```js
   const baseY = isShelfLayout ? -0.35 + ((index % 3) - 1) * 0.025 : startY - index * (SPINE_HEIGHT + GAP);
   const baseX = isShelfLayout ? -shelfWidth / 2 + SPINE_HEIGHT / 2 + index * (SPINE_HEIGHT + shelfGap) : 0;
   group.position.set(baseX, baseY, 0);
   group.rotation.z = isShelfLayout ? Math.PI / 2 : 0;
   group.userData.baseX = baseX;
   group.userData.baseY = baseY;
   group.userData.albumIndex = index;
   group.userData.materials = [...materials];
   group.userData.reels = reels;
   group.userData.cableAnchor = cableAnchor;
   group.userData.detailParts = [windowMesh, tapeStrip, glassMesh, cableSocket, cablePlug, ...cavities, ...apertures, ...reelHolders, ...reels];
   group.userData.detailParts.forEach((part) => { part.visible = false; });
   group.userData.opacity = 1;
   scene.add(group);
   return group;
   ```
   No layout `'shelf'` as fitas ficam em pé lado a lado (girada 90° em Z) com uma leve variação de altura em ciclos de 3 (`((index % 3) - 1) * 0.025`), como caixas encostadas numa prateleira. **Todas as `detailParts` começam invisíveis**: no modo coleção, o LOD assado na textura é o que aparece; um prompt posterior liga `part.visible` apenas na fita focada. Note que `detailParts` inclui tanto os `reelHolders` quanto os `reels` dentro deles — a redundância é intencional e inofensiva.

---

#### 10. Renderer, cena e iluminação

Dentro de `createTapeShelf`, antes de tudo:

```js
let destroyed = false;
const scene = new Scene();
const camera = new PerspectiveCamera(36, 1, 0.1, 100);
const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.outputColorSpace = SRGBColorSpace;
renderer.transmissionResolutionScale = 0.45;
container.appendChild(renderer.domElement);
renderer.domElement.style.display = 'block';
renderer.domElement.style.width = '100%';
renderer.domElement.style.height = '100%';

scene.add(new AmbientLight(0xffffff, 0.6));
const key = new DirectionalLight(0xfff3e0, 1.15);
key.position.set(-3, 6, 6);
scene.add(key);
const fill = new DirectionalLight(0xbcd4ff, 0.35);
fill.position.set(4, -2, -4);
scene.add(fill);
const hemisphere = new HemisphereLight(0xffe8c8, 0x18202b, 0.42);
hemisphere.position.set(0, 5, 0);
scene.add(hemisphere);
```

`alpha: true` porque o fundo é desenhado por outra camada. `transmissionResolutionScale = 0.45` existe porque a transmissão física é reservada à fita selecionada: um buffer moderado mantém o acrílico legível sem re-renderizar a estante inteira em resolução quase nativa de Retina a cada quadro de scroll. O `setPixelRatio` limitado a 1.5 é o outro lado da mesma economia. A key é quente (`#fff3e0`) vindo de cima-esquerda-frente; a fill é fria (`#bcd4ff`) vindo de baixo-direita-trás, o que separa a carcaça do fundo pelas bordas; o hemisférico soma um céu quente `0xffe8c8` sobre chão azul-escuro `0x18202b`.

Adicione também `const raycaster = new Raycaster(); const pointer = new Vector2(); const cableWorldPoint = new Vector3();` e um `const clock = new Clock();` — o raycaster e o pointer serão usados pelo prompt de interação, o `cableWorldPoint` por `getFocusedCableAnchor()`, e o clock pelo laço de animação.

Redimensionamento (implemente literalmente, é o que mantém a fita sem distorção de aspecto):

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

O terceiro argumento `false` em `setSize` impede o Three.js de escrever estilos inline no canvas, já que a largura/altura CSS estão fixadas em `100%`.

Laço de animação: defina `function animate() { ... }`, coloque nele a lógica de giro dos carretéis da seção 11 (iterando `spines.forEach((group) => { const index = group.userData.albumIndex; ... })`), termine sempre com `renderer.render(scene, camera);` e instale-o com `renderer.setAnimationLoop(animate);` logo após a definição.

---

#### 11. Giro dos carretéis

Guarde `let playingIndex = -1; let isPlaying = false;` no escopo da função. Dentro do laço `renderer.setAnimationLoop(...)`, com `const delta = Math.min(clock.getDelta(), 0.05);`, para cada grupo:

```js
if (index === playingIndex && isPlaying) {
	group.userData.reels.forEach((reel) => { reel.rotation.z -= REEL_SPIN_SPEED * delta * 60; });
}
```

Comente a razão: a geometria do disco é construída achatada no seu próprio plano XY local (extrudada ao longo de Z) e só é tombada sobre a face de topo do cassete pela rotação fixa de −90° em X do `reelHolder`. Girar o **disco** em torno do seu **próprio Z local** — antes de o tilt do holder ser aplicado — é o que o mantém deitado e girando no lugar; girar X ou Y aqui o faria cambalear. O fator `delta * 60` normaliza a velocidade para "por quadro a 60 fps", tornando o giro independente da taxa de atualização real; o sinal negativo faz os carretéis girarem no sentido de rebobinar visualmente para a esquerda.

O método público correspondente é:

```js
setPlayback(index, playing) {
	playingIndex = index;
	isPlaying = playing;
},
```

---

#### 12. Carregamento assíncrono da capa

Ainda dentro do `albums.map`, logo após criar `faceMaterial`:

```js
const coverImage = new Image();
coverImage.onload = () => {
	const nextMap = drawCassetteFace(album, coverImage);
	const nextLabelMap = drawLabel(album, coverImage);
	if (destroyed) {
		nextMap.dispose();
		nextLabelMap.dispose();
		return;
	}
	faceMaterial.map?.dispose();
	faceMaterial.map = nextMap;
	faceMaterial.needsUpdate = true;
	labelMaterial.map?.dispose();
	labelMaterial.map = nextLabelMap;
	labelMaterial.needsUpdate = true;
};
if (album.cover) coverImage.src = album.cover;
```

Ou seja: as duas texturas são desenhadas **primeiro sem imagem** (com o degradê de fallback e a inicial do título no rótulo, e sem foto na face — o que muda a largura útil do texto via `textMaxWidth` e o fim das linhas pautadas via `lineEndX`), a fita já aparece completa, e quando a capa carrega ambas são redesenhadas com a foto e substituídas. A guarda `destroyed` evita reatribuir mapas a materiais já descartados e faz `dispose()` nas texturas recém-criadas; o `dispose()` no mapa antigo antes da troca evita vazamento de textura na GPU. `src` só é atribuído se `album.cover` existir.

---

#### 13. Métodos públicos e `destroy()`

`getFocusedCableAnchor()` projeta a âncora do cabo da fita focada para coordenadas de tela do documento:

```js
getFocusedCableAnchor() {
	if (mode !== 'detail' || focusIndex < 0) return null;
	const anchor = spines[focusIndex]?.userData.cableAnchor;
	if (!anchor) return null;
	const point = anchor.getWorldPosition(cableWorldPoint).project(camera);
	const rect = renderer.domElement.getBoundingClientRect();
	return {
		x: rect.left + (point.x + 1) * 0.5 * rect.width,
		y: rect.top + (1 - point.y) * 0.5 * rect.height,
	};
},
```

As variáveis de estado necessárias, declaradas no escopo da função: `let mode = 'list'; let focusIndex = -1; let hoveredIndex = -1; let scrollProgress = 0; let isDragging = false; let dragPointerId = null; let dragStart = { x: 0, y: 0 }; let dragRotation = { x: 0, y: 0 }; let playingIndex = -1; let isPlaying = false;`. Os outros três métodos de estado ficam exatamente assim já neste prompt (a leitura desses valores pela câmera vem depois):

```js
setScroll(progress) {
	scrollProgress = Math.min(Math.max(progress, 0), 1);
},
enter(index) {
	mode = 'detail';
	focusIndex = index;
	hoveredIndex = -1;
	isDragging = false;
	dragPointerId = null;
	dragRotation = { x: 0, y: 0 };
	renderer.domElement.style.cursor = 'grab';
},
exit() {
	mode = 'list';
	focusIndex = -1;
},
```

`destroy()` precisa limpar tudo, sem descartar a mesma coisa duas vezes (geometrias e materiais são compartilhados entre fitas):

```js
destroy() {
	destroyed = true;
	renderer.setAnimationLoop(null);
	resizeObserver.disconnect();
	// remova aqui todos os listeners de ponteiro/clique registrados no canvas
	const geometries = new Set();
	const materials = new Set();
	const textures = new Set();
	scene.traverse((object) => {
		if (object.geometry && !geometries.has(object.geometry)) {
			object.geometry.dispose();
			geometries.add(object.geometry);
		}
		const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
		objectMaterials.forEach((material) => {
			if (!material || materials.has(material)) return;
			for (const key in material) {
				const value = material[key];
				if (value?.isTexture && !textures.has(value)) {
					value.dispose();
					textures.add(value);
				}
			}
			material.dispose();
			materials.add(material);
		});
	});
	renderer.dispose();
	renderer.forceContextLoss?.();
	container.removeChild(renderer.domElement);
},
```

A varredura genérica `for (const key in material)` testando `value?.isTexture` é deliberada: ela pega `map`, `roughnessMap` e `normalMap` sem precisar listá-los, então continua correta se um mapa novo for adicionado depois. Os três `Set` garantem um único `dispose()` por recurso compartilhado.

---

**Resumo do que deve existir ao final deste prompt:** o arquivo `src/scripts/tape-shelf.js` com as constantes, `mix`, `seededRandom`, `fract`, `createValueNoise`, `fbm`, `createSurfaceMaps`, `createToothedRingGeometry`, `createRingGeometry`, `luminance`, `reelTint`, `labelBackground`, `labelAccent`, `drawLabel`, `roundRect`, `drawImageCover`, `drawIntegratedReel`, `drawCassetteFace` e `createTapeShelf` exportada, montando cena, luzes, renderer, geometrias/materiais compartilhados, o array `spines` de grupos completos com `userData`, o laço de animação girando os carretéis e o objeto de retorno com os seis métodos do contrato. Não adicione bibliotecas além de `three`, não use módulos de pós-processamento, não gere arquivos de textura em disco — todas as texturas são procedurais em `<canvas>` em tempo de execução.
