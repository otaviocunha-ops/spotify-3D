# Spotify 3D — Prompts de Reconstrução

Um arquivo por prompt, prontos para copiar e colar.

Rode **na ordem, na mesma conversa** com a IA — um por vez, com `npm run build` entre eles.

## Ordem

- [`00-contrato-canonico.md`](./00-contrato-canonico.md) — Contrato Canônico
- [`01-fundacao.md`](./01-fundacao.md) — Fundação, dados e identidade visual do projeto "Spotify 3D"
- [`02-modelo-3d-fita.md`](./02-modelo-3d-fita.md) — Modelo 3D da fita cassete
- [`03-tela-colecao.md`](./03-tela-colecao.md) — Tela de coleção: a pilha vertical de fitas
- [`04-tela-detalhe.md`](./04-tela-detalhe.md) — Tela de detalhe da fita: playlist, foco e roteamento
- [`05-player-ipod.md`](./05-player-ipod.md) — O player iPod: carcaça skeumórfica, tela e motor de reprodução
- [`06-fio-verlet.md`](./06-fio-verlet.md) — O fio Verlet que liga a fita 3D ao iPod
- [`07-background-fluted.md`](./07-background-fluted.md) — Fundo "Fluted Veil" e a paleta extraída da capa
- [`08-esfera-solaris.md`](./08-esfera-solaris.md) — Esfera Solaris reativa ao áudio
- [`09-estante-lombadas.md`](./09-estante-lombadas.md) — Página secundária: a estante de lombadas (`/2`)

## Assets

Os prompts não carregam binários. Junte a pasta `assets/` (8 capas `.jpg` + 11 MP3s) ao entregar — a extração de paleta lê os pixels das capas para gerar `--tint`, o glow atrás da fita e as 7 cores do shader de fundo. Sem elas, o projeto sai com outras cores mesmo com o código idêntico.
