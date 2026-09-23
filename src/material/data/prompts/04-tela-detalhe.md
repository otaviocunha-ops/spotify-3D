# Prompt 4 — Tela de detalhe da fita: playlist, foco e roteamento

Continuando o projeto **Spotify 3D**. Já existem: a fundação (prompt 1), a fita 3D em `src/scripts/tape-shelf.js` (prompt 2) e a tela de coleção com pilha vertical, scroll sticky, hover por raycast, topbar e trilho lateral (prompt 3). O `createTapeShelf` já tem `mode` (`'list'` | `'detail'`), `focusIndex`, os objetos `CAMERA.list`/`CAMERA.detail`, o loop com os fatores de lerp e os métodos `enter/exit/setScroll/setPlayback/getFocusedCableAnchor/destroy`.

Agora você vai construir a **segunda tela**: o detalhe da fita — uma única fita deitada de frente para a câmera, girável com o mouse, ao lado da playlist. Escreva tudo em português do Brasil.

---

#### 1. `mode-detail`: a chave de tudo

A tela inteira é alternada por **uma classe** no `#app`: `mode-detail`. Não há segunda página, nem componente montado/desmontado — todo seletor relevante é prefixado por `#app.mode-detail` ou `#app:not(.mode-detail)`, e a mesma marcação serve às duas telas. Isso é o que permite a transição contínua da fita 3D entre coleção e detalhe: o `<canvas>` do Three nunca é recriado.

#### 2. Câmera e alvos 3D do modo detalhe

Em `src/scripts/tape-shelf.js`, o alvo de câmera do modo detalhe já está declarado:

```js
const CAMERA = {
    list: isShelfLayout ? { position: [0, 0, 10.4], fov: 32 } : { position: [0, 0, 9.6], fov: 32 },
    detail: { position: [0, 0.05, 10.8], fov: 36 },
};
```

Ao entrar no detalhe: a câmera vai para **[0, 0.05, 10.8]** com **fov 36** (mais aberta e mais recuada que a lista) e o **pitch volta a 0** (`targetPitch = mode === 'list' && !isShelfLayout ? LIST_PITCH : 0`), ou seja, o olhar deixa de ser de cima e fica frontal. Todos os lerps são os já definidos: posição X/Z e fov a 0.1, posição Y e pitch a 0.12.

No laço por `group`, complete o bloco de modo detalhe **exatamente** assim:

```js
if (mode === 'detail') {
    if (isFocused) {
        targetRotY = dragRotation.y;
        targetRotX = Math.PI / 2 + dragRotation.x;
        targetRotZ = 0;
        targetZ = 0.9;
        targetY = 0;
        targetX = 0;
        targetScale = 1.12;
        targetOpacity = 1;
    } else {
        targetRotX = 0;
        targetZ = -2.2;
        targetY = group.userData.baseY + (index < focusIndex ? 3.4 : -3.4);
        targetX = group.userData.baseX || 0;
        targetScale = 0.82;
        targetOpacity = 0;
    }
}
```

Leitura do que isso produz:

- **A fita focada** gira para `rotation.x = π/2`. Como no modo lista a fita está "em pé" mostrando a lombada, girar 90° em X **deita a face impressa (a face +y, a de cima) para a câmera** — é assim que a arte do álbum passa a ocupar a tela. Ela também vai para o centro absoluto (`x = 0`, `y = 0`), avança para `z = 0.9` e cresce para escala **1.12**. `rotation.z` volta a 0 (relevante quando se veio da rota `/2`, onde as fitas estão de lombada em π/2).
- **As não-focadas** são varridas para fora: opacidade **0**, escala **0.82**, `z = -2.2` (recuam para trás do plano da focada) e saltam **±3.4** em Y a partir da sua posição base — `+3.4` (para cima) se o índice for **menor** que o focado, `−3.4` (para baixo) se for **maior**. Isso preserva a metáfora da pilha: quem estava acima sai por cima, quem estava abaixo sai por baixo, e ao voltar para a coleção elas retornam pelo mesmo caminho.

A opacidade é aplicada percorrendo `group.userData.materials` e escrevendo `mat.opacity`. Todos os materiais do casco precisam ter sido criados com `transparent: true` para isso funcionar.

#### 3. Peças internas visíveis só no foco (`detailParts`)

Ao construir cada fita, os componentes internos foram agrupados e escondidos:

```js
group.userData.detailParts = [windowMesh, tapeStrip, glassMesh, cableSocket, cablePlug, ...cavities, ...apertures, ...reelHolders, ...reels];
group.userData.detailParts.forEach((part) => { part.visible = false; });
```

E no início de cada iteração do loop de animação:

```js
const isFocused = mode === 'detail' && index === focusIndex;
group.userData.detailParts.forEach((part) => { part.visible = isFocused; });
```

Isto é: **a janela recuada, a fita magnética, o vidro translúcido, o soquete e o plugue do fone, as cavidades, os aros das aberturas, os suportes e os carretéis só existem visualmente na fita focada.** Na coleção elas ficam ocultas — o que economiza dezenas de draw calls por frame com 8 fitas e, mais importante, mantém a pilha lendo como lombadas limpas em vez de um amontoado de detalhes minúsculos. A revelação do mecanismo interno é justamente o prêmio de abrir a fita.

#### 4. Arrastar para girar

Estado no módulo:

```js
let isDragging = false;
let dragPointerId = null;
let dragStart = { x: 0, y: 0 };
let dragRotation = { x: 0, y: 0 };
```

Handlers, literais:

```js
function handleMove(event) {
    if (mode === 'detail') {
        if (isDragging) {
            const dx = event.clientX - dragStart.x;
            const dy = event.clientY - dragStart.y;
            dragRotation.y = Math.max(-0.85, Math.min(0.85, dx * 0.008));
            dragRotation.x = Math.max(-0.7, Math.min(0.7, -dy * 0.008));
            return;
        }
        const index = pick(event);
        renderer.domElement.style.cursor = index === focusIndex ? 'grab' : 'default';
        return;
    }
    const index = pick(event);
    hoveredIndex = index;
    renderer.domElement.style.cursor = index >= 0 ? 'pointer' : 'default';
}

function handleLeave() {
    if (isDragging) return;
    hoveredIndex = -1;
    renderer.domElement.style.cursor = 'default';
}

function handlePointerDown(event) {
    if (mode !== 'detail' || focusIndex < 0 || pick(event) !== focusIndex) return;
    isDragging = true;
    dragPointerId = event.pointerId;
    dragStart = { x: event.clientX, y: event.clientY };
    dragRotation = { x: 0, y: 0 };
    renderer.domElement.setPointerCapture?.(event.pointerId);
    renderer.domElement.style.cursor = 'grabbing';
    event.preventDefault();
}

function handlePointerUp(event) {
    if (!isDragging || (dragPointerId !== null && event.pointerId !== dragPointerId)) return;
    isDragging = false;
    dragPointerId = null;
    renderer.domElement.releasePointerCapture?.(event.pointerId);
    renderer.domElement.style.cursor = mode === 'detail' ? 'grab' : 'default';
}

function handleClick(event) {
    if (mode !== 'list') return;
    const index = pick(event);
    if (index >= 0) onSelect?.(index);
}
```

Regras que não podem mudar:

- O arraste **só começa se o raycast acertar exatamente a fita focada** (`pick(event) !== focusIndex` aborta). Arrastar o vazio ao redor não gira nada.
- **Sensibilidade `0.008` rad por pixel** nos dois eixos. **Limites: Y em ±0.85 rad** (≈ ±48,7°) e **X em ±0.7 rad** (≈ ±40,1°). O eixo X é invertido (`-dy`) para que puxar o mouse para baixo incline a fita mostrando a borda de cima — o gesto natural de "tombar" um objeto.
- `dragRotation` é **absoluto em relação ao ponto onde o arraste começou** (`dragStart`), não acumulativo: cada `pointerdown` zera `dragRotation`, então a fita sempre volta ao ângulo neutro no início de um novo gesto e o deslocamento total do cursor mapeia diretamente no ângulo.
- `setPointerCapture` (com `?.`) mantém os eventos chegando mesmo quando o cursor sai do canvas; `pointercancel` usa o mesmo handler de `pointerup`.
- `handleLeave` retorna cedo se estiver arrastando, para não zerar o hover no meio do gesto.
- `handleClick` só age em modo lista — um arraste terminando sobre a fita focada nunca dispara `onSelect`.
- Cursores: `grab` sobre a fita focada, `grabbing` durante o arraste, `default` fora dela.

Nos métodos expostos:

```js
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

Repare que `exit()` **não** zera `dragRotation`: a fita simplesmente volta ao alvo do modo lista pelos lerps, e o próximo `enter()` limpa o estado.

Complemente com o selo CSS `ARRASTE PARA GIRAR` (regra `#app.mode-detail .stage::after`, abaixo) — é a única affordance do gesto, então ela é obrigatória.

#### 5. O script da página: abrir e fechar um álbum

Em `src/pages/index.astro`, substitua a versão provisória de `openAlbum` pela definitiva e adicione `closeAlbum`. Os módulos `detailBackground`, `solarisPlayer`, `tapeCable` e `syncCoverPalette` são criados nos prompts 6, 7 e 8 — aqui você já faz as chamadas com optional chaining, e elas viram no-op enquanto os módulos não existirem.

```js
function openAlbum(index, { pushUrl = true, autoplay = true } = {}) {
    if (!root.classList.contains('mode-detail')) {
        collectionScrollY = window.scrollY;
    }
    albumIndex = index;
    trackIndex = 0;
    isPlaying = false;
    audio.pause();
    solarisPlayer?.setPlaying(false);
    audio.currentTime = 0;
    root.classList.add('mode-detail');
    detailBackground?.setActive(true);
    solarisPlayer?.setActive(true);
    tapeCable?.setActive(true);
    root.style.setProperty('--tint', currentAlbum()?.color || '#886644');
    syncCoverPalette(currentAlbum());
    shelf?.enter(index);
    loadTrack(autoplay);
    if (pushUrl) {
        const id = currentAlbum()?.id;
        if (id) history.pushState({ album: id }, '', `?fita=${id}`);
    }
}

function closeAlbum({ pushUrl = true } = {}) {
    detailBackground?.setActive(false);
    solarisPlayer?.setActive(false);
    tapeCable?.setActive(false);
    root.classList.remove('mode-detail');
    shelf?.exit();
    // O modo detalhe é mais curto que a coleção. Restaure a posição capturada
    // depois que a altura da estante voltar, senão o navegador prende o scrollY
    // em zero enquanto a visão de detalhe está aberta.
    requestAnimationFrame(() => {
        window.scrollTo({ top: collectionScrollY, left: 0, behavior: 'auto' });
        requestAnimationFrame(updateScroll);
    });
    if (pushUrl) history.pushState({}, '', location.pathname);
}
```

**Contrato explícito com os outros módulos** — não omita nenhuma destas chamadas, na ordem dada:

- `openAlbum` → `detailBackground.setActive(true)`, `solarisPlayer.setActive(true)`, `tapeCable.setActive(true)`, `root.style.setProperty('--tint', album.color)` e `syncCoverPalette(album)` (que, de forma assíncrona, extrai a paleta da capa e depois reescreve `--tint` com `palette.accent`, além de alimentar `detailBackground.setPalette` e `solarisPlayer.setPalette`).
- `closeAlbum` → os mesmos três `setActive(false)`.
- `openAlbum` também para o áudio e zera `currentTime` antes de trocar de álbum, e sempre chama `shelf.enter(index)` **antes** de `loadTrack`.
- O player (prompt 5) chama `shelf?.setPlayback(albumIndex, isPlaying)` a cada atualização, o que faz os carretéis da fita focada girarem enquanto toca.

#### 6. Roteamento por query string

```js
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
```

(já introduzido no prompt 3 — mantenha).

Botão voltar e histórico:

```js
backButton?.addEventListener('click', () => closeAlbum());

window.addEventListener('popstate', () => {
    const requested = new URLSearchParams(location.search).get('fita');
    const index = requested ? albums.findIndex((album) => album.id === requested) : -1;
    if (index >= 0) openAlbum(index, { pushUrl: false, autoplay: false });
    else closeAlbum({ pushUrl: false });
});

const initialId = new URLSearchParams(location.search).get('fita');
const initialIndex = initialId ? albums.findIndex((album) => album.id === initialId) : -1;
if (initialIndex >= 0) openAlbum(initialIndex, { pushUrl: false, autoplay: false });
```

Regras:

- A URL de um álbum aberto é **`?fita=<id>`**, com `history.pushState({ album: id }, '', ...)`. Fechar volta para `location.pathname` puro com `history.pushState({}, '', ...)`.
- Ao **abrir direto por URL** (F5 numa página `?fita=...`, ou vindo da rota `/2`), chame `openAlbum` com `{ pushUrl: false, autoplay: false }`. **Sem autoplay** — é uma exigência dos navegadores (áudio sem gesto do usuário é bloqueado) e evita som inesperado ao colar um link; o `pushUrl: false` impede duplicar a entrada no histórico que já está lá.
- No `popstate`, a mesma lógica: id presente → abre sem push e sem autoplay; id ausente → fecha sem push. Assim, os botões voltar/avançar do navegador atravessam as duas telas naturalmente.
- No prompt 3 já existe, logo depois de `syncRackScrollMetrics()`, o guard `if (!new URLSearchParams(location.search).has('fita')) { window.scrollTo(0, 0); }` — ele zera o scroll na entrada normal, mas **não** quando a página abre já num álbum (aí a posição não importa e mexer nela atrapalharia a restauração).

**Por que `scrollRestoration = 'manual'` e por que dois `requestAnimationFrame` no `closeAlbum`.** No modo detalhe, `.rack-scroll` passa a ter `height: auto` — a página encolhe para pouco mais que uma viewport e o navegador **clampa `window.scrollY` para perto de zero**. Se deixássemos a restauração automática do navegador agir, ou se tentássemos `window.scrollTo` no mesmo frame em que a classe `mode-detail` é removida, o valor seria descartado, porque a altura antiga (`calc(100svh + var(--rack-extra))`) ainda não voltou ao DOM. Por isso: (1) `history.scrollRestoration = 'manual'` desliga a heurística do navegador; (2) `collectionScrollY` é capturado no início de `openAlbum`, **só quando ainda não estamos em detalhe** (para não sobrescrever com um valor já clampado ao trocar de álbum estando em detalhe); (3) o `closeAlbum` remove a classe e agenda o `scrollTo` para o **próximo frame**, quando o layout já recalculou a altura da estante; (4) um **segundo** `requestAnimationFrame` chama `updateScroll`, para que a estante 3D só leia o `scrollY` depois que ele foi de fato aplicado — sem esse segundo frame o progresso seria calculado com o `scrollY` anterior e a câmera daria um salto visível.

#### 7. CSS do modo detalhe

Acrescente ao `<style is:global>` de `src/pages/index.astro`. Valores literais:

```css
#app.mode-detail { background: transparent; }
#app.mode-detail::after { position: fixed; z-index: 1; inset: 0; background: radial-gradient(ellipse 58% 70% at 50% 53%, transparent 38%, rgba(5,6,8,.035) 66%, rgba(4,5,7,.16) 100%); content: ''; pointer-events: none; }

#app.mode-detail .topbar { border-bottom-color: rgba(255,255,255,.17); background: linear-gradient(180deg, rgba(5,6,8,.76), rgba(5,6,8,.25)); box-shadow: 0 8px 28px rgba(0,0,0,.25); backdrop-filter: blur(12px); }

.back-button { display: none; align-items: center; gap: 9px; padding: 9px 16px 9px 12px; border: 1px solid rgba(245,232,210,.58); border-radius: 999px; color: #fff6e7; background: rgba(5,6,8,.52); box-shadow: 0 4px 12px rgba(0,0,0,.28); font: 10px monospace; letter-spacing: .12em; text-transform: uppercase; cursor: pointer; transition: border-color .2s, color .2s; }
.back-button span:first-child { font-size: 13px; }
.back-button:hover { border-color: #e0a05b; color: #e5a05b; }
#app.mode-detail .back-button { display: inline-flex; }

#app.mode-detail .workspace { display: grid; grid-template-columns: 1.15fr .85fr; gap: clamp(30px, 4.4vw, 72px); align-items: center; min-height: calc(100svh - 162px); padding: clamp(30px, 6vh, 64px) clamp(24px, 4.7vw, 78px); }
#app.mode-detail .rack-scroll { height: auto; }

#app.mode-detail .stage::before { position: absolute; top: 50%; left: 50%; z-index: 0; width: 82%; height: 61%; border-radius: 50%; background: radial-gradient(ellipse at center, rgba(0,0,0,.18) 0%, rgba(0,0,0,.1) 39%, color-mix(in srgb, var(--tint) 36%, transparent) 57%, transparent 76%); content: ''; filter: blur(52px); opacity: .58; pointer-events: none; transform: translate(-50%, -50%); }
#app.mode-detail .stage::after { position: absolute; right: 5%; bottom: 8%; z-index: 3; padding: 7px 10px; border: 1px solid rgba(255,255,255,.18); border-radius: 999px; color: #f0e8da; background: rgba(4,5,7,.6); box-shadow: 0 4px 13px rgba(0,0,0,.35); content: 'ARRASTE PARA GIRAR'; font: 9px monospace; letter-spacing: .16em; }
#app.mode-detail .stage canvas { position: relative; z-index: 1; touch-action: none; filter: drop-shadow(0 30px 30px rgba(0, 0, 0, .72)) drop-shadow(0 0 20px rgba(0,0,0,.38)); }
#app.mode-detail .stage { height: clamp(440px, 70vh, 720px); overflow: visible; }
```

E acrescente aos blocos de media query já existentes (declare o de 900px; complete o de 720px criado no prompt 3):

```css
@media (max-width: 900px) {
	#app.mode-detail .workspace { display: block; }
	#app.mode-detail .stage { height: 380px; margin-bottom: 28px; }
}
@media (max-width: 720px) {
	/* ...regras da topbar do prompt 3... */
	#app.mode-detail .workspace { padding: 30px 20px 40px; }
}
```

Notas obrigatórias sobre este CSS:

- **`#app.mode-detail { background: transparent; }`** é o que revela o canvas de fundo WebGL (prompt 7), que fica em `position: fixed; inset: 0; z-index: 0`. A transição de 1.1s declarada no `#app` base cuida do dissolve.
- **A vinheta `::after` do `#app`** é `fixed`, `z-index: 1`, e escurece só as bordas: transparente até 38% do raio, `rgba(5,6,8,.035)` em 66% e `rgba(4,5,7,.16)` na borda. É deliberadamente sutil — ela existe para dar profundidade ao fundo animado sem sujar o centro. `pointer-events: none` é obrigatório: sem ele, nenhum clique chegaria ao canvas.
- **O glow elíptico atrás da fita** é `#app.mode-detail .stage::before`: uma elipse centrada (`top/left: 50%` + `translate(-50%,-50%)`) de **82% × 61%** do palco, `border-radius: 50%`, com um `radial-gradient` que vai de preto translúcido no miolo (`rgba(0,0,0,.18)` a 0%, `rgba(0,0,0,.1)` a 39%) para **`color-mix(in srgb, var(--tint) 36%, transparent)` a 57%** e transparente a 76%, tudo com `filter: blur(52px)` e `opacity: .58`. É este `color-mix` que faz o halo atrás da fita assumir a cor do álbum atual, seguindo a `--tint` que `syncCoverPalette` reescreve. Fica em `z-index: 0`, atrás do canvas.
- **O canvas em modo detalhe** ganha `z-index: 1`, `touch-action: none` (indispensável para o arraste em telas de toque não virar rolagem da página) e um `drop-shadow` duplo: `0 30px 30px rgba(0,0,0,.72)` (a sombra projetada da fita, que segue a silhueta real por ser filtro no canvas com alpha) mais `0 0 20px rgba(0,0,0,.38)` (o contato/ambiente). `drop-shadow`, não `box-shadow` — o canvas é transparente e o box-shadow desenharia um retângulo.
- O **selo "ARRASTE PARA GIRAR"** fica no canto inferior direito do palco (`right: 5%; bottom: 8%`), `z-index: 3` (acima do canvas), pílula com `border-radius: 999px`, texto via `content`, `font: 9px monospace`, `letter-spacing: .16em`.
- O palco no detalhe tem altura `clamp(440px, 70vh, 720px)` e `overflow: visible` (para a sombra e o glow escaparem), e o `.rack-scroll` volta a `height: auto` — é isso que faz a página encolher e exige o cuidado de scroll descrito acima.
- O **grid do workspace** é `1.15fr .85fr`: a fita (esquerda) recebe pouco mais de espaço que o iPod (direita), com `gap: clamp(30px, 4.4vw, 72px)`, `align-items: center`, `min-height: calc(100svh - 162px)` (viewport menos a topbar de 88px e uma folga de 74px) e `padding: clamp(30px, 6vh, 64px) clamp(24px, 4.7vw, 78px)`. O `max-width: 1510px; margin: 0 auto` do `.workspace` base continua valendo aqui (e só aqui — na coleção ele é anulado por `max-width: none`).
- A **topbar no detalhe** volta ao fluxo (`position: relative; z-index: 2` da regra base), ganha borda inferior `rgba(255,255,255,.17)`, gradiente escuro `rgba(5,6,8,.76) → rgba(5,6,8,.25)`, sombra `0 8px 28px rgba(0,0,0,.25)` e `backdrop-filter: blur(12px)` — ela vira uma faixa de vidro fosco sobre o fundo animado.
- O **botão voltar** só aparece em detalhe (`display: none` no base, `display: inline-flex` sob `#app.mode-detail`). Contém uma seta `←` (com `font-size: 13px` no primeiro `<span>`) e a palavra "coleção"; no hover a borda e o texto viram `#e0a05b`/`#e5a05b`.
- **Breakpoint 900px:** o grid vira `display: block` — a fita passa a ficar acima do iPod, empilhados, com o palco fixado em `height: 380px` e `margin-bottom: 28px`.
- **Breakpoint 720px:** o padding do workspace cai para `30px 20px 40px` (além das regras de topbar do prompt 3 e das do iPod, prompt 5).
- O trilho lateral some no detalhe pela regra `.mode-detail .side-rail { opacity: 0; pointer-events: none; }` já escrita no prompt 3.

Ao final: clicar numa fita da coleção deve deitar aquela fita de frente para você em escala 1.12, dissolver as outras, revelar o mecanismo interno, mudar a URL para `?fita=<id>`, acender o halo com a cor do álbum; arrastar deve girá-la dentro dos limites; o botão voltar (e o botão voltar do navegador) deve devolver a pilha **na mesma posição de scroll** de onde você saiu.

---
