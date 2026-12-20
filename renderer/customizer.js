(() => {
  'use strict';

  const api = window.customizerAPI || null;

  /* ---------------- Fallback Translations (pt-BR) ---------------- */
  const FALLBACK_I18N = {
    brandTitle: 'Studio',
    brandSub: 'Personalizar',
    minimize: 'Minimizar',
    close: 'Fechar',
    tabThemes: 'Temas',
    tabVisual: 'Visual',
    tabEffects: 'Efeitos & Áudio',
    tabPresets: 'Presets',

    groupGtaVi: 'GTA VI',
    heroEdition: 'Vice Edition',
    groupStudio: 'Studio',
    groupAesthetic: 'Aesthetic',

    sectionColors: 'Paleta de Cores',
    accentColor: 'Destaque',
    secondaryColor: 'Secundária',
    sectionArtMode: 'Modo da Capa',
    sectionMaterial: 'Material do Vinil',
    sectionTonearmFinish: 'Acabamento do Braço',
    sectionSpindle: 'Pino Central',
    sectionBadge: 'Estilo do Badge',
    sectionGeometry: 'Forma & Presença',

    opacity: 'Opacidade',
    platterScale: 'Escala do Disco',
    trackTilt: 'Inclinação',
    size: 'Tamanho',

    sectionVisualizer: 'Visualizador LED',
    glowIntensity: 'Intensidade do Glow',
    sectionToggles: 'Camadas & Interação',
    progressRing: 'Anel de Progresso',
    progressRingDesc: 'Mostra o andamento da faixa na borda',
    hoverControls: 'Mini Controles no Hover',
    hoverControlsDesc: 'Play, pausa e troca ao passar o mouse',
    particles: 'Partículas',
    particlesDesc: 'Brilhos atmosféricos reativos ao som',
    showTonearm: 'Braço do Vinil',
    showTonearmDesc: 'Agulha animada que acompanha a mídia',
    notifyTrackChange: 'Notificar Troca de Faixa',
    notifyTrackChangeDesc: 'Exibe um badge discreto ao mudar música',
    studioObsCleanMode: 'Modo Limpo OBS / Stream',
    studioObsCleanModeHint: 'Oculta controles e badges para captura limpa',

    sectionAudio: 'Textura & Scratch',
    crackleLevel: 'Chiado de Vinil',
    crackleOff: 'Desligado',
    crackleSubtle: 'Sutil',
    crackleVintage: 'Vintage',
    scratchSensitivity: 'Sensibilidade do Scratch',
    scratchSlow: 'Preciso',
    scratchBalanced: 'Equilibrado',
    scratchFast: 'Rápido',
    perTurn: 'volta',

    savePresetTitle: 'Salvar Visual Atual',
    presetPlaceholder: 'Ex: Meu Vice Noturno...',
    saveBtn: 'Salvar',
    savedPresetsTitle: 'Presets Salvos',
    applyBtn: 'Aplicar',
    deleteAria: 'Excluir preset',
    emptyPresetsTitle: 'Nenhum preset salvo ainda',
    emptyPresetsDesc: 'Monte seu visual favorito e salve aqui para trocar com 1 clique.',
    resetThemeTitle: 'Restaurar Padrões do Tema',
    resetThemeDesc: 'Volta cores, material, luzes e geometria para a definição original do tema ativo.',
    resetThemeBtn: 'Restaurar',

    resetBtn: 'Reset',
    doneBtn: 'Concluir',

    statusLive: 'Prévia ao vivo ativa',
    statusPreviewing: 'Prévia ao vivo...',
    statusSaved: 'Alteração aplicada',
    statusThemeApplied: 'Tema aplicado',
    statusPresetSaved: 'Preset salvo',
    statusPresetApplied: 'Preset aplicado',
    statusPresetDeleted: 'Preset removido',
    statusReset: 'Padrões do tema restaurados',
    statusNameRequired: 'Digite um nome para o preset',

    studioThemeCodeTitle: 'Código de Tema',
    studioThemeCodeShareHeading: 'Compartilhar ou Importar',
    studioThemeCodeShareDesc: 'Gere um código VINYL1 para dividir seu visual.',
    studioThemeCodeCopyBtn: 'Copiar Código',
    studioThemeCodeImportBtn: 'Importar',
    studioThemeCodePlaceholder: 'VINYL1:...',
    studioThemeCodeCopied: 'Código copiado para a área de transferência!',
    studioThemeCodeImported: 'Tema importado com sucesso!',
    studioThemeCodeInvalid: 'Código de tema inválido',
    studioThemeCodeUnavailable: 'Recurso de código de tema indisponível nesta versão.',
    studioThemeCodeCopyFallback: 'Código pronto no campo abaixo — pressione Ctrl+C para copiar.',
    studioThemeCodeErrEmpty: 'Cole um código VINYL1 antes de importar.',
    studioThemeCodeErrPrefix: 'O código deve começar com VINYL1:.',
    studioThemeCodeErrLength: 'O código é muito longo ou foi truncado.',
    studioThemeCodeErrFormat: 'Formato inválido — verifique se você copiou o código completo.',
    studioThemeCodeErrVersion: 'Versão de código não suportada por este app.',
    studioThemeCodeErrNoKeys: 'Nenhuma configuração visual válida encontrada no código.',

    artPicture: 'Picture',
    artBlend: 'Blend',
    artClassic: 'Clássico',

    vizOff: 'Off',
    vizRingBars: 'Barras',
    vizWaveform: 'Onda',
    vizPulseHalo: 'Halo',
    vizRadialDots: 'Pontos',
    vizVuArc: 'Arco VU'
  };

  /* ---------------- Fallback Themes & Enums ---------------- */
  const FALLBACK_THEMES = [
    {
      id: 'gta6-vice-sunset',
      name: 'Vice City Sunset',
      group: 'gta6',
      previewColors: ['#1e002e', '#0044c7', '#ea027b', '#ffa121'],
      defaults: { customAccent: '#ea027b', customSecondary: '#ffa121', vinylMaterial: 'translucent-smoke', tonearmFinish: 'anodized-pink', spindleStyle: 'led-ring', badgeStyle: 'neon-border', visualizerMode: 'ring-bars', glowIntensity: 0.78 }
    },
    {
      id: 'gta6-leonida-ocean',
      name: 'Leonida Ocean',
      group: 'gta6',
      previewColors: ['#050219', '#50b9de', '#24978b', '#e1417e'],
      defaults: { customAccent: '#50b9de', customSecondary: '#e1417e', vinylMaterial: 'neon-splatter', tonearmFinish: 'anodized-cyan', spindleStyle: 'led-ring', badgeStyle: 'neon-border', visualizerMode: 'waveform', glowIntensity: 0.72 }
    },
    {
      id: 'gta6-vice-gold',
      name: 'Vice Gold',
      group: 'gta6',
      previewColors: ['#1d002d', '#ffc521', '#fd9648', '#a678c4'],
      defaults: { customAccent: '#ffc521', customSecondary: '#a678c4', vinylMaterial: 'gold-foil', tonearmFinish: 'brushed-gold', spindleStyle: 'gold-cap', badgeStyle: 'glass-pill', visualizerMode: 'vu-arc', glowIntensity: 0.68 }
    },
    {
      id: 'gta6-midnight-flamingo',
      name: 'Midnight Flamingo',
      group: 'gta6',
      previewColors: ['#260236', '#d14198', '#ff568f', '#79b7cc'],
      defaults: { customAccent: '#ff568f', customSecondary: '#79b7cc', vinylMaterial: 'marble-swirl', tonearmFinish: 'matte-black', spindleStyle: 'diamond', badgeStyle: 'neon-border', visualizerMode: 'radial-dots', glowIntensity: 0.82 }
    },
    {
      id: 'obsidian-studio',
      name: 'Obsidian Studio',
      group: 'studio',
      previewColors: ['#0b0b0e', '#25272e', '#8c9099', '#f2ead6'],
      defaults: { customAccent: '#f2ead6', customSecondary: '#8c9099', vinylMaterial: 'classic-black', tonearmFinish: 'chrome', spindleStyle: 'classic-chrome', badgeStyle: 'glass-pill', visualizerMode: 'pulse-halo', glowIntensity: 0.32 }
    },
    {
      id: 'arctic-glass',
      name: 'Arctic Glass',
      group: 'studio',
      previewColors: ['#13202c', '#6fb2cc', '#a4e0f8', '#e8f7ff'],
      defaults: { customAccent: '#a4e0f8', customSecondary: '#e8f7ff', vinylMaterial: 'clear-crystal', tonearmFinish: 'titanium', spindleStyle: 'classic-chrome', badgeStyle: 'glass-pill', visualizerMode: 'waveform', glowIntensity: 0.38 }
    },
    {
      id: 'sakura-lofi',
      name: 'Sakura Lo-Fi',
      group: 'aesthetic',
      previewColors: ['#f4a8c0', '#e8c4b2', '#24142b'],
      defaults: { customAccent: '#f4a8c0', customSecondary: '#e8c4b2', vinylMaterial: 'marble-swirl', tonearmFinish: 'rose-gold', spindleStyle: 'minimal-dot', badgeStyle: 'glass-pill', visualizerMode: 'radial-dots', glowIntensity: 0.56 }
    },
    {
      id: 'cyber-emerald',
      name: 'Cyber Emerald',
      group: 'studio',
      previewColors: ['#04120d', '#0f4732', '#149466', '#10e88a'],
      defaults: { customAccent: '#10e88a', customSecondary: '#149466', vinylMaterial: 'neon-splatter', tonearmFinish: 'matte-black', spindleStyle: 'led-ring', badgeStyle: 'neon-border', visualizerMode: 'ring-bars', glowIntensity: 0.5 }
    }
  ];

  const FALLBACK_ENUMS = {
    vinylMaterial: [
      'classic-black',
      'translucent-smoke',
      'clear-crystal',
      'marble-swirl',
      'gold-foil',
      'holographic',
      'neon-splatter',
      'matte-obsidian'
    ],
    tonearmFinish: [
      'chrome',
      'brushed-gold',
      'matte-black',
      'rose-gold',
      'titanium',
      'neon-edge',
      'anodized-pink',
      'anodized-cyan'
    ],
    visualizerMode: [
      'off',
      'ring-bars',
      'waveform',
      'pulse-halo',
      'radial-dots',
      'vu-arc'
    ],
    spindleStyle: [
      'classic-chrome',
      'gold-cap',
      'minimal-dot',
      'led-ring',
      'vinyl-core',
      'diamond'
    ],
    badgeStyle: [
      'glass-pill',
      'neon-border',
      'minimal',
      'retro-label',
      'hidden'
    ],
    artMode: ['picture', 'blend', 'classic']
  };

  const QUICK_PALETTES = [
    ['#ff2e93', '#ff8c42'],
    ['#00e5ff', '#26ffc9'],
    ['#f5c542', '#ff7b29'],
    ['#ff4fd8', '#8a4fff'],
    ['#34d399', '#38bdf8'],
    ['#f43f5e', '#fb923c'],
    ['#a78bfa', '#f472b6'],
    ['#e5e7eb', '#9ca3af']
  ];

  const MATERIAL_SWATCHES = {
    'classic-black': 'conic-gradient(from 120deg, #101015, #3a3a46 14%, #0d0d12 36%, #181820 58%, #474756 72%, #0e0e13 90%)',
    'translucent-smoke': 'radial-gradient(circle at 35% 30%, rgba(var(--accent-rgb), 0.92), rgba(var(--accent-rgb), 0.25) 68%, rgba(20, 14, 34, 0.85))',
    'clear-crystal': 'radial-gradient(circle at 30% 28%, rgba(255,255,255,0.8), rgba(200,220,255,0.18) 55%, rgba(255,255,255,0.4) 100%)',
    'marble-swirl': 'conic-gradient(from 40deg, var(--accent), #241934 25%, var(--accent-2) 52%, #1d142b 76%, var(--accent))',
    'gold-foil': 'conic-gradient(from 130deg, #8f6314, #ffe17d 18%, #9f6f18 40%, #f5c542 66%, #6e4b0e 88%)',
    'holographic': 'conic-gradient(from 0deg, #ff4fd8, #00e5ff, #f5c542, #7c3aed, #ff4fd8)',
    'neon-splatter': 'radial-gradient(circle at 30% 30%, var(--accent) 0 18%, transparent 19%), radial-gradient(circle at 72% 68%, var(--accent-2) 0 22%, #121018 23%)',
    'matte-obsidian': 'radial-gradient(circle at 35% 30%, #2f2f38, #14141a 78%)',
    glossy: 'conic-gradient(from 120deg, #101015, #3a3a46 14%, #0d0d12 36%, #181820 58%, #474756 72%, #0e0e13 90%)',
    black: 'conic-gradient(from 120deg, #101015, #3a3a46 14%, #0d0d12 36%, #181820 58%, #474756 72%, #0e0e13 90%)',
    classic: 'conic-gradient(from 120deg, #101015, #3a3a46 14%, #0d0d12 36%, #181820 58%, #474756 72%, #0e0e13 90%)',
    matte: 'radial-gradient(circle at 35% 30%, #2f2f38, #14141a 78%)',
    translucent: 'radial-gradient(circle at 35% 30%, rgba(var(--accent-rgb), 0.92), rgba(var(--accent-rgb), 0.25) 68%, rgba(20, 14, 34, 0.85))',
    clear: 'radial-gradient(circle at 30% 28%, rgba(255,255,255,0.8), rgba(200,220,255,0.18) 55%, rgba(255,255,255,0.4) 100%)',
    glass: 'radial-gradient(circle at 30% 28%, rgba(255,255,255,0.8), rgba(180,220,255,0.16) 58%, rgba(255,255,255,0.4) 100%)',
    frosted: 'radial-gradient(circle at 30% 28%, rgba(245,245,255,0.68), rgba(160,165,190,0.32) 70%)',
    marbled: 'conic-gradient(from 40deg, var(--accent), #241934 25%, var(--accent-2) 52%, #1d142b 76%, var(--accent))',
    splatter: 'radial-gradient(circle at 30% 30%, var(--accent) 0 18%, transparent 19%), radial-gradient(circle at 72% 68%, var(--accent-2) 0 22%, #121018 23%)',
    prism: 'conic-gradient(from 0deg, #ff4fd8, #00e5ff, #f5c542, #7c3aed, #ff4fd8)',
    iridescent: 'conic-gradient(from 20deg, #ff6ec7, #7cf7ff, #ffe08a, #b388ff, #ff6ec7)',
    gold: 'conic-gradient(from 130deg, #8f6314, #ffe17d 18%, #9f6f18 40%, #f5c542 66%, #6e4b0e 88%)',
    chrome: 'conic-gradient(from 110deg, #64748b, #f8fafc 20%, #475569 44%, #e2e8f0 70%, #334155 90%)',
    carbon: 'repeating-linear-gradient(45deg, #1b1c22 0 2px, #2d2f39 2px 4px)',
    color: 'radial-gradient(circle at 35% 30%, var(--accent-2), var(--accent) 75%)'
  };

  const TONEARM_SWATCHES = {
    chrome: 'linear-gradient(135deg, #ffffff, #64748b 52%, #e2e8f0)',
    'brushed-gold': 'linear-gradient(135deg, #fef08a, #ca8a04 58%, #f59e0b)',
    'matte-black': 'linear-gradient(135deg, #3f3f46, #18181b 70%)',
    'rose-gold': 'linear-gradient(135deg, #fecdd3, #be6b79 62%, #fda4af)',
    titanium: 'linear-gradient(135deg, #cbd5e1, #475569 65%)',
    'neon-edge': 'linear-gradient(135deg, var(--accent), var(--accent-2))',
    'anodized-pink': 'linear-gradient(135deg, #ff568f, #d14198 62%, #4a124e)',
    'anodized-cyan': 'linear-gradient(135deg, #79b7cc, #50b9de 58%, #1b485b)',
    silver: 'linear-gradient(135deg, #f8fafc, #94a3b8 60%, #e2e8f0)',
    aluminum: 'linear-gradient(135deg, #e2e8f0, #9ca3af 65%, #cbd5e1)',
    gold: 'linear-gradient(135deg, #fef08a, #ca8a04 58%, #f59e0b)',
    brass: 'linear-gradient(135deg, #fde68a, #b45309 62%, #d97706)',
    black: 'linear-gradient(135deg, #3f3f46, #18181b 70%)',
    obsidian: 'linear-gradient(135deg, #312e45, #0f0d18 75%)',
    gunmetal: 'linear-gradient(135deg, #64748b, #1e293b 70%)',
    neon: 'linear-gradient(135deg, var(--accent), var(--accent-2))',
    accent: 'linear-gradient(135deg, var(--accent), var(--accent-2))',
    copper: 'linear-gradient(135deg, #fdba74, #9a3412 72%)'
  };

  const LABEL_PRETTY_MAP = {
    'classic-black': 'Preto Clássico',
    'translucent-smoke': 'Fumê Translúcido',
    'clear-crystal': 'Cristal',
    'marble-swirl': 'Mármore Swirl',
    'gold-foil': 'Ouro Foil',
    'neon-splatter': 'Neon Splatter',
    'matte-obsidian': 'Obsidiana Fosco',
    'brushed-gold': 'Ouro Escovado',
    'neon-edge': 'Borda Neon',
    'anodized-pink': 'Rosa Anodizado',
    'anodized-cyan': 'Ciano Anodizado',
    'classic-chrome': 'Cromado Clássico',
    'gold-cap': 'Tampa Ouro',
    'minimal-dot': 'Ponto Minimal',
    'led-ring': 'Anel LED',
    'vinyl-core': 'Miolo Vinil',
    'diamond': 'Diamante',
    'glass-pill': 'Vidro Pill',
    'neon-border': 'Borda Neon',
    'retro-label': 'Etiqueta Retrô',
    'hidden': 'Oculto',
    'glossy': 'Glossy',
    'black': 'Preto Clássico',
    'matte': 'Fosco',
    'translucent': 'Translúcido',
    'clear': 'Transparente',
    'glass': 'Vidro',
    'frosted': 'Jateado',
    'marbled': 'Marmorizado',
    'splatter': 'Splatter',
    'holographic': 'Holográfico',
    'prism': 'Prisma',
    'iridescent': 'Iridescente',
    'gold': 'Ouro',
    'chrome': 'Cromado',
    'silver': 'Prata',
    'aluminum': 'Alumínio',
    'brass': 'Latão',
    'matte-black': 'Preto Fosco',
    'obsidian': 'Obsidiana',
    'gunmetal': 'Gunmetal',
    'titanium': 'Titânio',
    'rose-gold': 'Rosé Gold',
    'copper': 'Cobre',
    'neon': 'Neon',
    'classic': 'Clássico',
    'minimal': 'Minimal',
    'glow': 'Glow',
    'ring': 'Anel',
    'solid': 'Sólido',
    'dot': 'Ponto',
    'pin': 'Pino',
    'off': 'Off',
    'ring-bars': 'Barras',
    'waveform': 'Onda',
    'pulse-halo': 'Halo',
    'radial-dots': 'Pontos',
    'vu-arc': 'Arco VU',
    'picture': 'Picture',
    'blend': 'Blend',
    'color': 'Colorido',
    'carbon': 'Carbono'
  };

  /* ---------------- State ---------------- */
  const state = {
    settings: {},
    themes: [],
    enums: {},
    translations: {},
    activeTab: 'themes',
    draggingKeys: new Set(),
    rafPreviewId: null,
    pendingPreviewPatch: null,
    statusTimer: null,
    flashTimer: null,
    themeCodeFeedbackTimer: null,
    copyCheckTimer: null
  };

  /* ---------------- DOM References ---------------- */
  const els = {
    brandTitle: document.getElementById('brand-title'),
    brandSub: document.getElementById('brand-sub'),
    headerLiveBadge: document.getElementById('header-live-badge'),
    btnMinimize: document.getElementById('btn-minimize'),
    btnClose: document.getElementById('btn-close'),

    tabBar: document.querySelector('.tab-bar'),
    tabIndicator: document.getElementById('tab-indicator'),
    tabBtns: Array.from(document.querySelectorAll('.tab-btn')),
    tabPanels: Array.from(document.querySelectorAll('.tab-panel')),
    studioBody: document.getElementById('studio-body'),

    themesContainer: document.getElementById('themes-container'),
    activeThemePill: document.getElementById('active-theme-pill'),

    inputAccent: document.getElementById('input-accent-color'),
    inputSecondary: document.getElementById('input-secondary-color'),
    swatchAccent: document.getElementById('swatch-accent'),
    swatchSecondary: document.getElementById('swatch-secondary'),
    hexAccent: document.getElementById('hex-accent'),
    hexSecondary: document.getElementById('hex-secondary'),
    quickSwatches: document.getElementById('quick-swatches'),

    artModeGrid: document.getElementById('art-mode-grid'),
    vinylMaterialGrid: document.getElementById('vinyl-material-grid'),
    tonearmFinishGrid: document.getElementById('tonearm-finish-grid'),
    spindleStyleGrid: document.getElementById('spindle-style-grid'),
    badgeStyleGrid: document.getElementById('badge-style-grid'),

    sliderOpacity: document.getElementById('slider-opacity'),
    valOpacity: document.getElementById('val-opacity'),
    sliderPlatterScale: document.getElementById('slider-platter-scale'),
    valPlatterScale: document.getElementById('val-platter-scale'),
    sliderTrackTilt: document.getElementById('slider-track-tilt'),
    valTrackTilt: document.getElementById('val-track-tilt'),
    sliderSize: document.getElementById('slider-size'),
    valSize: document.getElementById('val-size'),

    visualizerModeGrid: document.getElementById('visualizer-mode-grid'),
    sliderGlow: document.getElementById('slider-glow'),
    valGlow: document.getElementById('val-glow'),

    toggleProgressRing: document.getElementById('toggle-progress-ring'),
    toggleHoverControls: document.getElementById('toggle-hover-controls'),
    toggleParticles: document.getElementById('toggle-particles'),
    toggleTonearm: document.getElementById('toggle-tonearm'),
    toggleTrackToast: document.getElementById('toggle-track-toast'),
    toggleObsCleanMode: document.getElementById('toggle-obs-clean-mode'),

    sliderCrackle: document.getElementById('slider-crackle'),
    valCrackle: document.getElementById('val-crackle'),
    sliderScratch: document.getElementById('slider-scratch'),
    valScratch: document.getElementById('val-scratch'),

    snapshotDisc: document.getElementById('snapshot-disc'),
    snapshotTheme: document.getElementById('snapshot-theme'),
    snapshotDetail: document.getElementById('snapshot-detail'),
    presetNameInput: document.getElementById('preset-name-input'),
    btnSavePreset: document.getElementById('btn-save-preset'),
    presetsCount: document.getElementById('presets-count'),
    presetsList: document.getElementById('presets-list'),
    btnResetTheme: document.getElementById('btn-reset-theme'),

    themeCodeSection: document.getElementById('theme-code-section'),
    themeCodeInput: document.getElementById('theme-code-input'),
    btnCopyThemeCode: document.getElementById('btn-copy-theme-code'),
    btnImportThemeCode: document.getElementById('btn-import-theme-code'),
    themeCodeFeedback: document.getElementById('theme-code-feedback'),

    statusPill: document.getElementById('status-pill'),
    statusText: document.getElementById('status-text'),
    btnFooterReset: document.getElementById('btn-footer-reset'),
    btnFooterDone: document.getElementById('btn-footer-done')
  };

  /* ---------------- Helpers ---------------- */
  function t(key, fallbackOverride) {
    const tr = state.translations;
    if (tr && typeof tr === 'object') {
      if (tr.customizer && typeof tr.customizer[key] === 'string' && tr.customizer[key]) {
        return tr.customizer[key];
      }
      const flatCandidates = [
        `customizer_${key}`,
        `cust_${key}`,
        `studio_${key}`,
        key
      ];
      for (const k of flatCandidates) {
        if (typeof tr[k] === 'string' && tr[k]) return tr[k];
      }
    }
    if (typeof fallbackOverride === 'string') return fallbackOverride;
    return FALLBACK_I18N[key] || key;
  }

  function resolveKey(candidates, defaultKey) {
    const s = state.settings;
    if (s && typeof s === 'object') {
      for (const k of candidates) {
        if (Object.prototype.hasOwnProperty.call(s, k)) return k;
      }
    }
    return defaultKey;
  }

  function getSetting(candidates, fallback) {
    const s = state.settings;
    if (s && typeof s === 'object') {
      for (const k of candidates) {
        if (s[k] !== undefined && s[k] !== null) return s[k];
      }
    }
    return fallback;
  }

  function normalizeHex(hex, fallback) {
    if (typeof hex !== 'string') return fallback;
    const clean = hex.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toLowerCase();
    if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
      return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`.toLowerCase();
    }
    return fallback;
  }

  function hexToRgb(hex) {
    const norm = normalizeHex(hex, '#ff2e93');
    const r = parseInt(norm.slice(1, 3), 16);
    const g = parseInt(norm.slice(3, 5), 16);
    const b = parseInt(norm.slice(5, 7), 16);
    return { r, g, b, str: `${r}, ${g}, ${b}` };
  }

  function isLightColor(hex) {
    const { r, g, b } = hexToRgb(hex);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.62;
  }

  function humanizeId(raw) {
    const s = String(raw || '').trim();
    const low = s.toLowerCase();
    if (LABEL_PRETTY_MAP[low]) return LABEL_PRETTY_MAP[low];
    return s
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }

  function normalizeEnumList(rawList, fallback) {
    const src = Array.isArray(rawList) && rawList.length > 0 ? rawList : fallback;
    return src.map((item) => {
      if (typeof item === 'string') {
        return { id: item, label: humanizeId(item) };
      }
      if (item && typeof item === 'object') {
        const id = String(item.id ?? item.value ?? item.key ?? '');
        const label = String(item.label ?? item.name ?? humanizeId(id));
        return { id, label };
      }
      return null;
    }).filter((x) => x && x.id);
  }

  function extractPreviewPalette(theme) {
    const fallbackAccent = '#ff2e93';
    const fallbackSecondary = '#ff8c42';
    const fallbackBase = '#160f26';

    if (!theme) {
      return { accent: fallbackAccent, secondary: fallbackSecondary, base: fallbackBase, list: [fallbackAccent, fallbackSecondary, fallbackBase] };
    }

    const pc = theme.previewColors;
    const defs = theme.defaults || {};
    let accent = defs.customAccent || defs.accent || theme.accent || fallbackAccent;
    let secondary = defs.customSecondary || defs.secondary || theme.secondary || fallbackSecondary;
    let base = fallbackBase;
    let list = [];

    if (Array.isArray(pc) && pc.length > 0) {
      list = pc.filter((c) => typeof c === 'string' && c.trim());
      if (list[0]) accent = list[0];
      if (list[1]) secondary = list[1];
      if (list[2]) base = list[2];
    } else if (pc && typeof pc === 'object') {
      accent = pc.accent || pc.primary || pc.glow || accent;
      secondary = pc.secondary || pc.accent2 || pc.highlight || secondary;
      base = pc.disc || pc.bg || pc.base || pc.surface || base;
      list = [accent, secondary, base];
    } else {
      list = [accent, secondary, base];
    }

    return {
      accent: normalizeHex(accent, fallbackAccent),
      secondary: normalizeHex(secondary, fallbackSecondary),
      base: normalizeHex(base, fallbackBase),
      list
    };
  }

  function normalizeGroupKey(groupRaw) {
    const g = String(groupRaw || 'studio').trim().toLowerCase();
    if (g.includes('gta') || g.includes('vice') || g === 'hero') return 'gta-vi';
    if (g.includes('studio') || g.includes('pro') || g.includes('classic')) return 'studio';
    if (g.includes('aesth') || g.includes('mood') || g.includes('vibe') || g.includes('lofi')) return 'aesthetic';
    return g;
  }

  function getGroupDisplayInfo(groupKey) {
    if (groupKey === 'gta-vi') {
      return { label: t('groupGtaVi', 'GTA VI'), hero: true, order: 0 };
    }
    if (groupKey === 'studio') {
      return { label: t('groupStudio', 'Studio'), hero: false, order: 1 };
    }
    if (groupKey === 'aesthetic') {
      return { label: t('groupAesthetic', 'Aesthetic'), hero: false, order: 2 };
    }
    return { label: humanizeId(groupKey), hero: false, order: 10 };
  }

  function getActiveThemeId() {
    return getSetting(['themeId', 'theme', 'activeTheme'], state.themes[0]?.id || 'vice-city-sunset');
  }

  function getActiveThemeObj() {
    const id = getActiveThemeId();
    return state.themes.find((th) => th.id === id) || state.themes[0] || null;
  }

  function getPresetsArray() {
    const list = getSetting(['userPresets', 'customPresets', 'presets'], []);
    return Array.isArray(list) ? list : [];
  }

  function createSvg(viewBox, width, height, children) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    for (const def of children) {
      const el = document.createElementNS(ns, def.tag);
      for (const [k, v] of Object.entries(def.attrs || {})) {
        el.setAttribute(k, String(v));
      }
      svg.appendChild(el);
    }
    return svg;
  }

  function getVizSvg(modeId) {
    switch (modeId) {
      case 'off':
        return createSvg('0 0 36 24', 34, 22, [
          { tag: 'circle', attrs: { cx: 18, cy: 12, r: 7.5, stroke: 'currentColor', 'stroke-width': 1.5, opacity: 0.45 } },
          { tag: 'line', attrs: { x1: 12.5, y1: 17.5, x2: 23.5, y2: 6.5, stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round' } }
        ]);
      case 'ring-bars':
        return createSvg('0 0 36 24', 34, 22, [
          { tag: 'line', attrs: { x1: 6, y1: 17, x2: 6, y2: 11, stroke: 'currentColor', 'stroke-width': 2.3, 'stroke-linecap': 'round' } },
          { tag: 'line', attrs: { x1: 12, y1: 18, x2: 12, y2: 6, stroke: 'currentColor', 'stroke-width': 2.3, 'stroke-linecap': 'round' } },
          { tag: 'line', attrs: { x1: 18, y1: 18, x2: 18, y2: 3.5, stroke: 'currentColor', 'stroke-width': 2.3, 'stroke-linecap': 'round' } },
          { tag: 'line', attrs: { x1: 24, y1: 18, x2: 24, y2: 8, stroke: 'currentColor', 'stroke-width': 2.3, 'stroke-linecap': 'round' } },
          { tag: 'line', attrs: { x1: 30, y1: 17, x2: 30, y2: 12, stroke: 'currentColor', 'stroke-width': 2.3, 'stroke-linecap': 'round' } }
        ]);
      case 'waveform':
        return createSvg('0 0 36 24', 34, 22, [
          { tag: 'path', attrs: { d: 'M3 12c3.5 0 4.5-6.5 7.5-6.5s4 13 7.5 13 4-11 7.5-11 4 5.5 7.5 5.5', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } }
        ]);
      case 'pulse-halo':
        return createSvg('0 0 36 24', 34, 22, [
          { tag: 'circle', attrs: { cx: 18, cy: 12, r: 9.5, stroke: 'currentColor', 'stroke-width': 1.2, opacity: 0.3 } },
          { tag: 'circle', attrs: { cx: 18, cy: 12, r: 6.4, stroke: 'currentColor', 'stroke-width': 1.5, opacity: 0.65 } },
          { tag: 'circle', attrs: { cx: 18, cy: 12, r: 3, fill: 'currentColor' } }
        ]);
      case 'radial-dots':
        return createSvg('0 0 36 24', 34, 22, [
          { tag: 'circle', attrs: { cx: 18, cy: 3.8, r: 1.55, fill: 'currentColor' } },
          { tag: 'circle', attrs: { cx: 24.4, cy: 6.4, r: 1.55, fill: 'currentColor', opacity: 0.85 } },
          { tag: 'circle', attrs: { cx: 26.8, cy: 12, r: 1.55, fill: 'currentColor', opacity: 0.7 } },
          { tag: 'circle', attrs: { cx: 24.4, cy: 17.6, r: 1.55, fill: 'currentColor', opacity: 0.9 } },
          { tag: 'circle', attrs: { cx: 18, cy: 20.2, r: 1.55, fill: 'currentColor' } },
          { tag: 'circle', attrs: { cx: 11.6, cy: 17.6, r: 1.55, fill: 'currentColor', opacity: 0.72 } },
          { tag: 'circle', attrs: { cx: 9.2, cy: 12, r: 1.55, fill: 'currentColor', opacity: 0.92 } },
          { tag: 'circle', attrs: { cx: 11.6, cy: 6.4, r: 1.55, fill: 'currentColor', opacity: 0.65 } }
        ]);
      case 'vu-arc':
        return createSvg('0 0 36 24', 34, 22, [
          { tag: 'path', attrs: { d: 'M7 18a11.5 11.5 0 0 1 22 0', stroke: 'currentColor', 'stroke-width': 1.7, opacity: 0.3, 'stroke-linecap': 'round' } },
          { tag: 'path', attrs: { d: 'M7 18a11.5 11.5 0 0 1 16.2-10.4', stroke: 'currentColor', 'stroke-width': 2.3, 'stroke-linecap': 'round' } },
          { tag: 'line', attrs: { x1: 18, y1: 18, x2: 23.5, y2: 10.5, stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round' } },
          { tag: 'circle', attrs: { cx: 18, cy: 18, r: 1.9, fill: 'currentColor' } }
        ]);
      default:
        return createSvg('0 0 36 24', 34, 22, [
          { tag: 'circle', attrs: { cx: 18, cy: 12, r: 7, stroke: 'currentColor', 'stroke-width': 1.8 } }
        ]);
    }
  }

  /* ---------------- Dynamic Studio Accent Theme ---------------- */
  function syncStudioAccent(accentHex, secondaryHex) {
    const activeTheme = getActiveThemeObj();
    const palette = extractPreviewPalette(activeTheme);
    const accent = normalizeHex(accentHex || getSetting(['customAccent'], palette.accent), palette.accent);
    const secondary = normalizeHex(secondaryHex || getSetting(['customSecondary'], palette.secondary), palette.secondary);

    const aRgb = hexToRgb(accent);
    const sRgb = hexToRgb(secondary);
    const root = document.documentElement.style;
    root.setProperty('--accent', accent);
    root.setProperty('--accent-rgb', aRgb.str);
    root.setProperty('--accent-2', secondary);
    root.setProperty('--accent-2-rgb', sRgb.str);

    // Keep primary CTA legible even for very dark accent picks
    const useDarkInk = isLightColor(accent) || isLightColor(secondary);
    const primaryButtons = [els.btnSavePreset, els.btnImportThemeCode, els.btnFooterDone];
    for (const btn of primaryButtons) {
      if (btn) btn.style.color = useDarkInk ? '#0b0714' : '#ffffff';
    }

    if (els.swatchAccent) els.swatchAccent.style.background = accent;
    if (els.swatchSecondary) els.swatchSecondary.style.background = secondary;
    if (els.hexAccent) els.hexAccent.textContent = accent.toUpperCase();
    if (els.hexSecondary) els.hexSecondary.textContent = secondary.toUpperCase();
    if (els.inputAccent && !state.draggingKeys.has('accent')) els.inputAccent.value = accent;
    if (els.inputSecondary && !state.draggingKeys.has('secondary')) els.inputSecondary.value = secondary;

    updateQuickSwatchActive(accent, secondary);
  }

  /* ---------------- Status & Live Pulse ---------------- */
  function flashLiveDot() {
    if (!els.headerLiveBadge) return;
    els.headerLiveBadge.classList.add('flashing');
    clearTimeout(state.flashTimer);
    state.flashTimer = setTimeout(() => {
      els.headerLiveBadge.classList.remove('flashing');
    }, 240);
  }

  function showStatus(text, isAccent = true, durationMs = 1700) {
    if (!els.statusPill || !els.statusText) return;
    els.statusText.textContent = text;
    els.statusPill.classList.toggle('accent', Boolean(isAccent));
    clearTimeout(state.statusTimer);
    if (durationMs > 0) {
      state.statusTimer = setTimeout(() => {
        els.statusText.textContent = t('statusLive', 'Prévia ao vivo ativa');
        els.statusPill.classList.remove('accent');
      }, durationMs);
    }
  }

  /* ---------------- IPC Helpers (Preview vs Persist) ---------------- */
  function sendPreview(partial) {
    state.settings = { ...state.settings, ...partial };
    state.pendingPreviewPatch = { ...(state.pendingPreviewPatch || {}), ...partial };
    flashLiveDot();
    showStatus(t('statusPreviewing', 'Prévia ao vivo...'), true, 900);

    if (state.rafPreviewId !== null) return;
    state.rafPreviewId = requestAnimationFrame(() => {
      const patch = state.pendingPreviewPatch;
      state.pendingPreviewPatch = null;
      state.rafPreviewId = null;
      if (patch && api && typeof api.previewSettings === 'function') {
        try {
          Promise.resolve(api.previewSettings(patch)).catch(() => {});
        } catch {}
      }
    });
  }

  async function sendUpdate(partial, statusKey = 'statusSaved') {
    if (state.rafPreviewId !== null) {
      cancelAnimationFrame(state.rafPreviewId);
      state.rafPreviewId = null;
      state.pendingPreviewPatch = null;
    }

    state.settings = { ...state.settings, ...partial };
    flashLiveDot();

    if (api && typeof api.updateSettings === 'function') {
      try {
        const res = await api.updateSettings(partial);
        if (res && typeof res === 'object') {
          state.settings = { ...state.settings, ...res };
        }
      } catch {}
    }

    showStatus(t(statusKey), true, 1600);
    syncSnapshotCard();
  }

  /* ---------------- Range Slider Fill Helper ---------------- */
  function updateRangeFill(inputEl) {
    if (!inputEl) return;
    const min = parseFloat(inputEl.min) || 0;
    const max = parseFloat(inputEl.max) || 100;
    const val = parseFloat(inputEl.value);
    const pct = max > min ? Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100)) : 0;
    inputEl.style.setProperty('--fill-pct', `${pct.toFixed(2)}%`);
  }

  function setSliderValueSafely(inputEl, rawValue) {
    if (!inputEl) return;
    const num = Number(rawValue);
    if (!Number.isFinite(num)) return;
    const min = parseFloat(inputEl.min);
    const max = parseFloat(inputEl.max);
    if (num < min) inputEl.min = String(num);
    if (num > max) inputEl.max = String(num);
    inputEl.value = String(num);
    updateRangeFill(inputEl);
  }

  /* ---------------- Localization Application ---------------- */
  function applyTranslations() {
    const lang = state.translations?._lang;
    if (typeof lang === 'string' && lang) {
      document.documentElement.lang = lang;
    }

    if (els.brandTitle) els.brandTitle.textContent = t('brandTitle', 'Studio');
    if (els.brandSub) els.brandSub.textContent = t('brandSub', 'Personalizar');
    if (els.headerLiveBadge) els.headerLiveBadge.title = t('statusLive');
    if (els.btnMinimize) {
      els.btnMinimize.setAttribute('aria-label', t('minimize'));
      els.btnMinimize.title = t('minimize');
    }
    if (els.btnClose) {
      els.btnClose.setAttribute('aria-label', t('close'));
      els.btnClose.title = t('close');
    }
    if (els.presetNameInput) {
      els.presetNameInput.placeholder = t('presetPlaceholder');
    }
    if (els.themeCodeInput) {
      const placeholder = t('studioThemeCodePlaceholder');
      els.themeCodeInput.placeholder = placeholder;
      els.themeCodeInput.setAttribute('aria-label', placeholder);
    }
    if (els.btnCopyThemeCode && !els.btnCopyThemeCode.classList.contains('is-copied')) {
      els.btnCopyThemeCode.setAttribute('aria-label', t('studioThemeCodeCopyBtn'));
    }
    if (els.btnImportThemeCode) {
      els.btnImportThemeCode.setAttribute('aria-label', t('studioThemeCodeImportBtn'));
    }

    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      if (key) node.textContent = t(key);
    });

    if (els.statusPill && !els.statusPill.classList.contains('accent')) {
      els.statusText.textContent = t('statusLive');
    }

    renderThemes();
    renderVisualPickers();
    renderVisualizerModes();
    renderPresets();
    syncSliderReadouts();
    syncSnapshotCard();
  }

  /* ---------------- Tab Switching ---------------- */
  function setActiveTab(tabName) {
    const idx = els.tabBtns.findIndex((b) => b.dataset.tab === tabName);
    if (idx === -1) return;
    state.activeTab = tabName;

    els.tabBtns.forEach((btn, i) => {
      const active = i === idx;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    els.tabPanels.forEach((panel) => {
      const active = panel.dataset.panel === tabName;
      panel.classList.toggle('active', active);
      panel.hidden = !active;
    });

    if (els.tabIndicator) {
      els.tabIndicator.style.transform = `translateX(calc(${idx} * (100% + 2px)))`;
    }

    if (els.studioBody) {
      els.studioBody.scrollTop = 0;
    }
  }

  /* ---------------- Render: Themes Tab ---------------- */
  function renderThemes() {
    if (!els.themesContainer) return;
    const container = els.themesContainer;
    container.textContent = '';

    const activeId = getActiveThemeId();
    const groups = new Map();

    for (const theme of state.themes) {
      const gKey = normalizeGroupKey(theme.group);
      if (!groups.has(gKey)) groups.set(gKey, []);
      groups.get(gKey).push(theme);
    }

    const sortedKeys = Array.from(groups.keys()).sort((a, b) => {
      return getGroupDisplayInfo(a).order - getGroupDisplayInfo(b).order;
    });

    for (const gKey of sortedKeys) {
      const list = groups.get(gKey);
      const info = getGroupDisplayInfo(gKey);

      const section = document.createElement('div');
      section.className = 'theme-group-section';

      const header = document.createElement('div');
      header.className = 'section-header';

      if (info.hero) {
        const titleWrap = document.createElement('div');
        titleWrap.className = 'section-title-hero';
        const titleSpan = document.createElement('span');
        titleSpan.textContent = info.label;
        const badge = document.createElement('span');
        badge.className = 'hero-badge';
        badge.textContent = t('heroEdition', 'Vice Edition');
        titleWrap.appendChild(titleSpan);
        titleWrap.appendChild(badge);
        header.appendChild(titleWrap);
      } else {
        const title = document.createElement('h2');
        title.className = 'section-title';
        title.textContent = info.label;
        header.appendChild(title);
      }

      const grid = document.createElement('div');
      grid.className = 'theme-grid';

      for (const theme of list) {
        const palette = extractPreviewPalette(theme);
        const aRgb = hexToRgb(palette.accent);
        const sRgb = hexToRgb(palette.secondary);
        const isActive = theme.id === activeId;

        const card = document.createElement('button');
        card.type = 'button';
        card.className = `theme-card ${info.hero ? 'theme-card-hero' : 'theme-card-compact'}${isActive ? ' active' : ''}`;
        card.dataset.themeId = theme.id;
        card.setAttribute('aria-pressed', isActive ? 'true' : 'false');

        card.style.setProperty('--t-accent', palette.accent);
        card.style.setProperty('--t-accent-2', palette.secondary);
        card.style.setProperty('--t-glow', `rgba(${aRgb.str}, 0.34)`);
        card.style.setProperty('--t-shadow', `rgba(${aRgb.str}, 0.3)`);
        card.style.setProperty('--t-label', palette.secondary);
        card.style.setProperty(
          '--t-disc',
          `conic-gradient(from 35deg, ${palette.accent}, ${palette.base} 28%, ${palette.secondary} 52%, ${palette.base} 78%, ${palette.accent})`
        );
        card.style.setProperty(
          '--card-bg',
          `linear-gradient(150deg, rgba(${aRgb.str}, 0.14) 0%, rgba(${sRgb.str}, 0.06) 45%, rgba(16, 12, 26, 0.72) 100%)`
        );

        const disc = document.createElement('span');
        disc.className = 'theme-disc';
        disc.setAttribute('aria-hidden', 'true');

        const check = document.createElement('span');
        check.className = 'theme-check';
        check.appendChild(createSvg('0 0 14 14', 11, 11, [
          { tag: 'path', attrs: { d: 'M3 7.3L5.7 10L11 4.2', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } }
        ]));

        const meta = document.createElement('div');
        meta.className = 'theme-meta';

        const name = document.createElement('span');
        name.className = 'theme-name';
        name.textContent = theme.name || humanizeId(theme.id);
        meta.appendChild(name);

        const bar = document.createElement('div');
        bar.className = 'theme-swatches-bar';
        for (const color of palette.list.slice(0, 3)) {
          const dot = document.createElement('span');
          dot.className = 'theme-swatch-dot';
          dot.style.background = color;
          bar.appendChild(dot);
        }
        meta.appendChild(bar);

        if (info.hero) {
          const top = document.createElement('div');
          top.className = 'theme-card-top';
          top.appendChild(disc);
          top.appendChild(check);
          card.appendChild(top);
          card.appendChild(meta);
        } else {
          card.appendChild(disc);
          card.appendChild(meta);
          card.appendChild(check);
        }

        card.addEventListener('click', () => handleApplyTheme(theme.id));
        grid.appendChild(card);
      }

      section.appendChild(header);
      section.appendChild(grid);
      container.appendChild(section);
    }
  }

  async function handleApplyTheme(themeId) {
    const theme = state.themes.find((th) => th.id === themeId);
    const themeKey = resolveKey(['themeId', 'theme', 'activeTheme'], 'themeId');
    state.settings[themeKey] = themeId;

    if (theme && theme.defaults) {
      state.settings = { ...state.settings, ...theme.defaults };
    }

    flashLiveDot();
    syncAllControlsFromSettings();

    if (api && typeof api.applyTheme === 'function') {
      try {
        const res = await api.applyTheme(themeId);
        if (res && typeof res === 'object') {
          state.settings = { ...state.settings, ...res };
        }
      } catch {}
    } else if (api && typeof api.updateSettings === 'function') {
      try {
        await api.updateSettings({ [themeKey]: themeId, ...(theme?.defaults || {}) });
      } catch {}
    }

    syncAllControlsFromSettings();
    showStatus(`${t('statusThemeApplied')}${theme ? ` · ${theme.name}` : ''}`, true, 1800);
  }

  /* ---------------- Render: Quick Swatches ---------------- */
  function renderQuickSwatches() {
    if (!els.quickSwatches) return;
    els.quickSwatches.textContent = '';

    for (const [accent, secondary] of QUICK_PALETTES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-swatch-btn';
      btn.dataset.accent = accent;
      btn.dataset.secondary = secondary;
      btn.title = `${accent.toUpperCase()} / ${secondary.toUpperCase()}`;
      btn.setAttribute('aria-label', `Paleta ${accent} e ${secondary}`);
      btn.style.background = `linear-gradient(135deg, ${accent} 0%, ${secondary} 100%)`;

      btn.addEventListener('click', () => {
        syncStudioAccent(accent, secondary);
        void sendUpdate({ customAccent: accent, customSecondary: secondary });
      });

      els.quickSwatches.appendChild(btn);
    }
  }

  function updateQuickSwatchActive(accent, secondary) {
    if (!els.quickSwatches) return;
    const aNorm = normalizeHex(accent, '');
    const sNorm = normalizeHex(secondary, '');
    els.quickSwatches.querySelectorAll('.quick-swatch-btn').forEach((btn) => {
      const match = btn.dataset.accent === aNorm && btn.dataset.secondary === sNorm;
      btn.classList.toggle('active', match);
    });
  }

  /* ---------------- Render: Visual Pickers ---------------- */
  function renderArtModeCards() {
    if (!els.artModeGrid) return;
    els.artModeGrid.textContent = '';

    const list = normalizeEnumList(state.enums.artMode, FALLBACK_ENUMS.artMode);
    const current = getSetting(['artMode'], 'picture');

    for (const item of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `art-card${item.id === current ? ' active' : ''}`;
      btn.dataset.value = item.id;
      btn.setAttribute('aria-pressed', item.id === current ? 'true' : 'false');

      const preview = document.createElement('span');
      const modeClass = ['picture', 'blend', 'classic'].includes(item.id) ? item.id : 'picture';
      preview.className = `art-preview art-preview-${modeClass}`;
      preview.setAttribute('aria-hidden', 'true');

      const label = document.createElement('span');
      const labelKey = item.id === 'picture' ? 'artPicture' : item.id === 'blend' ? 'artBlend' : item.id === 'classic' ? 'artClassic' : null;
      label.textContent = labelKey ? t(labelKey, item.label) : item.label;

      btn.appendChild(preview);
      btn.appendChild(label);

      btn.addEventListener('click', () => {
        els.artModeGrid.querySelectorAll('.art-card').forEach((el) => {
          const active = el.dataset.value === item.id;
          el.classList.toggle('active', active);
          el.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        void sendUpdate({ artMode: item.id });
      });

      els.artModeGrid.appendChild(btn);
    }
  }

  function renderChipGrid(container, settingKey, rawList, fallbackList, options = {}) {
    if (!container) return;
    container.textContent = '';

    const list = normalizeEnumList(rawList, fallbackList);
    const current = getSetting([settingKey], list[0]?.id || '');

    for (const item of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip-btn${options.pill ? ' chip-pill' : ''}${item.id === current ? ' active' : ''}`;
      btn.dataset.value = item.id;
      btn.title = item.label;
      btn.setAttribute('aria-pressed', item.id === current ? 'true' : 'false');

      if (options.swatchMap) {
        const dot = document.createElement('span');
        dot.className = 'chip-dot';
        const swatchBg = options.swatchMap[item.id.toLowerCase()] || 'linear-gradient(135deg, var(--accent), var(--accent-2))';
        dot.style.background = swatchBg;
        dot.setAttribute('aria-hidden', 'true');
        btn.appendChild(dot);
      }

      const label = document.createElement('span');
      label.className = 'chip-label';
      label.textContent = item.label;
      btn.appendChild(label);

      btn.addEventListener('click', () => {
        container.querySelectorAll('.chip-btn').forEach((el) => {
          const active = el.dataset.value === item.id;
          el.classList.toggle('active', active);
          el.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        void sendUpdate({ [settingKey]: item.id });
      });

      container.appendChild(btn);
    }
  }

  function renderVisualPickers() {
    renderArtModeCards();
    renderChipGrid(els.vinylMaterialGrid, 'vinylMaterial', state.enums.vinylMaterial, FALLBACK_ENUMS.vinylMaterial, {
      swatchMap: MATERIAL_SWATCHES
    });
    renderChipGrid(els.tonearmFinishGrid, 'tonearmFinish', state.enums.tonearmFinish, FALLBACK_ENUMS.tonearmFinish, {
      swatchMap: TONEARM_SWATCHES
    });
    renderChipGrid(els.spindleStyleGrid, 'spindleStyle', state.enums.spindleStyle, FALLBACK_ENUMS.spindleStyle, {
      pill: true
    });
    renderChipGrid(els.badgeStyleGrid, 'badgeStyle', state.enums.badgeStyle, FALLBACK_ENUMS.badgeStyle, {
      pill: true
    });
  }

  /* ---------------- Render: Visualizer Mode Cards ---------------- */
  function renderVisualizerModes() {
    if (!els.visualizerModeGrid) return;
    els.visualizerModeGrid.textContent = '';

    const list = normalizeEnumList(state.enums.visualizerMode, FALLBACK_ENUMS.visualizerMode);
    const current = getSetting(['visualizerMode'], 'ring-bars');
    const vizLabelMap = {
      'off': 'vizOff',
      'ring-bars': 'vizRingBars',
      'waveform': 'vizWaveform',
      'pulse-halo': 'vizPulseHalo',
      'radial-dots': 'vizRadialDots',
      'vu-arc': 'vizVuArc'
    };

    for (const item of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `viz-card${item.id === current ? ' active' : ''}`;
      btn.dataset.value = item.id;
      btn.setAttribute('aria-pressed', item.id === current ? 'true' : 'false');

      btn.appendChild(getVizSvg(item.id));

      const label = document.createElement('span');
      const key = vizLabelMap[item.id];
      label.textContent = key ? t(key, item.label) : item.label;
      btn.appendChild(label);

      btn.addEventListener('click', () => {
        els.visualizerModeGrid.querySelectorAll('.viz-card').forEach((el) => {
          const active = el.dataset.value === item.id;
          el.classList.toggle('active', active);
          el.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        void sendUpdate({ visualizerMode: item.id });
      });

      els.visualizerModeGrid.appendChild(btn);
    }
  }

  /* ---------------- Render: Presets Tab ---------------- */
  function syncSnapshotCard() {
    const activeId = getActiveThemeId();
    const activeTheme = state.themes.find((th) => th.id === activeId) || null;
    const themeName = activeTheme ? activeTheme.name : humanizeId(activeId);
    if (els.activeThemePill) els.activeThemePill.textContent = themeName;
    if (els.snapshotTheme) els.snapshotTheme.textContent = themeName;

    const material = humanizeId(getSetting(['vinylMaterial'], 'classic-black'));
    const viz = humanizeId(getSetting(['visualizerMode'], 'ring-bars'));
    if (els.snapshotDetail) els.snapshotDetail.textContent = `${material} · ${viz}`;
  }

  function renderPresets() {
    if (!els.presetsList) return;
    els.presetsList.textContent = '';

    const presets = getPresetsArray();
    if (els.presetsCount) els.presetsCount.textContent = String(presets.length);

    if (presets.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'presets-empty';
      empty.appendChild(createSvg('0 0 36 36', 32, 32, [
        { tag: 'circle', attrs: { cx: 18, cy: 18, r: 14, stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-dasharray': '4 3' } },
        { tag: 'circle', attrs: { cx: 18, cy: 18, r: 5.5, stroke: 'currentColor', 'stroke-width': 1.5 } },
        { tag: 'circle', attrs: { cx: 18, cy: 18, r: 1.5, fill: 'currentColor' } }
      ]));

      const title = document.createElement('span');
      title.className = 'presets-empty-title';
      title.textContent = t('emptyPresetsTitle');
      const desc = document.createElement('span');
      desc.className = 'presets-empty-desc';
      desc.textContent = t('emptyPresetsDesc');

      empty.appendChild(title);
      empty.appendChild(desc);
      els.presetsList.appendChild(empty);
      return;
    }

    for (const preset of presets) {
      if (!preset || typeof preset !== 'object') continue;
      const itemSettings = (preset.config && typeof preset.config === 'object')
        ? preset.config
        : (preset.settings && typeof preset.settings === 'object' ? preset.settings : preset);
      const pAccent = normalizeHex(
        itemSettings.customAccent || preset.customAccent || itemSettings.accent || getSetting(['customAccent'], '#ea027b'),
        '#ea027b'
      );
      const pSecondary = normalizeHex(
        itemSettings.customSecondary || preset.customSecondary || itemSettings.secondary || getSetting(['customSecondary'], '#50b9de'),
        '#50b9de'
      );

      const row = document.createElement('div');
      row.className = 'preset-item';

      const left = document.createElement('div');
      left.className = 'preset-item-left';

      const disc = document.createElement('span');
      disc.className = 'preset-item-disc';
      disc.style.background = `conic-gradient(from 40deg, ${pAccent}, #161124 30%, ${pSecondary}, #161124 78%, ${pAccent})`;
      disc.setAttribute('aria-hidden', 'true');

      const meta = document.createElement('div');
      meta.className = 'preset-item-meta';

      const name = document.createElement('span');
      name.className = 'preset-item-name';
      name.textContent = preset.name || 'Preset';

      const subParts = [];
      const pThemeId = itemSettings.themeId || itemSettings.theme || preset.themeId;
      if (pThemeId) {
        const foundTheme = state.themes.find((th) => th.id === pThemeId);
        subParts.push(foundTheme ? foundTheme.name : humanizeId(pThemeId));
      }
      if (itemSettings.vinylMaterial) subParts.push(humanizeId(itemSettings.vinylMaterial));
      const sub = document.createElement('span');
      sub.className = 'preset-item-sub';
      sub.textContent = subParts.join(' · ') || 'Custom';

      meta.appendChild(name);
      meta.appendChild(sub);
      left.appendChild(disc);
      left.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'preset-item-actions';

      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'btn-apply-preset';
      applyBtn.textContent = t('applyBtn', 'Aplicar');
      applyBtn.addEventListener('click', () => handleApplyPreset(preset));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-delete-preset';
      delBtn.setAttribute('aria-label', `${t('deleteAria')} ${preset.name || ''}`);
      delBtn.title = t('deleteAria');
      delBtn.appendChild(createSvg('0 0 16 16', 13, 13, [
        { tag: 'path', attrs: { d: 'M3 4.5h10M6 4.5V3.2h4v1.3M5 4.5l.6 8.3h4.8l.6-8.3', stroke: 'currentColor', 'stroke-width': 1.45, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } }
      ]));
      delBtn.addEventListener('click', () => handleDeletePreset(preset.id));

      actions.appendChild(applyBtn);
      actions.appendChild(delBtn);

      row.appendChild(left);
      row.appendChild(actions);
      els.presetsList.appendChild(row);
    }
  }

  async function handleSavePreset() {
    const rawName = (els.presetNameInput?.value || '').trim();
    if (!rawName) {
      if (els.presetNameInput) {
        els.presetNameInput.classList.remove('shake');
        void els.presetNameInput.offsetWidth;
        els.presetNameInput.classList.add('shake');
        els.presetNameInput.focus();
      }
      showStatus(t('statusNameRequired'), true, 1800);
      return;
    }

    if (api && typeof api.savePreset === 'function') {
      try {
        const res = await api.savePreset(rawName);
        if (Array.isArray(res)) {
          state.settings.userPresets = res;
        } else if (res && typeof res === 'object') {
          if (res.error) {
            showStatus(t('statusNameRequired'), true, 1800);
            return;
          }
          if (res.settings && typeof res.settings === 'object') {
            state.settings = { ...state.settings, ...res.settings };
            if (Array.isArray(res.settings.userPresets)) {
              state.settings.userPresets = res.settings.userPresets;
            }
          } else if (Array.isArray(res.userPresets) || Array.isArray(res.customPresets) || Array.isArray(res.presets)) {
            state.settings = { ...state.settings, ...res };
          } else if (res.preset && res.preset.id) {
            const cur = getPresetsArray().filter((p) => p.id !== res.preset.id);
            state.settings.userPresets = [res.preset, ...cur];
          } else if (res.id) {
            const cur = getPresetsArray().filter((p) => p.id !== res.id);
            state.settings.userPresets = [res, ...cur];
          }
        }
      } catch {}
    } else {
      const snapshot = { ...state.settings };
      delete snapshot.customPresets;
      delete snapshot.presets;
      delete snapshot.userPresets;
      state.settings.userPresets = [
        {
          id: `local-${Date.now()}`,
          name: rawName,
          updatedAt: Date.now(),
          config: {
            ...snapshot,
            customAccent: getSetting(['customAccent'], '#ea027b'),
            customSecondary: getSetting(['customSecondary'], '#50b9de')
          }
        },
        ...getPresetsArray()
      ];
    }

    if (els.presetNameInput) els.presetNameInput.value = '';
    flashLiveDot();
    renderPresets();
    showStatus(`${t('statusPresetSaved')} · ${rawName}`, true, 1900);
  }

  async function handleApplyPreset(preset) {
    if (!preset || typeof preset !== 'object') return;
    const source = (preset.config && typeof preset.config === 'object')
      ? preset.config
      : (preset.settings && typeof preset.settings === 'object' ? preset.settings : preset);
    const raw = { ...source };
    delete raw.id;
    delete raw.name;
    delete raw.createdAt;
    delete raw.updatedAt;
    delete raw.customPresets;
    delete raw.presets;
    delete raw.userPresets;

    await sendUpdate(raw, 'statusPresetApplied');
    syncAllControlsFromSettings();
    showStatus(`${t('statusPresetApplied')} · ${preset.name || 'Preset'}`, true, 1800);
  }

  async function handleDeletePreset(presetId) {
    if (!presetId) return;

    if (api && typeof api.deletePreset === 'function') {
      try {
        const res = await api.deletePreset(presetId);
        if (Array.isArray(res)) {
          state.settings.userPresets = res;
        } else if (res && typeof res === 'object') {
          const nextSettings = res.settings && typeof res.settings === 'object' ? res.settings : res;
          state.settings = { ...state.settings, ...nextSettings };
          if (Array.isArray(nextSettings.userPresets)) {
            state.settings.userPresets = nextSettings.userPresets;
          }
        } else {
          state.settings.userPresets = getPresetsArray().filter((p) => p.id !== presetId);
        }
      } catch {}
    } else {
      state.settings.userPresets = getPresetsArray().filter((p) => p.id !== presetId);
    }

    renderPresets();
    showStatus(t('statusPresetDeleted'), true, 1600);
  }

  /* ---------------- Shareable Theme Code (VINYL1:...) ---------------- */
  const THEME_CODE_ERROR_I18N = {
    empty: 'studioThemeCodeErrEmpty',
    invalid_prefix: 'studioThemeCodeErrPrefix',
    too_long: 'studioThemeCodeErrLength',
    invalid_base64: 'studioThemeCodeErrFormat',
    invalid_json: 'studioThemeCodeErrFormat',
    invalid_payload: 'studioThemeCodeErrFormat',
    invalid_version: 'studioThemeCodeErrVersion',
    no_valid_keys: 'studioThemeCodeErrNoKeys',
    sanitizer_unavailable: 'studioThemeCodeUnavailable',
    codec_unavailable: 'studioThemeCodeUnavailable'
  };

  function getThemeCodeErrorMessage(rawError) {
    const code = typeof rawError === 'string' ? rawError.trim() : '';
    const mappedKey = code && Object.prototype.hasOwnProperty.call(THEME_CODE_ERROR_I18N, code)
      ? THEME_CODE_ERROR_I18N[code]
      : null;
    if (mappedKey) return t(mappedKey);
    return t('studioThemeCodeInvalid');
  }

  function clearThemeCodeFeedback() {
    clearTimeout(state.themeCodeFeedbackTimer);
    state.themeCodeFeedbackTimer = null;
    if (!els.themeCodeFeedback) return;
    els.themeCodeFeedback.hidden = true;
    els.themeCodeFeedback.classList.remove('is-success', 'is-error', 'is-info');
  }

  function showThemeCodeFeedback(message, variant = 'info', durationMs = 3600) {
    if (!els.themeCodeFeedback) return;
    els.themeCodeFeedback.textContent = message;
    els.themeCodeFeedback.classList.remove('is-success', 'is-error', 'is-info');
    if (variant === 'success' || variant === 'error' || variant === 'info') {
      els.themeCodeFeedback.classList.add(`is-${variant}`);
    }
    els.themeCodeFeedback.hidden = false;
    clearTimeout(state.themeCodeFeedbackTimer);
    state.themeCodeFeedbackTimer = null;
    // Keep error feedback sticky until the user edits the input or retries.
    if (variant !== 'error' && durationMs > 0) {
      state.themeCodeFeedbackTimer = setTimeout(() => {
        if (els.themeCodeFeedback) els.themeCodeFeedback.hidden = true;
        state.themeCodeFeedbackTimer = null;
      }, durationMs);
    }
  }

  function flashCopyButtonCheck() {
    if (!els.btnCopyThemeCode) return;
    clearTimeout(state.copyCheckTimer);
    els.btnCopyThemeCode.classList.add('is-copied');
    els.btnCopyThemeCode.setAttribute('aria-label', t('studioThemeCodeCopied'));
    state.copyCheckTimer = setTimeout(() => {
      if (els.btnCopyThemeCode) {
        els.btnCopyThemeCode.classList.remove('is-copied');
        els.btnCopyThemeCode.setAttribute('aria-label', t('studioThemeCodeCopyBtn'));
      }
      state.copyCheckTimer = null;
    }, 1800);
  }

  function shakeThemeCodeInput() {
    if (!els.themeCodeInput) return;
    els.themeCodeInput.classList.remove('shake');
    void els.themeCodeInput.offsetWidth;
    els.themeCodeInput.classList.add('shake');
    els.themeCodeInput.focus();
  }

  async function writeTextWithFallback(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return 'clipboard';
      } catch {}
    }

    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) return 'execCommand';
    } catch {}

    if (els.themeCodeInput) {
      els.themeCodeInput.value = text;
      els.themeCodeInput.focus();
      els.themeCodeInput.select();
      return 'selected';
    }

    return 'failed';
  }

  async function handleExportThemeCode() {
    clearThemeCodeFeedback();
    if (!api || typeof api.exportThemeCode !== 'function') {
      showThemeCodeFeedback(getThemeCodeErrorMessage('codec_unavailable'), 'error');
      return;
    }

    const activeId = getActiveThemeId();
    const activeTheme = state.themes.find((th) => th.id === activeId) || null;
    const activeName = activeTheme && activeTheme.name ? activeTheme.name : humanizeId(activeId);

    if (els.btnCopyThemeCode) els.btnCopyThemeCode.disabled = true;
    try {
      const res = await api.exportThemeCode(activeName);
      if (res && res.ok === false) {
        const reason = res.error || res.reason || '';
        showThemeCodeFeedback(getThemeCodeErrorMessage(reason), 'error');
        return;
      }

      const code = typeof res === 'string' ? res.trim() : String(res?.code || '').trim();
      if (!code) {
        showThemeCodeFeedback(getThemeCodeErrorMessage('invalid_payload'), 'error');
        return;
      }

      const copyResult = await writeTextWithFallback(code);
      if (copyResult === 'clipboard' || copyResult === 'execCommand') {
        flashLiveDot();
        flashCopyButtonCheck();
        showThemeCodeFeedback(t('studioThemeCodeCopied'), 'success', 3200);
        showStatus(t('studioThemeCodeCopied'), true, 2200);
      } else if (copyResult === 'selected') {
        showThemeCodeFeedback(t('studioThemeCodeCopyFallback'), 'info', 5000);
      } else {
        showThemeCodeFeedback(getThemeCodeErrorMessage('invalid_payload'), 'error');
      }
    } catch (err) {
      const reason = err && err.message ? String(err.message) : '';
      showThemeCodeFeedback(getThemeCodeErrorMessage(reason), 'error');
    } finally {
      if (els.btnCopyThemeCode) els.btnCopyThemeCode.disabled = false;
    }
  }

  async function handleImportThemeCode() {
    clearThemeCodeFeedback();
    if (!api || typeof api.importThemeCode !== 'function') {
      showThemeCodeFeedback(getThemeCodeErrorMessage('codec_unavailable'), 'error');
      return;
    }

    const rawCode = (els.themeCodeInput?.value || '').trim();
    if (!rawCode) {
      shakeThemeCodeInput();
      showThemeCodeFeedback(getThemeCodeErrorMessage('empty'), 'error');
      return;
    }

    if (els.btnImportThemeCode) els.btnImportThemeCode.disabled = true;
    try {
      const res = await api.importThemeCode(rawCode);
      if (!res || res.ok === false || (res.error && res.ok !== true)) {
        const reason = (res && (res.error || res.reason || res.message)) ? String(res.error || res.reason || res.message) : '';
        shakeThemeCodeInput();
        showThemeCodeFeedback(getThemeCodeErrorMessage(reason), 'error');
        return;
      }

      if (res.settings && typeof res.settings === 'object') {
        state.settings = { ...state.settings, ...res.settings, themeId: 'custom' };
      } else if (res.ok === undefined && typeof res === 'object') {
        state.settings = { ...state.settings, ...res, themeId: 'custom' };
      } else if (typeof api.getSettings === 'function') {
        const fresh = await api.getSettings().catch(() => null);
        if (fresh && typeof fresh === 'object') {
          state.settings = { ...state.settings, ...fresh };
        }
      }

      if (els.themeCodeInput) els.themeCodeInput.value = '';
      flashLiveDot();
      syncAllControlsFromSettings();

      const importedName = typeof res.name === 'string' && res.name.trim() ? res.name.trim() : '';
      const successMsg = importedName
        ? `${t('studioThemeCodeImported')} · ${importedName}`
        : t('studioThemeCodeImported');
      showThemeCodeFeedback(successMsg, 'success', 3400);
      showStatus(successMsg, true, 2200);
    } catch (err) {
      const reason = err && err.message ? String(err.message) : '';
      shakeThemeCodeInput();
      showThemeCodeFeedback(getThemeCodeErrorMessage(reason), 'error');
    } finally {
      if (els.btnImportThemeCode) els.btnImportThemeCode.disabled = false;
    }
  }

  async function handleResetVisuals() {
    flashLiveDot();
    if (api && typeof api.resetVisuals === 'function') {
      try {
        const res = await api.resetVisuals();
        if (res && typeof res === 'object') {
          state.settings = { ...state.settings, ...res };
        } else if (typeof api.getSettings === 'function') {
          const fresh = await api.getSettings();
          if (fresh && typeof fresh === 'object') state.settings = fresh;
        }
      } catch {}
    } else {
      const activeTheme = getActiveThemeObj();
      if (activeTheme && activeTheme.defaults) {
        state.settings = { ...state.settings, ...activeTheme.defaults };
      }
    }

    syncAllControlsFromSettings();
    showStatus(t('statusReset'), true, 1900);
  }

  /* ---------------- Slider Readouts & Sync ---------------- */
  function syncSliderReadouts() {
    if (els.sliderOpacity && els.valOpacity) {
      els.valOpacity.textContent = `${Math.round(parseFloat(els.sliderOpacity.value) * 100)}%`;
    }
    if (els.sliderPlatterScale && els.valPlatterScale) {
      els.valPlatterScale.textContent = `${Math.round(parseFloat(els.sliderPlatterScale.value) * 100)}%`;
    }
    if (els.sliderTrackTilt && els.valTrackTilt) {
      const deg = parseFloat(els.sliderTrackTilt.value);
      const formatted = Number.isInteger(deg) ? `${deg}°` : `${deg.toFixed(1)}°`;
      els.valTrackTilt.textContent = deg > 0 ? `+${formatted}` : formatted;
    }
    if (els.sliderSize && els.valSize) {
      els.valSize.textContent = `${Math.round(parseFloat(els.sliderSize.value))}px`;
    }
    if (els.sliderGlow && els.valGlow) {
      els.valGlow.textContent = `${Math.round(parseFloat(els.sliderGlow.value) * 100)}%`;
    }
    if (els.sliderCrackle && els.valCrackle) {
      const c = parseFloat(els.sliderCrackle.value);
      const pct = Math.round((c / 0.6) * 100);
      const tag = c <= 0.01 ? t('crackleOff') : c < 0.28 ? t('crackleSubtle') : t('crackleVintage');
      els.valCrackle.textContent = c <= 0.01 ? tag : `${tag} · ${pct}%`;
    }
    if (els.sliderScratch && els.valScratch) {
      const sec = parseFloat(els.sliderScratch.value);
      const fmt = Number.isInteger(sec) ? String(sec) : sec.toFixed(1);
      els.valScratch.textContent = `${fmt}s / ${t('perTurn', 'volta')}`;
    }
  }

  function syncAllControlsFromSettings() {
    syncStudioAccent();

    if (!state.draggingKeys.has('opacity')) {
      setSliderValueSafely(els.sliderOpacity, getSetting(['opacity', 'widgetOpacity', 'discOpacity'], 1));
    }
    if (!state.draggingKeys.has('platterScale')) {
      setSliderValueSafely(els.sliderPlatterScale, getSetting(['platterScale'], 1));
    }
    if (!state.draggingKeys.has('trackTilt')) {
      setSliderValueSafely(els.sliderTrackTilt, getSetting(['trackTilt'], 0));
    }
    if (!state.draggingKeys.has('size')) {
      setSliderValueSafely(els.sliderSize, getSetting(['size'], 340));
    }
    if (!state.draggingKeys.has('glowIntensity')) {
      const rawGlow = getSetting(['glowIntensity'], 0.65);
      // Support both 0..1 and 0..2 ranges cleanly
      if (Number(rawGlow) > 1 && els.sliderGlow) {
        els.sliderGlow.max = '2';
      }
      setSliderValueSafely(els.sliderGlow, rawGlow);
    }
    if (!state.draggingKeys.has('crackleLevel')) {
      setSliderValueSafely(els.sliderCrackle, getSetting(['crackleLevel'], 0.15));
    }
    if (!state.draggingKeys.has('scratchSensitivity')) {
      setSliderValueSafely(els.sliderScratch, getSetting(['scratchSensitivity'], 12));
    }

    if (els.toggleProgressRing) {
      els.toggleProgressRing.checked = Boolean(getSetting(['showProgressRing', 'progressRing'], true));
    }
    if (els.toggleHoverControls) {
      els.toggleHoverControls.checked = Boolean(getSetting(['showMiniControls'], false));
    }
    if (els.toggleParticles) {
      els.toggleParticles.checked = Boolean(getSetting(['showVinylParticles'], true));
    }
    if (els.toggleTonearm) {
      els.toggleTonearm.checked = Boolean(getSetting(['showTonearm'], true));
    }
    if (els.toggleTrackToast) {
      els.toggleTrackToast.checked = Boolean(getSetting(['showTrackToast'], true));
    }
    if (els.toggleObsCleanMode) {
      els.toggleObsCleanMode.checked = Boolean(getSetting(['obsCleanMode'], false));
    }

    syncSliderReadouts();
    renderThemes();
    renderVisualPickers();
    renderVisualizerModes();
    renderPresets();
    syncSnapshotCard();
  }

  /* ---------------- Wire Event Listeners ---------------- */
  function bindSlider(inputEl, dragKey, settingCandidates, defaultKey) {
    if (!inputEl) return;

    const markDragging = () => state.draggingKeys.add(dragKey);
    const clearDragging = () => state.draggingKeys.delete(dragKey);

    inputEl.addEventListener('pointerdown', markDragging);
    inputEl.addEventListener('pointerup', clearDragging);
    inputEl.addEventListener('pointercancel', clearDragging);
    inputEl.addEventListener('blur', clearDragging);

    inputEl.addEventListener('input', () => {
      markDragging();
      const val = parseFloat(inputEl.value);
      updateRangeFill(inputEl);
      syncSliderReadouts();
      const key = resolveKey(settingCandidates, defaultKey);
      sendPreview({ [key]: val });
    });

    inputEl.addEventListener('change', () => {
      clearDragging();
      const val = parseFloat(inputEl.value);
      updateRangeFill(inputEl);
      syncSliderReadouts();
      const key = resolveKey(settingCandidates, defaultKey);
      void sendUpdate({ [key]: val });
    });
  }

  function bindToggle(inputEl, settingCandidates, defaultKey) {
    if (!inputEl) return;
    inputEl.addEventListener('change', () => {
      const key = resolveKey(settingCandidates, defaultKey);
      void sendUpdate({ [key]: Boolean(inputEl.checked) });
    });
  }

  function bindColorPicker(inputEl, dragKey, settingCandidates, defaultKey, isAccent) {
    if (!inputEl) return;

    inputEl.addEventListener('input', () => {
      state.draggingKeys.add(dragKey);
      const hex = normalizeHex(inputEl.value, isAccent ? '#ea027b' : '#50b9de');
      const key = resolveKey(settingCandidates, defaultKey);
      if (isAccent) {
        syncStudioAccent(hex, getSetting(['customSecondary'], '#50b9de'));
      } else {
        syncStudioAccent(getSetting(['customAccent'], '#ea027b'), hex);
      }
      sendPreview({ [key]: hex });
    });

    inputEl.addEventListener('change', () => {
      state.draggingKeys.delete(dragKey);
      const hex = normalizeHex(inputEl.value, isAccent ? '#ea027b' : '#50b9de');
      const key = resolveKey(settingCandidates, defaultKey);
      if (isAccent) {
        syncStudioAccent(hex, getSetting(['customSecondary'], '#50b9de'));
      } else {
        syncStudioAccent(getSetting(['customAccent'], '#ea027b'), hex);
      }
      void sendUpdate({ [key]: hex });
    });
  }

  function wireEvents() {
    // Window controls
    if (els.btnMinimize) {
      els.btnMinimize.addEventListener('click', () => {
        if (api && typeof api.minimizeWindow === 'function') api.minimizeWindow();
      });
    }

    if (els.btnClose) {
      els.btnClose.addEventListener('click', () => {
        if (api && typeof api.closeWindow === 'function') api.closeWindow();
      });
    }

    // Tabs
    els.tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
    });

    // Color pickers
    bindColorPicker(els.inputAccent, 'accent', ['customAccent'], 'customAccent', true);
    bindColorPicker(els.inputSecondary, 'secondary', ['customSecondary'], 'customSecondary', false);

    // Sliders (live preview on input, persist on change/release)
    bindSlider(els.sliderOpacity, 'opacity', ['opacity', 'widgetOpacity', 'discOpacity'], 'opacity');
    bindSlider(els.sliderPlatterScale, 'platterScale', ['platterScale'], 'platterScale');
    bindSlider(els.sliderTrackTilt, 'trackTilt', ['trackTilt'], 'trackTilt');
    bindSlider(els.sliderSize, 'size', ['size'], 'size');
    bindSlider(els.sliderGlow, 'glowIntensity', ['glowIntensity'], 'glowIntensity');
    bindSlider(els.sliderCrackle, 'crackleLevel', ['crackleLevel'], 'crackleLevel');
    bindSlider(els.sliderScratch, 'scratchSensitivity', ['scratchSensitivity'], 'scratchSensitivity');

    // Toggles
    bindToggle(els.toggleProgressRing, ['showProgressRing', 'progressRing'], 'showProgressRing');
    bindToggle(els.toggleHoverControls, ['showMiniControls'], 'showMiniControls');
    bindToggle(els.toggleParticles, ['showVinylParticles'], 'showVinylParticles');
    bindToggle(els.toggleTonearm, ['showTonearm'], 'showTonearm');
    bindToggle(els.toggleTrackToast, ['showTrackToast'], 'showTrackToast');
    bindToggle(els.toggleObsCleanMode, ['obsCleanMode'], 'obsCleanMode');

    // Presets
    if (els.btnSavePreset) {
      els.btnSavePreset.addEventListener('click', () => void handleSavePreset());
    }
    if (els.presetNameInput) {
      els.presetNameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          void handleSavePreset();
        } else if (e.key === 'Escape' && els.presetNameInput.value) {
          e.stopPropagation();
          els.presetNameInput.value = '';
        }
      });
    }

    // Shareable Theme Code
    if (els.btnCopyThemeCode) {
      els.btnCopyThemeCode.addEventListener('click', () => void handleExportThemeCode());
    }
    if (els.btnImportThemeCode) {
      els.btnImportThemeCode.addEventListener('click', () => void handleImportThemeCode());
    }
    if (els.themeCodeInput) {
      els.themeCodeInput.addEventListener('input', () => {
        if (els.themeCodeFeedback && els.themeCodeFeedback.classList.contains('is-error')) {
          clearThemeCodeFeedback();
        }
      });
      els.themeCodeInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          void handleImportThemeCode();
        } else if (e.key === 'Escape' && els.themeCodeInput.value) {
          e.stopPropagation();
          els.themeCodeInput.value = '';
          if (els.themeCodeFeedback && els.themeCodeFeedback.classList.contains('is-error')) {
            clearThemeCodeFeedback();
          }
        }
      });
    }

    // Reset & Footer
    if (els.btnResetTheme) {
      els.btnResetTheme.addEventListener('click', () => void handleResetVisuals());
    }
    if (els.btnFooterReset) {
      els.btnFooterReset.addEventListener('click', () => void handleResetVisuals());
    }
    if (els.btnFooterDone) {
      els.btnFooterDone.addEventListener('click', () => {
        if (state.pendingPreviewPatch && api && typeof api.updateSettings === 'function') {
          void api.updateSettings(state.pendingPreviewPatch);
          state.pendingPreviewPatch = null;
        }
        if (api && typeof api.closeWindow === 'function') api.closeWindow();
      });
    }

    // Escape closes window when not editing text
    window.addEventListener('keydown', (e) => {
      if (
        e.key === 'Escape' &&
        document.activeElement !== els.presetNameInput &&
        document.activeElement !== els.themeCodeInput
      ) {
        if (api && typeof api.closeWindow === 'function') api.closeWindow();
      }
    });

    // IPC Subscriptions
    if (api && typeof api.onSettingsChanged === 'function') {
      api.onSettingsChanged((updated) => {
        if (!updated || typeof updated !== 'object') return;
        state.settings = { ...state.settings, ...updated };
        syncAllControlsFromSettings();
      });
    }

    if (api && typeof api.onTranslationsChanged === 'function') {
      api.onTranslationsChanged((tr) => {
        if (!tr || typeof tr !== 'object') return;
        state.translations = tr;
        applyTranslations();
      });
    }
  }

  /* ---------------- Bootstrap ---------------- */
  async function init() {
    renderQuickSwatches();
    wireEvents();
    setActiveTab('themes');

    const [loadedSettings, loadedThemes, loadedTranslations] = await Promise.all([
      api && typeof api.getSettings === 'function' ? api.getSettings().catch(() => null) : Promise.resolve(null),
      api && typeof api.getThemes === 'function' ? api.getThemes().catch(() => null) : Promise.resolve(null),
      api && typeof api.getTranslations === 'function' ? api.getTranslations().catch(() => null) : Promise.resolve(null)
    ]);

    if (loadedTranslations && typeof loadedTranslations === 'object') {
      state.translations = loadedTranslations;
    }

    if (loadedThemes && typeof loadedThemes === 'object') {
      state.themes = Array.isArray(loadedThemes.themes) && loadedThemes.themes.length > 0
        ? loadedThemes.themes
        : FALLBACK_THEMES;
      state.enums = (loadedThemes.customizerEnums && typeof loadedThemes.customizerEnums === 'object')
        ? loadedThemes.customizerEnums
        : (loadedThemes.enums && typeof loadedThemes.enums === 'object')
          ? loadedThemes.enums
          : FALLBACK_ENUMS;
    } else {
      state.themes = FALLBACK_THEMES;
      state.enums = FALLBACK_ENUMS;
    }

    if (loadedSettings && typeof loadedSettings === 'object') {
      state.settings = { ...loadedSettings };
    } else {
      const defTheme = state.themes[0];
      state.settings = {
        themeId: defTheme.id,
        ...(defTheme.defaults || {}),
        artMode: 'picture',
        vinylMaterial: 'classic-black',
        tonearmFinish: 'anodized-pink',
        spindleStyle: 'led-ring',
        badgeStyle: 'neon-border',
        opacity: 1,
        platterScale: 1,
        trackTilt: 0,
        size: 340,
        showProgressRing: true,
        showMiniControls: false,
        showVinylParticles: true,
        showTonearm: true,
        showTrackToast: true,
        obsCleanMode: false,
        crackleLevel: 0.15,
        scratchSensitivity: 12,
        userPresets: []
      };
    }

    applyTranslations();
    syncAllControlsFromSettings();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => void init());
  } else {
    void init();
  }
})();
