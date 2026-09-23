export interface CompareImage {
  src: string;
  alt: string;
  caption: string | null;
}

export interface PromptBlock {
  type: 'step';
  promptType: 'code' | 'photo' | 'video';
  tagLabel: string;
  number: string;
  title: string;
  desc: string;
  codeLabel: string;
  images?: CompareImage[];
  videoSrc?: string | null;
  promptFile: string | null;
}

export interface HeadingBlock {
  type: 'h4';
  text: string;
}

export interface PreviewBlock {
  type: 'preview';
  images: [string, string][];
  caption: string | null;
}

export type Block = PromptBlock | HeadingBlock | PreviewBlock;

export interface Section {
  id: string;
  category: 'extra' | 'component' | 'section';
  badgeIcon: string;
  badgeLabel: string;
  title: string;
  intro: string;
  blocks: Block[];
}

export const sections: Section[] = [
  // ==========================================
  // CONTRATO CANÔNICO & VISÃO GERAL
  // ==========================================
  {
    id: "s0-contrato",
    category: "extra",
    badgeIcon: "solar:document-text-linear",
    badgeLabel: "Arquitetura & Contrato",
    title: "Contrato Canônico e Estrutura dos Módulos",
    intro: "Regras de interface, dependências exatas, convenções estritas de nomenclatura e IDs de DOM que amarram todos os 9 prompts do Spotify 3D.",
    blocks: [
      {
        type: 'step',
        promptType: 'code',
        tagLabel: 'Contrato Canônico',
        number: '00',
        title: 'Contrato Canônico de Arquitetura',
        desc: 'Mapeamento de arquivos por prompt, assinaturas de métodos obrigatórias (createTapeShelf, TapeCable, FlutedBackground, SolarisPlayer) e convenções do ecossistema.',
        codeLabel: 'Contrato de Arquitetura',
        images: [],
        videoSrc: null,
        promptFile: '00-contrato-canonico.md',
      },
    ],
  },

  // ==========================================
  // FUNDAÇÃO & SETUP
  // ==========================================
  {
    id: "s1-fundacao",
    category: "section",
    badgeIcon: "solar:programming-linear",
    badgeLabel: "Fundação & Setup",
    title: "Prompt 1 — Fundação, Dados e Identidade Visual",
    intro: "Scaffolding de um projeto Astro puro (sem Tailwind/frameworks), catálogo de álbuns em JSON, layout base e variáveis globais de cor e tipografia.",
    blocks: [
      {
        type: 'step',
        promptType: 'code',
        tagLabel: 'Prompt de código',
        number: '01',
        title: 'Fundação, Dados e Identidade Visual',
        desc: 'Configuração do package.json, astro.config.mjs, tsconfig.json, Layout.astro com fontes e variáveis de cor, e catálogo albums.json com os 8 álbuns do acervo.',
        codeLabel: 'Prompt de Código',
        images: [],
        videoSrc: null,
        promptFile: '01-fundacao.md',
      },
    ],
  },

  // ==========================================
  // MODELO 3D DA FITA
  // ==========================================
  {
    id: "s2-modelo-3d",
    category: "component",
    badgeIcon: "solar:box-minimalistic-linear",
    badgeLabel: "Three.js & 3D",
    title: "Prompt 2 — Modelo 3D da Fita Cassete",
    intro: "Implementação procedimental em Three.js em tape-shelf.js: carcaça com cantos arredondados, carretéis giratórios, rótulo impresso no Canvas 2D e materiais físicos.",
    blocks: [
      {
        type: 'step',
        promptType: 'code',
        tagLabel: 'Prompt Three.js',
        number: '02',
        title: 'Modelo 3D da Fita Cassete (tape-shelf.js)',
        desc: 'Constantes de dimensão, texturas procedurais via Canvas 2D (lombada e face da fita), MeshPhysicalMaterial com iluminação cinematográfica e carregamento assíncrono de capas.',
        codeLabel: 'Prompt de Código',
        images: [],
        videoSrc: null,
        promptFile: '02-modelo-3d-fita.md',
      },
    ],
  },

  // ==========================================
  // TELA DE COLEÇÃO
  // ==========================================
  {
    id: "s3-tela-colecao",
    category: "section",
    badgeIcon: "solar:layers-minimalistic-linear",
    badgeLabel: "Interface & Câmera",
    title: "Prompt 3 — Tela de Coleção: Pilha Vertical de Fitas",
    intro: "Navegação na estante de fitas: câmera em perspectiva, scroll suave com interpolação contínua (lerp), seleção por Raycast e trilho lateral de progresso.",
    blocks: [
      {
        type: 'step',
        promptType: 'code',
        tagLabel: 'Prompt de interface',
        number: '03',
        title: 'Tela de Coleção: Pilha Vertical 3D',
        desc: 'Criação do index.astro com container WebGL, topbar, trilho lateral de navegação e integração do loop de animação com hover e clique nas fitas.',
        codeLabel: 'Prompt de Código',
        images: [],
        videoSrc: null,
        promptFile: '03-tela-colecao.md',
      },
    ],
  },

  // ==========================================
  // TELA DE DETALHE
  // ==========================================
  {
    id: "s4-tela-detalhe",
    category: "section",
    badgeIcon: "solar:playlist-minimalistic-2-linear",
    badgeLabel: "Modo Detalhe",
    title: "Prompt 4 — Tela de Detalhe da Fita e Playlist",
    intro: "Transição cinemática de câmera para o modo detalhe: inspeção 360° da fita por arrasto do mouse e lista completa de músicas com seleção e status de reprodução.",
    blocks: [
      {
        type: 'step',
        promptType: 'code',
        tagLabel: 'Prompt de código',
        number: '04',
        title: 'Tela de Detalhe da Fita e Playlist',
        desc: 'Transição suave entre modos list e detail, rotação livre da fita com amortecimento de inércia e renderização dinâmica da tracklist.',
        codeLabel: 'Prompt de Código',
        images: [],
        videoSrc: null,
        promptFile: '04-tela-detalhe.md',
      },
    ],
  },

  // ==========================================
  // PLAYER IPOD
  // ==========================================
  {
    id: "s5-player-ipod",
    category: "component",
    badgeIcon: "solar:music-library-2-linear",
    badgeLabel: "Player iPod",
    title: "Prompt 5 — O Player iPod Skeumórfico",
    intro: "Construção do player retrô: carcaça metálica com textura escovada, display LCD monocromático, click-wheel tátil e motor completo de áudio HTML5 com shuffle e repeat.",
    blocks: [
      {
        type: 'step',
        promptType: 'code',
        tagLabel: 'Prompt de componente',
        number: '05',
        title: 'Player iPod: Carcaça, Tela e Reprodução',
        desc: 'Markup semântico aside.now-playing, estilização detalhada de botões e tela, e lógica completa de reprodução com sincronia de faixas.',
        codeLabel: 'Prompt de Código',
        images: [],
        videoSrc: null,
        promptFile: '05-player-ipod.md',
      },
    ],
  },

  // ==========================================
  // FIO VERLET
  // ==========================================
  {
    id: "s6-fio-verlet",
    category: "component",
    badgeIcon: "solar:link-minimalistic-2-linear",
    badgeLabel: "Física SVG",
    title: "Prompt 6 — O Fio Verlet 3D-para-DOM",
    intro: "Simulação de cabo elástico em SVG ligando o ponto 3D do conector da fita cassete ao conector P2 do player no DOM, unindo o mundo WebGL ao documento HTML.",
    blocks: [
      {
        type: 'step',
        promptType: 'code',
        tagLabel: 'Prompt de física',
        number: '06',
        title: 'Fio Verlet Conectando WebGL e DOM (tape-cable.js)',
        desc: 'Implementação de simulação física de partículas por Verlet, gravidade, restrições de distância e projeção de coordenadas 3D para o plano 2D da viewport.',
        codeLabel: 'Prompt de Código',
        images: [],
        videoSrc: null,
        promptFile: '06-fio-verlet.md',
      },
    ],
  },

  // ==========================================
  // BACKGROUND FLUTED
  // ==========================================
  {
    id: "s7-background-fluted",
    category: "extra",
    badgeIcon: "solar:pallete-2-linear",
    badgeLabel: "Shader GLSL",
    title: "Prompt 7 — Fundo 'Fluted Veil' e Paleta Dinâmica",
    intro: "Shader GLSL fullscreen de vidro canelado animado com cores extraídas dinamicamente dos pixels da capa do álbum selecionado via Canvas.",
    blocks: [
      {
        type: 'step',
        promptType: 'code',
        tagLabel: 'Prompt de shaders',
        number: '07',
        title: 'Fluted Veil & Extração de Paleta (color-palette.js)',
        desc: 'Extração cromática da capa para gerar tint e iluminação, alimentando o shader de colunas verticais de vidro com refração térmica animada.',
        codeLabel: 'Prompt de Código',
        images: [],
        videoSrc: null,
        promptFile: '07-background-fluted.md',
      },
    ],
  },

  // ==========================================
  // ESFERA SOLARIS
  // ==========================================
  {
    id: "s8-esfera-solaris",
    category: "extra",
    badgeIcon: "solar:soundwave-linear",
    badgeLabel: "Web Audio API",
    title: "Prompt 8 — Esfera Solaris Reativa ao Áudio",
    intro: "Visualizador esférico com nuvem de pontos em WebGL usando Web Audio API, deformação por ruído simplex e pulsos solares reativos às batidas de bateria.",
    blocks: [
      {
        type: 'step',
        promptType: 'code',
        tagLabel: 'Prompt WebGL/Audio',
        number: '08',
        title: 'Esfera Solaris Reativa (solaris-player.js)',
        desc: 'Análise de FFT de frequência e detecção de transientes no áudio, renderizando uma esfera oca animada no display do iPod.',
        codeLabel: 'Prompt de Código',
        images: [],
        videoSrc: null,
        promptFile: '08-esfera-solaris.md',
      },
    ],
  },
];
