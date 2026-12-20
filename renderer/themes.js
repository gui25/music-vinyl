(function () {
  'use strict';

  const CUSTOMIZER_ENUMS = Object.freeze({
    vinylMaterial: Object.freeze([
      'classic-black',
      'translucent-smoke',
      'clear-crystal',
      'marble-swirl',
      'gold-foil',
      'holographic',
      'neon-splatter',
      'matte-obsidian'
    ]),
    tonearmFinish: Object.freeze([
      'chrome',
      'brushed-gold',
      'matte-black',
      'rose-gold',
      'titanium',
      'neon-edge',
      'anodized-pink',
      'anodized-cyan'
    ]),
    visualizerMode: Object.freeze([
      'off',
      'ring-bars',
      'waveform',
      'pulse-halo',
      'radial-dots',
      'vu-arc'
    ]),
    spindleStyle: Object.freeze([
      'classic-chrome',
      'gold-cap',
      'minimal-dot',
      'led-ring',
      'vinyl-core',
      'diamond'
    ]),
    badgeStyle: Object.freeze([
      'glass-pill',
      'neon-border',
      'minimal',
      'retro-label',
      'hidden'
    ])
  });

  const DEFAULT_THEME_ID = 'gta6-vice-sunset';

  const VINYL_THEMES = Object.freeze([
    // ── Group: 'gta6' (Official Pixel-Sampled GTA VI Palette) ──────────────
    {
      id: 'gta6-vice-sunset',
      name: 'GTA VI: Vice City Sunset',
      group: 'gta6',
      isDefault: true,
      accentPolicy: 'theme',
      accentRgb: [234, 2, 123],
      secondaryRgb: [255, 161, 33],
      previewColors: ['#1e002e', '#0044c7', '#ea027b', '#ffa121'],
      ambient: {
        backdropGlow: 'rgba(234, 2, 123, 0.28)',
        shadow: 'rgba(30, 0, 46, 0.86)',
        particles: 'sparkle'
      },
      platter: {
        showChassisRim: true,
        rimStyle: 'neon',
        rimColors: ['#0044c7', '#ea027b', '#ffa121'],
        glowRing: 'rgba(234, 2, 123, 0.42)'
      },
      visualizer: {
        enabled: true,
        style: 'ring-bars',
        segments: 72,
        innerOffset: 8,
        maxLen: 26,
        colorStart: '#0044c7',
        colorEnd: '#ea027b',
        peakColor: '#ffa121'
      },
      progressArc: {
        enabled: true,
        radiusOffset: 4,
        width: 2.5,
        trackColor: 'rgba(255, 254, 254, 0.14)',
        fillStart: '#0044c7',
        fillEnd: '#ffa121',
        headDotColor: '#fffefe'
      },
      vinyl: {
        style: 'translucent-smoke',
        baseColor: '#1e002e',
        secondaryColor: '#ea027b',
        splatterColors: ['#0044c7', '#ea027b', '#ff568f', '#ffa121'],
        opacity: 0.9,
        grooveDarkAlpha: 0.44,
        grooveLightAlpha: 0.22,
        iridescence: 0.55,
        sheenOpacity: 0.34,
        edgeRingColor: 'rgba(255, 86, 143, 0.52)',
        labelStyle: 'vice-gradient',
        labelColors: ['#0044c7', '#ea027b', '#ffa121'],
        labelTextColor: '#fffefe',
        labelSubColor: 'rgba(255, 254, 254, 0.78)',
        wowWobble: 0
      },
      tonearm: {
        finish: 'anodized-pink',
        podColors: ['#4a124e', '#260236', '#1e002e'],
        podBorder: 'rgba(255, 86, 143, 0.46)',
        armColor: '#d14198',
        armHighlight: 'rgba(255, 254, 254, 0.55)',
        counterweightColor: '#260236',
        headshellColor: '#1e002e',
        headshellBorder: 'rgba(234, 2, 123, 0.58)',
        fingerLiftColor: 'rgba(255, 161, 33, 0.85)',
        cueLeverColor: 'rgba(255, 86, 143, 0.78)',
        gimbalColor: '#ea027b',
        screwColor: '#ffa121',
        needleGlow: 'rgba(255, 161, 33, 0.96)'
      },
      spindle: {
        style: 'led-ring',
        holeColor: '#1e002e',
        pinColors: ['#fffefe', '#ff568f', '#260236'],
        ringColor: 'rgba(255, 161, 33, 0.85)'
      },
      switch: {
        bezelColors: ['#3d1254', '#260236', '#1e002e'],
        dialColors: ['#ff568f', '#ea027b', '#2d44c0'],
        bladeColor: '#1e002e',
        ridgeColors: ['#fffefe', '#fd9648', '#ea027b'],
        pipFreeColor: 'rgba(255, 161, 33, 0.96)',
        pipWindowColor: 'rgba(255, 86, 143, 0.96)',
        pipWallpaperColor: 'rgba(80, 185, 222, 0.96)'
      },
      ui: {
        badgeBg: 'rgba(30, 0, 46, 0.78)',
        badgeBorder: 'rgba(234, 2, 123, 0.55)',
        badgeText: '#fffefe',
        badgeSub: 'rgba(255, 161, 33, 0.92)',
        accentHex: '#ea027b',
        secondaryHex: '#ffa121',
        badgeStyle: 'neon-border'
      }
    },
    {
      id: 'gta6-leonida-ocean',
      name: 'GTA VI: Leonida Ocean',
      group: 'gta6',
      isDefault: false,
      accentPolicy: 'theme',
      accentRgb: [80, 185, 222],
      secondaryRgb: [225, 65, 126],
      previewColors: ['#050219', '#50b9de', '#24978b', '#e1417e'],
      ambient: {
        backdropGlow: 'rgba(80, 185, 222, 0.25)',
        shadow: 'rgba(5, 2, 25, 0.88)',
        particles: 'bubbles'
      },
      platter: {
        showChassisRim: true,
        rimStyle: 'neon',
        rimColors: ['#24978b', '#50b9de', '#e1417e'],
        glowRing: 'rgba(80, 185, 222, 0.38)'
      },
      visualizer: {
        enabled: true,
        style: 'waveform',
        segments: 84,
        innerOffset: 8,
        maxLen: 24,
        colorStart: '#24978b',
        colorEnd: '#50b9de',
        peakColor: '#e1417e'
      },
      progressArc: {
        enabled: true,
        radiusOffset: 4,
        width: 2.5,
        trackColor: 'rgba(121, 183, 204, 0.16)',
        fillStart: '#24978b',
        fillEnd: '#50b9de',
        headDotColor: '#e1417e'
      },
      vinyl: {
        style: 'neon-splatter',
        baseColor: '#050219',
        secondaryColor: '#24978b',
        splatterColors: ['#50b9de', '#24978b', '#e1417e', '#79b7cc'],
        opacity: 0.94,
        grooveDarkAlpha: 0.48,
        grooveLightAlpha: 0.2,
        iridescence: 0.4,
        sheenOpacity: 0.32,
        edgeRingColor: 'rgba(80, 185, 222, 0.5)',
        labelStyle: 'ocean-glass',
        labelColors: ['#050219', '#24978b', '#50b9de'],
        labelTextColor: '#fffefe',
        labelSubColor: 'rgba(225, 65, 126, 0.9)',
        wowWobble: 0
      },
      tonearm: {
        finish: 'anodized-cyan',
        podColors: ['#1b485b', '#0b2236', '#050219'],
        podBorder: 'rgba(80, 185, 222, 0.48)',
        armColor: '#50b9de',
        armHighlight: 'rgba(255, 254, 254, 0.58)',
        counterweightColor: '#0d2233',
        headshellColor: '#050219',
        headshellBorder: 'rgba(80, 185, 222, 0.55)',
        fingerLiftColor: 'rgba(225, 65, 126, 0.88)',
        cueLeverColor: 'rgba(36, 151, 139, 0.82)',
        gimbalColor: '#24978b',
        screwColor: '#79b7cc',
        needleGlow: 'rgba(225, 65, 126, 0.95)'
      },
      spindle: {
        style: 'led-ring',
        holeColor: '#050219',
        pinColors: ['#fffefe', '#50b9de', '#0d2233'],
        ringColor: 'rgba(80, 185, 222, 0.85)'
      },
      switch: {
        bezelColors: ['#1b4358', '#0a1e30', '#050219'],
        dialColors: ['#79b7cc', '#50b9de', '#24978b'],
        bladeColor: '#050219',
        ridgeColors: ['#fffefe', '#50b9de', '#24978b'],
        pipFreeColor: 'rgba(80, 185, 222, 0.96)',
        pipWindowColor: 'rgba(225, 65, 126, 0.96)',
        pipWallpaperColor: 'rgba(36, 151, 139, 0.96)'
      },
      ui: {
        badgeBg: 'rgba(5, 2, 25, 0.8)',
        badgeBorder: 'rgba(80, 185, 222, 0.52)',
        badgeText: '#fffefe',
        badgeSub: 'rgba(80, 185, 222, 0.92)',
        accentHex: '#50b9de',
        secondaryHex: '#e1417e',
        badgeStyle: 'neon-border'
      }
    },
    {
      id: 'gta6-vice-gold',
      name: 'GTA VI: Vice Gold',
      group: 'gta6',
      isDefault: false,
      accentPolicy: 'theme',
      accentRgb: [255, 197, 33],
      secondaryRgb: [166, 120, 196],
      previewColors: ['#1d002d', '#ffc521', '#fd9648', '#a678c4'],
      ambient: {
        backdropGlow: 'rgba(255, 197, 33, 0.24)',
        shadow: 'rgba(29, 0, 45, 0.86)',
        particles: 'sparkle'
      },
      platter: {
        showChassisRim: true,
        rimStyle: 'brushed',
        rimColors: ['#a678c4', '#fd9648', '#ffc521'],
        glowRing: 'rgba(255, 197, 33, 0.36)'
      },
      visualizer: {
        enabled: true,
        style: 'vu-arc',
        segments: 48,
        innerOffset: 9,
        maxLen: 22,
        colorStart: '#a678c4',
        colorEnd: '#fd9648',
        peakColor: '#ffc521'
      },
      progressArc: {
        enabled: true,
        radiusOffset: 4,
        width: 2.5,
        trackColor: 'rgba(255, 197, 33, 0.16)',
        fillStart: '#fd9648',
        fillEnd: '#ffc521',
        headDotColor: '#fffefe'
      },
      vinyl: {
        style: 'gold-foil',
        baseColor: '#1d002d',
        secondaryColor: '#ffc521',
        splatterColors: ['#ffc521', '#fd9648', '#a678c4'],
        opacity: 0.96,
        grooveDarkAlpha: 0.4,
        grooveLightAlpha: 0.26,
        iridescence: 0.28,
        sheenOpacity: 0.42,
        edgeRingColor: 'rgba(255, 197, 33, 0.56)',
        labelStyle: 'gold-foil',
        labelColors: ['#ffc521', '#fd9648', '#a678c4'],
        labelTextColor: '#1d002d',
        labelSubColor: 'rgba(29, 0, 45, 0.72)',
        wowWobble: 0
      },
      tonearm: {
        finish: 'brushed-gold',
        podColors: ['#5b3d1e', '#2d1532', '#1d002d'],
        podBorder: 'rgba(255, 197, 33, 0.48)',
        armColor: '#ffc521',
        armHighlight: 'rgba(255, 254, 254, 0.58)',
        counterweightColor: '#2d1828',
        headshellColor: '#1d002d',
        headshellBorder: 'rgba(255, 197, 33, 0.54)',
        fingerLiftColor: 'rgba(253, 150, 72, 0.9)',
        cueLeverColor: 'rgba(255, 197, 33, 0.8)',
        gimbalColor: '#fd9648',
        screwColor: '#fffefe',
        needleGlow: 'rgba(255, 197, 33, 0.96)'
      },
      spindle: {
        style: 'gold-cap',
        holeColor: '#1d002d',
        pinColors: ['#fffefe', '#ffc521', '#7d4d15'],
        ringColor: 'rgba(255, 197, 33, 0.75)'
      },
      switch: {
        bezelColors: ['#543a1f', '#260b30', '#1d002d'],
        dialColors: ['#fffefe', '#ffc521', '#fd9648'],
        bladeColor: '#1d002d',
        ridgeColors: ['#fffefe', '#ffc521', '#a678c4'],
        pipFreeColor: 'rgba(255, 197, 33, 0.96)',
        pipWindowColor: 'rgba(253, 150, 72, 0.96)',
        pipWallpaperColor: 'rgba(166, 120, 196, 0.96)'
      },
      ui: {
        badgeBg: 'rgba(29, 0, 45, 0.82)',
        badgeBorder: 'rgba(255, 197, 33, 0.54)',
        badgeText: '#fffefe',
        badgeSub: 'rgba(255, 197, 33, 0.92)',
        accentHex: '#ffc521',
        secondaryHex: '#a678c4',
        badgeStyle: 'glass-pill'
      }
    },
    {
      id: 'gta6-midnight-flamingo',
      name: 'GTA VI: Midnight Flamingo',
      group: 'gta6',
      isDefault: false,
      accentPolicy: 'theme',
      accentRgb: [255, 86, 143],
      secondaryRgb: [121, 183, 204],
      previewColors: ['#260236', '#d14198', '#ff568f', '#79b7cc'],
      ambient: {
        backdropGlow: 'rgba(209, 65, 152, 0.28)',
        shadow: 'rgba(38, 2, 54, 0.88)',
        particles: 'neon-motes'
      },
      platter: {
        showChassisRim: true,
        rimStyle: 'neon',
        rimColors: ['#d14198', '#ff568f', '#79b7cc'],
        glowRing: 'rgba(255, 86, 143, 0.4)'
      },
      visualizer: {
        enabled: true,
        style: 'radial-dots',
        segments: 60,
        innerOffset: 9,
        maxLen: 22,
        colorStart: '#d14198',
        colorEnd: '#ff568f',
        peakColor: '#79b7cc'
      },
      progressArc: {
        enabled: true,
        radiusOffset: 4,
        width: 2.5,
        trackColor: 'rgba(255, 86, 143, 0.16)',
        fillStart: '#d14198',
        fillEnd: '#79b7cc',
        headDotColor: '#fffefe'
      },
      vinyl: {
        style: 'marble-swirl',
        baseColor: '#260236',
        secondaryColor: '#d14198',
        splatterColors: ['#d14198', '#ff568f', '#79b7cc', '#2d44c0'],
        opacity: 0.94,
        grooveDarkAlpha: 0.46,
        grooveLightAlpha: 0.22,
        iridescence: 0.46,
        sheenOpacity: 0.34,
        edgeRingColor: 'rgba(255, 86, 143, 0.5)',
        labelStyle: 'flamingo-neon',
        labelColors: ['#260236', '#d14198', '#ff568f'],
        labelTextColor: '#fffefe',
        labelSubColor: 'rgba(121, 183, 204, 0.92)',
        wowWobble: 0
      },
      tonearm: {
        finish: 'matte-black',
        podColors: ['#3b1249', '#20052d', '#110118'],
        podBorder: 'rgba(255, 86, 143, 0.62)',
        armColor: '#1d1024',
        armHighlight: 'rgba(255, 86, 143, 0.8)',
        counterweightColor: '#160620',
        headshellColor: '#14051d',
        headshellBorder: 'rgba(255, 86, 143, 0.72)',
        fingerLiftColor: 'rgba(121, 183, 204, 0.86)',
        cueLeverColor: 'rgba(255, 86, 143, 0.82)',
        gimbalColor: '#260236',
        screwColor: '#ff568f',
        needleGlow: 'rgba(255, 86, 143, 0.98)'
      },
      spindle: {
        style: 'diamond',
        holeColor: '#260236',
        pinColors: ['#fffefe', '#ff568f', '#2d44c0'],
        ringColor: 'rgba(121, 183, 204, 0.82)'
      },
      switch: {
        bezelColors: ['#3c134b', '#260236', '#110118'],
        dialColors: ['#d14198', '#79b7cc', '#260236'],
        bladeColor: '#160520',
        ridgeColors: ['#fffefe', '#ff568f', '#79b7cc'],
        pipFreeColor: 'rgba(255, 86, 143, 0.96)',
        pipWindowColor: 'rgba(121, 183, 204, 0.96)',
        pipWallpaperColor: 'rgba(209, 65, 152, 0.96)'
      },
      ui: {
        badgeBg: 'rgba(38, 2, 54, 0.8)',
        badgeBorder: 'rgba(255, 86, 143, 0.56)',
        badgeText: '#fffefe',
        badgeSub: 'rgba(121, 183, 204, 0.92)',
        accentHex: '#ff568f',
        secondaryHex: '#79b7cc',
        badgeStyle: 'neon-border'
      }
    },

    // ── Group: 'studio' (Reference Hi-Fi & Luxury Materials) ───────────────
    {
      id: 'obsidian-studio',
      name: 'Obsidian Studio',
      group: 'studio',
      isDefault: false,
      accentPolicy: 'album',
      accentRgb: [242, 234, 214],
      secondaryRgb: [140, 144, 153],
      previewColors: ['#0b0b0e', '#25272e', '#8c9099', '#f2ead6'],
      ambient: {
        backdropGlow: 'rgba(242, 234, 214, 0.12)',
        shadow: 'rgba(0, 0, 0, 0.82)',
        particles: 'none'
      },
      platter: {
        showChassisRim: false,
        rimStyle: 'anodized',
        rimColors: ['#3a3b42', '#1b1c20', '#0b0b0e'],
        glowRing: 'rgba(242, 234, 214, 0.18)'
      },
      visualizer: {
        enabled: true,
        style: 'pulse-halo',
        segments: 64,
        innerOffset: 6,
        maxLen: 18,
        colorStart: 'rgba(242, 234, 214, 0.72)',
        colorEnd: 'rgba(242, 234, 214, 0.25)',
        peakColor: '#f2ead6'
      },
      progressArc: {
        enabled: true,
        radiusOffset: 4,
        width: 2,
        trackColor: 'rgba(255, 255, 255, 0.1)',
        fillStart: '#f2ead6',
        fillEnd: '#ffffff',
        headDotColor: '#f2ead6'
      },
      vinyl: {
        style: 'classic-black',
        baseColor: '#0b0b0e',
        secondaryColor: '#191a1f',
        splatterColors: [],
        opacity: 1,
        grooveDarkAlpha: 0.56,
        grooveLightAlpha: 0.16,
        iridescence: 0.08,
        sheenOpacity: 0.34,
        edgeRingColor: 'rgba(242, 234, 214, 0.22)',
        labelStyle: 'paper',
        labelColors: ['#c8c5bd', '#b6b2a9', '#9d9990'],
        labelTextColor: '#18181a',
        labelSubColor: 'rgba(24, 24, 26, 0.58)',
        wowWobble: 0
      },
      tonearm: {
        finish: 'chrome',
        podColors: ['#3a3b42', '#191a1f', '#0b0b0e'],
        podBorder: 'rgba(255, 255, 255, 0.18)',
        armColor: '#cfd3dc',
        armHighlight: 'rgba(255, 255, 255, 0.62)',
        counterweightColor: '#25272e',
        headshellColor: '#18191e',
        headshellBorder: 'rgba(255, 255, 255, 0.24)',
        fingerLiftColor: 'rgba(220, 224, 232, 0.7)',
        cueLeverColor: 'rgba(185, 190, 200, 0.65)',
        gimbalColor: '#3a3c42',
        screwColor: '#18191d',
        needleGlow: 'rgba(242, 234, 214, 0.92)'
      },
      spindle: {
        style: 'classic-chrome',
        holeColor: '#09090b',
        pinColors: ['#f0f1f4', '#8c9099', '#32343a'],
        ringColor: 'rgba(242, 234, 214, 0.28)'
      },
      switch: {
        bezelColors: ['#3a3c42', '#1b1c20', '#0d0e11'],
        dialColors: ['#d2d4da', '#a4a7ae', '#6f7279'],
        bladeColor: '#18191d',
        ridgeColors: ['#eef0f4', '#c4c7ce', '#8c9098'],
        pipFreeColor: 'rgba(246, 240, 222, 0.95)',
        pipWindowColor: 'rgba(248, 212, 138, 0.96)',
        pipWallpaperColor: 'rgba(182, 214, 248, 0.95)'
      },
      ui: {
        badgeBg: 'rgba(14, 15, 18, 0.76)',
        badgeBorder: 'rgba(242, 234, 214, 0.24)',
        badgeText: '#f2ead6',
        badgeSub: 'rgba(242, 234, 214, 0.68)',
        accentHex: '#f2ead6',
        secondaryHex: '#8c9099',
        badgeStyle: 'glass-pill'
      }
    },
    {
      id: 'champagne-gold',
      name: 'Champagne Gold',
      group: 'studio',
      isDefault: false,
      accentPolicy: 'theme',
      accentRgb: [228, 192, 122],
      secondaryRgb: [250, 236, 204],
      previewColors: ['#1b1510', '#9f7b3c', '#e4c07a', '#faeccb'],
      ambient: {
        backdropGlow: 'rgba(228, 192, 122, 0.2)',
        shadow: 'rgba(16, 11, 6, 0.84)',
        particles: 'sparkle'
      },
      platter: {
        showChassisRim: true,
        rimStyle: 'brushed',
        rimColors: ['#8c6a32', '#e4c07a', '#faeccb'],
        glowRing: 'rgba(228, 192, 122, 0.3)'
      },
      visualizer: {
        enabled: true,
        style: 'pulse-halo',
        segments: 64,
        innerOffset: 7,
        maxLen: 20,
        colorStart: '#c79e54',
        colorEnd: '#faeccb',
        peakColor: '#fff8e7'
      },
      progressArc: {
        enabled: true,
        radiusOffset: 4,
        width: 2.2,
        trackColor: 'rgba(228, 192, 122, 0.16)',
        fillStart: '#b8904a',
        fillEnd: '#faeccb',
        headDotColor: '#fff8e7'
      },
      vinyl: {
        style: 'gold-foil',
        baseColor: '#292014',
        secondaryColor: '#e4c07a',
        splatterColors: ['#f3d9a4', '#c99f53', '#7a5c28'],
        opacity: 0.96,
        grooveDarkAlpha: 0.38,
        grooveLightAlpha: 0.24,
        iridescence: 0.2,
        sheenOpacity: 0.44,
        edgeRingColor: 'rgba(228, 192, 122, 0.5)',
        labelStyle: 'gold-foil',
        labelColors: ['#f6e4bc', '#d4ab60', '#9c7532'],
        labelTextColor: '#1f170c',
        labelSubColor: 'rgba(31, 23, 12, 0.68)',
        wowWobble: 0
      },
      tonearm: {
        finish: 'brushed-gold',
        podColors: ['#6e5630', '#2b2012', '#140f08'],
        podBorder: 'rgba(228, 192, 122, 0.4)',
        armColor: '#d9b56c',
        armHighlight: 'rgba(255, 248, 228, 0.6)',
        counterweightColor: '#3a2c18',
        headshellColor: '#1f180f',
        headshellBorder: 'rgba(228, 192, 122, 0.45)',
        fingerLiftColor: 'rgba(250, 236, 204, 0.85)',
        cueLeverColor: 'rgba(228, 192, 122, 0.72)',
        gimbalColor: '#9c7532',
        screwColor: '#faeccb',
        needleGlow: 'rgba(250, 236, 204, 0.92)'
      },
      spindle: {
        style: 'gold-cap',
        holeColor: '#140f08',
        pinColors: ['#fff8e7', '#d9b56c', '#694e22'],
        ringColor: 'rgba(228, 192, 122, 0.6)'
      },
      switch: {
        bezelColors: ['#5f4926', '#251c10', '#120d07'],
        dialColors: ['#faeccb', '#d9b56c', '#8c6a32'],
        bladeColor: '#1b140c',
        ridgeColors: ['#fff8e7', '#e4c07a', '#9c7532'],
        pipFreeColor: 'rgba(250, 236, 204, 0.96)',
        pipWindowColor: 'rgba(228, 192, 122, 0.96)',
        pipWallpaperColor: 'rgba(182, 214, 248, 0.92)'
      },
      ui: {
        badgeBg: 'rgba(27, 21, 16, 0.78)',
        badgeBorder: 'rgba(228, 192, 122, 0.42)',
        badgeText: '#faeccb',
        badgeSub: 'rgba(228, 192, 122, 0.82)',
        accentHex: '#e4c07a',
        secondaryHex: '#faeccb',
        badgeStyle: 'glass-pill'
      }
    },
    {
      id: 'arctic-glass',
      name: 'Arctic Glass',
      group: 'studio',
      isDefault: false,
      accentPolicy: 'theme',
      accentRgb: [164, 224, 248],
      secondaryRgb: [232, 247, 255],
      previewColors: ['#13202c', '#6fb2cc', '#a4e0f8', '#e8f7ff'],
      ambient: {
        backdropGlow: 'rgba(164, 224, 248, 0.2)',
        shadow: 'rgba(6, 18, 30, 0.68)',
        particles: 'frost'
      },
      platter: {
        showChassisRim: true,
        rimStyle: 'glass',
        rimColors: ['#d7f0fb', '#7ab8d1', '#2d4b5e'],
        glowRing: 'rgba(164, 224, 248, 0.36)'
      },
      visualizer: {
        enabled: true,
        style: 'waveform',
        segments: 72,
        innerOffset: 8,
        maxLen: 20,
        colorStart: '#6fb2cc',
        colorEnd: '#a4e0f8',
        peakColor: '#e8f7ff'
      },
      progressArc: {
        enabled: true,
        radiusOffset: 4,
        width: 2.2,
        trackColor: 'rgba(232, 247, 255, 0.16)',
        fillStart: '#6fb2cc',
        fillEnd: '#e8f7ff',
        headDotColor: '#ffffff'
      },
      vinyl: {
        style: 'clear-crystal',
        baseColor: '#d9eff8',
        secondaryColor: '#6fb2cc',
        splatterColors: ['#e8f7ff', '#a4e0f8', '#4e8ca8'],
        opacity: 0.62,
        grooveDarkAlpha: 0.28,
        grooveLightAlpha: 0.36,
        iridescence: 0.45,
        sheenOpacity: 0.48,
        edgeRingColor: 'rgba(232, 247, 255, 0.64)',
        labelStyle: 'frosted',
        labelColors: ['#eff9ff', '#cde8f5', '#9bcbe0'],
        labelTextColor: '#132736',
        labelSubColor: 'rgba(19, 39, 54, 0.65)',
        wowWobble: 0
      },
      tonearm: {
        finish: 'titanium',
        podColors: ['#d5e0e8', '#7c8d99', '#2b3944'],
        podBorder: 'rgba(232, 247, 255, 0.46)',
        armColor: '#b7cad6',
        armHighlight: 'rgba(255, 255, 255, 0.72)',
        counterweightColor: '#485b69',
        headshellColor: '#253542',
        headshellBorder: 'rgba(164, 224, 248, 0.5)',
        fingerLiftColor: 'rgba(232, 247, 255, 0.85)',
        cueLeverColor: 'rgba(164, 224, 248, 0.72)',
        gimbalColor: '#7c8d99',
        screwColor: '#e8f7ff',
        needleGlow: 'rgba(164, 224, 248, 0.96)'
      },
      spindle: {
        style: 'classic-chrome',
        holeColor: '#172936',
        pinColors: ['#ffffff', '#c5d7e3', '#536875'],
        ringColor: 'rgba(232, 247, 255, 0.68)'
      },
      switch: {
        bezelColors: ['#b5c9d6', '#566b78', '#22313c'],
        dialColors: ['#f0f8fc', '#bcd2df', '#7d97a8'],
        bladeColor: '#22313c',
        ridgeColors: ['#ffffff', '#a4e0f8', '#607d8e'],
        pipFreeColor: 'rgba(232, 247, 255, 0.96)',
        pipWindowColor: 'rgba(164, 224, 248, 0.96)',
        pipWallpaperColor: 'rgba(111, 178, 204, 0.96)'
      },
      ui: {
        badgeBg: 'rgba(19, 32, 44, 0.7)',
        badgeBorder: 'rgba(164, 224, 248, 0.45)',
        badgeText: '#e8f7ff',
        badgeSub: 'rgba(164, 224, 248, 0.86)',
        accentHex: '#a4e0f8',
        secondaryHex: '#e8f7ff',
        badgeStyle: 'glass-pill'
      }
    },
    {
      id: 'cyber-emerald',
      name: 'Cyber Emerald',
      group: 'studio',
      isDefault: false,
      accentPolicy: 'theme',
      accentRgb: [16, 232, 138],
      secondaryRgb: [20, 148, 102],
      previewColors: ['#04120d', '#0f4732', '#149466', '#10e88a'],
      ambient: {
        backdropGlow: 'rgba(16, 232, 138, 0.22)',
        shadow: 'rgba(2, 12, 8, 0.88)',
        particles: 'digital'
      },
      platter: {
        showChassisRim: true,
        rimStyle: 'neon',
        rimColors: ['#0b3324', '#149466', '#10e88a'],
        glowRing: 'rgba(16, 232, 138, 0.36)'
      },
      visualizer: {
        enabled: true,
        style: 'ring-bars',
        segments: 64,
        innerOffset: 8,
        maxLen: 24,
        colorStart: '#149466',
        colorEnd: '#10e88a',
        peakColor: '#b8ffe0'
      },
      progressArc: {
        enabled: true,
        radiusOffset: 4,
        width: 2.3,
        trackColor: 'rgba(16, 232, 138, 0.14)',
        fillStart: '#0e6b48',
        fillEnd: '#10e88a',
        headDotColor: '#d9ffef'
      },
      vinyl: {
        style: 'neon-splatter',
        baseColor: '#05110c',
        secondaryColor: '#0f4d35',
        splatterColors: ['#10e88a', '#149466', '#0d5e3f', '#66ffbd'],
        opacity: 0.92,
        grooveDarkAlpha: 0.52,
        grooveLightAlpha: 0.18,
        iridescence: 0.26,
        sheenOpacity: 0.32,
        edgeRingColor: 'rgba(16, 232, 138, 0.48)',
        labelStyle: 'cyber',
        labelColors: ['#05140e', '#0c3b28', '#10e88a'],
        labelTextColor: '#d9ffef',
        labelSubColor: 'rgba(16, 232, 138, 0.85)',
        wowWobble: 0
      },
      tonearm: {
        finish: 'matte-black',
        podColors: ['#1c2b24', '#0d1511', '#050907'],
        podBorder: 'rgba(16, 232, 138, 0.42)',
        armColor: '#171c1a',
        armHighlight: 'rgba(16, 232, 138, 0.55)',
        counterweightColor: '#111815',
        headshellColor: '#0a0f0d',
        headshellBorder: 'rgba(16, 232, 138, 0.5)',
        fingerLiftColor: 'rgba(16, 232, 138, 0.8)',
        cueLeverColor: 'rgba(20, 148, 102, 0.78)',
        gimbalColor: '#18241f',
        screwColor: '#10e88a',
        needleGlow: 'rgba(16, 232, 138, 0.98)'
      },
      spindle: {
        style: 'led-ring',
        holeColor: '#040c09',
        pinColors: ['#d9ffef', '#149466', '#082418'],
        ringColor: 'rgba(16, 232, 138, 0.86)'
      },
      switch: {
        bezelColors: ['#1d3027', '#0e1713', '#050907'],
        dialColors: ['#10e88a', '#149466', '#0a3323'],
        bladeColor: '#090e0c',
        ridgeColors: ['#d9ffef', '#10e88a', '#0f4d35'],
        pipFreeColor: 'rgba(16, 232, 138, 0.96)',
        pipWindowColor: 'rgba(102, 255, 189, 0.94)',
        pipWallpaperColor: 'rgba(20, 148, 102, 0.96)'
      },
      ui: {
        badgeBg: 'rgba(4, 18, 13, 0.82)',
        badgeBorder: 'rgba(16, 232, 138, 0.5)',
        badgeText: '#e6fff4',
        badgeSub: 'rgba(16, 232, 138, 0.88)',
        accentHex: '#10e88a',
        secondaryHex: '#149466',
        badgeStyle: 'neon-border'
      }
    },

    // ── Group: 'aesthetic' (Mood & Art-Directed Pressings) ─────────────────
    {
      id: 'sakura-lofi',
      name: 'Sakura Lo-Fi',
      group: 'aesthetic',
      isDefault: false,
      accentPolicy: 'theme',
      accentRgb: [244, 168, 192],
      secondaryRgb: [232, 196, 178],
      previewColors: ['#3b2430', '#c87e99', '#f4a8c0', '#fde8ef'],
      ambient: {
        backdropGlow: 'rgba(244, 168, 192, 0.22)',
        shadow: 'rgba(38, 18, 28, 0.68)',
        particles: 'petals'
      },
      platter: {
        showChassisRim: true,
        rimStyle: 'anodized',
        rimColors: ['#b8897a', '#e8b9ab', '#fde8ef'],
        glowRing: 'rgba(244, 168, 192, 0.3)'
      },
      visualizer: {
        enabled: true,
        style: 'radial-dots',
        segments: 48,
        innerOffset: 8,
        maxLen: 18,
        colorStart: '#d988a5',
        colorEnd: '#f4a8c0',
        peakColor: '#fde8ef'
      },
      progressArc: {
        enabled: true,
        radiusOffset: 4,
        width: 2.2,
        trackColor: 'rgba(253, 232, 239, 0.16)',
        fillStart: '#d988a5',
        fillEnd: '#fde8ef',
        headDotColor: '#fff5f8'
      },
      vinyl: {
        style: 'marble-swirl',
        baseColor: '#f2c8d6',
        secondaryColor: '#d98ba6',
        splatterColors: ['#fde8ef', '#f4a8c0', '#e8c4b2', '#c87e99'],
        opacity: 0.78,
        grooveDarkAlpha: 0.24,
        grooveLightAlpha: 0.28,
        iridescence: 0.22,
        sheenOpacity: 0.36,
        edgeRingColor: 'rgba(253, 232, 239, 0.56)',
        labelStyle: 'sakura',
        labelColors: ['#fff4f7', '#f5cedb', '#dfa5b8'],
        labelTextColor: '#452432',
        labelSubColor: 'rgba(69, 36, 50, 0.65)',
        wowWobble: 0.0015
      },
      tonearm: {
        finish: 'rose-gold',
        podColors: ['#f0c8ba', '#b88373', '#4f322c'],
        podBorder: 'rgba(244, 196, 180, 0.45)',
        armColor: '#e0a998',
        armHighlight: 'rgba(255, 244, 240, 0.68)',
        counterweightColor: '#69433a',
        headshellColor: '#3f2622',
        headshellBorder: 'rgba(240, 196, 182, 0.48)',
        fingerLiftColor: 'rgba(253, 232, 239, 0.88)',
        cueLeverColor: 'rgba(244, 168, 192, 0.76)',
        gimbalColor: '#b88373',
        screwColor: '#fde8ef',
        needleGlow: 'rgba(255, 198, 218, 0.94)'
      },
      spindle: {
        style: 'minimal-dot',
        holeColor: '#381f2a',
        pinColors: ['#fff5f8', '#e0a998', '#7d4d42'],
        ringColor: 'rgba(253, 232, 239, 0.52)'
      },
      switch: {
        bezelColors: ['#d6a698', '#7f564c', '#3d2520'],
        dialColors: ['#fff0f4', '#e8b9ab', '#b88373'],
        bladeColor: '#3b222a',
        ridgeColors: ['#fff5f8', '#f4a8c0', '#b88373'],
        pipFreeColor: 'rgba(253, 232, 239, 0.96)',
        pipWindowColor: 'rgba(244, 168, 192, 0.96)',
        pipWallpaperColor: 'rgba(232, 196, 178, 0.96)'
      },
      ui: {
        badgeBg: 'rgba(59, 36, 48, 0.76)',
        badgeBorder: 'rgba(244, 168, 192, 0.46)',
        badgeText: '#fff5f8',
        badgeSub: 'rgba(244, 168, 192, 0.88)',
        accentHex: '#f4a8c0',
        secondaryHex: '#e8c4b2',
        badgeStyle: 'glass-pill'
      }
    },
    {
      id: 'retro-amber',
      name: 'Retro Amber',
      group: 'aesthetic',
      isDefault: false,
      accentPolicy: 'theme',
      accentRgb: [224, 148, 56],
      secondaryRgb: [242, 218, 168],
      previewColors: ['#211509', '#7d4a16', '#e09438', '#f2daa8'],
      ambient: {
        backdropGlow: 'rgba(224, 148, 56, 0.2)',
        shadow: 'rgba(22, 12, 4, 0.84)',
        particles: 'dust'
      },
      platter: {
        showChassisRim: true,
        rimStyle: 'vintage',
        rimColors: ['#6e461d', '#b87d32', '#e0b05e'],
        glowRing: 'rgba(224, 148, 56, 0.26)'
      },
      visualizer: {
        enabled: true,
        style: 'vu-arc',
        segments: 36,
        innerOffset: 8,
        maxLen: 20,
        colorStart: '#b8681f',
        colorEnd: '#e09438',
        peakColor: '#ffcb70'
      },
      progressArc: {
        enabled: true,
        radiusOffset: 4,
        width: 2.2,
        trackColor: 'rgba(242, 218, 168, 0.16)',
        fillStart: '#b8681f',
        fillEnd: '#f2daa8',
        headDotColor: '#ffe3a3'
      },
      vinyl: {
        style: 'translucent-smoke',
        baseColor: '#2e1a08',
        secondaryColor: '#b56e20',
        splatterColors: ['#e09438', '#a35d17', '#59310b'],
        opacity: 0.84,
        grooveDarkAlpha: 0.48,
        grooveLightAlpha: 0.22,
        iridescence: 0.08,
        sheenOpacity: 0.34,
        edgeRingColor: 'rgba(224, 148, 56, 0.44)',
        labelStyle: 'retro-paper',
        labelColors: ['#efe0be', '#dbc391', '#bfa065'],
        labelTextColor: '#2b1b0a',
        labelSubColor: 'rgba(43, 27, 10, 0.66)',
        wowWobble: 0.004
      },
      tonearm: {
        finish: 'brushed-gold',
        podColors: ['#704c20', '#33200b', '#140c04'],
        podBorder: 'rgba(224, 148, 56, 0.38)',
        armColor: '#c99342',
        armHighlight: 'rgba(255, 232, 184, 0.56)',
        counterweightColor: '#36230d',
        headshellColor: '#1f1407',
        headshellBorder: 'rgba(224, 148, 56, 0.46)',
        fingerLiftColor: 'rgba(242, 218, 168, 0.82)',
        cueLeverColor: 'rgba(224, 148, 56, 0.7)',
        gimbalColor: '#8c5e24',
        screwColor: '#f2daa8',
        needleGlow: 'rgba(255, 190, 88, 0.94)'
      },
      spindle: {
        style: 'gold-cap',
        holeColor: '#140c04',
        pinColors: ['#fff0cc', '#c99342', '#5c3b14'],
        ringColor: 'rgba(224, 148, 56, 0.56)'
      },
      switch: {
        bezelColors: ['#69471e', '#291a0a', '#120b04'],
        dialColors: ['#f2daa8', '#c99342', '#7a511e'],
        bladeColor: '#1c1208',
        ridgeColors: ['#fff0cc', '#e09438', '#8c5e24'],
        pipFreeColor: 'rgba(242, 218, 168, 0.95)',
        pipWindowColor: 'rgba(224, 148, 56, 0.96)',
        pipWallpaperColor: 'rgba(182, 214, 248, 0.9)'
      },
      ui: {
        badgeBg: 'rgba(33, 21, 9, 0.82)',
        badgeBorder: 'rgba(224, 148, 56, 0.45)',
        badgeText: '#f7e5c2',
        badgeSub: 'rgba(224, 148, 56, 0.88)',
        accentHex: '#e09438',
        secondaryHex: '#f2daa8',
        badgeStyle: 'retro-label'
      }
    },
    {
      id: 'crimson-vinyl',
      name: 'Crimson Vinyl',
      group: 'aesthetic',
      isDefault: false,
      accentPolicy: 'theme',
      accentRgb: [224, 40, 72],
      secondaryRgb: [255, 128, 142],
      previewColors: ['#1a0408', '#6b0b1d', '#e02848', '#ff808e'],
      ambient: {
        backdropGlow: 'rgba(224, 40, 72, 0.24)',
        shadow: 'rgba(22, 2, 6, 0.88)',
        particles: 'embers'
      },
      platter: {
        showChassisRim: true,
        rimStyle: 'neon',
        rimColors: ['#3d0611', '#a6142f', '#e02848'],
        glowRing: 'rgba(224, 40, 72, 0.36)'
      },
      visualizer: {
        enabled: true,
        style: 'ring-bars',
        segments: 64,
        innerOffset: 8,
        maxLen: 22,
        colorStart: '#8f0f28',
        colorEnd: '#e02848',
        peakColor: '#ff808e'
      },
      progressArc: {
        enabled: true,
        radiusOffset: 4,
        width: 2.3,
        trackColor: 'rgba(224, 40, 72, 0.16)',
        fillStart: '#8f0f28',
        fillEnd: '#ff808e',
        headDotColor: '#ffd4d9'
      },
      vinyl: {
        style: 'marble-swirl',
        baseColor: '#2e050d',
        secondaryColor: '#b81434',
        splatterColors: ['#e02848', '#8f0f28', '#ff5470', '#1a0408'],
        opacity: 0.86,
        grooveDarkAlpha: 0.48,
        grooveLightAlpha: 0.22,
        iridescence: 0.18,
        sheenOpacity: 0.36,
        edgeRingColor: 'rgba(224, 40, 72, 0.5)',
        labelStyle: 'ruby-crest',
        labelColors: ['#380610', '#9c142e', '#e02848'],
        labelTextColor: '#ffeef0',
        labelSubColor: 'rgba(255, 196, 204, 0.8)',
        wowWobble: 0
      },
      tonearm: {
        finish: 'matte-black',
        podColors: ['#33141a', '#1a080b', '#0a0304'],
        podBorder: 'rgba(224, 40, 72, 0.44)',
        armColor: '#1a1416',
        armHighlight: 'rgba(255, 92, 118, 0.6)',
        counterweightColor: '#180d10',
        headshellColor: '#12080a',
        headshellBorder: 'rgba(224, 40, 72, 0.54)',
        fingerLiftColor: 'rgba(255, 128, 142, 0.82)',
        cueLeverColor: 'rgba(224, 40, 72, 0.78)',
        gimbalColor: '#2b1218',
        screwColor: '#e02848',
        needleGlow: 'rgba(255, 58, 92, 0.98)'
      },
      spindle: {
        style: 'led-ring',
        holeColor: '#120306',
        pinColors: ['#ffd4d9', '#a6142f', '#2e050d'],
        ringColor: 'rgba(224, 40, 72, 0.86)'
      },
      switch: {
        bezelColors: ['#3d161e', '#1c080c', '#0d0305'],
        dialColors: ['#e02848', '#8f0f28', '#2e050d'],
        bladeColor: '#140609',
        ridgeColors: ['#ffe5e8', '#e02848', '#6b0b1d'],
        pipFreeColor: 'rgba(255, 128, 142, 0.96)',
        pipWindowColor: 'rgba(224, 40, 72, 0.96)',
        pipWallpaperColor: 'rgba(182, 214, 248, 0.9)'
      },
      ui: {
        badgeBg: 'rgba(26, 4, 8, 0.82)',
        badgeBorder: 'rgba(224, 40, 72, 0.5)',
        badgeText: '#fff0f2',
        badgeSub: 'rgba(255, 128, 142, 0.9)',
        accentHex: '#e02848',
        secondaryHex: '#ff808e',
        badgeStyle: 'neon-border'
      }
    },
    {
      id: 'ocean-breeze',
      name: 'Ocean Breeze',
      group: 'aesthetic',
      isDefault: false,
      accentPolicy: 'theme',
      accentRgb: [96, 200, 208],
      secondaryRgb: [164, 228, 224],
      previewColors: ['#0d1e26', '#2b6777', '#60c8d0', '#c8f0ee'],
      ambient: {
        backdropGlow: 'rgba(96, 200, 208, 0.2)',
        shadow: 'rgba(6, 20, 28, 0.76)',
        particles: 'bubbles'
      },
      platter: {
        showChassisRim: true,
        rimStyle: 'anodized',
        rimColors: ['#2b6777', '#60c8d0', '#c8f0ee'],
        glowRing: 'rgba(96, 200, 208, 0.28)'
      },
      visualizer: {
        enabled: true,
        style: 'waveform',
        segments: 72,
        innerOffset: 8,
        maxLen: 18,
        colorStart: '#2b6777',
        colorEnd: '#60c8d0',
        peakColor: '#c8f0ee'
      },
      progressArc: {
        enabled: true,
        radiusOffset: 4,
        width: 2.2,
        trackColor: 'rgba(200, 240, 238, 0.16)',
        fillStart: '#2b6777',
        fillEnd: '#a4e4e0',
        headDotColor: '#e8fcfb'
      },
      vinyl: {
        style: 'translucent-smoke',
        baseColor: '#102933',
        secondaryColor: '#3a8896',
        splatterColors: ['#60c8d0', '#2b6777', '#a4e4e0'],
        opacity: 0.84,
        grooveDarkAlpha: 0.4,
        grooveLightAlpha: 0.24,
        iridescence: 0.22,
        sheenOpacity: 0.36,
        edgeRingColor: 'rgba(164, 228, 224, 0.46)',
        labelStyle: 'slate-wave',
        labelColors: ['#132f3b', '#36808f', '#8dd8d8'],
        labelTextColor: '#e8fcfb',
        labelSubColor: 'rgba(200, 240, 238, 0.78)',
        wowWobble: 0
      },
      tonearm: {
        finish: 'titanium',
        podColors: ['#c2d4d8', '#68838a', '#24363c'],
        podBorder: 'rgba(164, 228, 224, 0.38)',
        armColor: '#9fb8be',
        armHighlight: 'rgba(232, 252, 251, 0.65)',
        counterweightColor: '#3b5259',
        headshellColor: '#1e2f36',
        headshellBorder: 'rgba(96, 200, 208, 0.44)',
        fingerLiftColor: 'rgba(200, 240, 238, 0.84)',
        cueLeverColor: 'rgba(96, 200, 208, 0.72)',
        gimbalColor: '#5c7880',
        screwColor: '#c8f0ee',
        needleGlow: 'rgba(96, 200, 208, 0.94)'
      },
      spindle: {
        style: 'minimal-dot',
        holeColor: '#0e2028',
        pinColors: ['#e8fcfb', '#87aeb5', '#32484f'],
        ringColor: 'rgba(96, 200, 208, 0.56)'
      },
      switch: {
        bezelColors: ['#9bb8bf', '#49636b', '#1b2b30'],
        dialColors: ['#e8fcfb', '#a8c8cc', '#5b7c85'],
        bladeColor: '#1b2c33',
        ridgeColors: ['#e8fcfb', '#60c8d0', '#3a626b'],
        pipFreeColor: 'rgba(200, 240, 238, 0.96)',
        pipWindowColor: 'rgba(96, 200, 208, 0.96)',
        pipWallpaperColor: 'rgba(164, 228, 224, 0.94)'
      },
      ui: {
        badgeBg: 'rgba(13, 30, 38, 0.78)',
        badgeBorder: 'rgba(96, 200, 208, 0.44)',
        badgeText: '#e8fcfb',
        badgeSub: 'rgba(164, 228, 224, 0.86)',
        accentHex: '#60c8d0',
        secondaryHex: '#a4e4e0',
        badgeStyle: 'glass-pill'
      }
    }
  ]);

  const THEME_MAP = new Map(VINYL_THEMES.map((t) => [t.id, t]));

  function parseHex(hex) {
    if (typeof hex !== 'string') return null;
    const clean = hex.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      return [
        parseInt(clean[0] + clean[0], 16),
        parseInt(clean[1] + clean[1], 16),
        parseInt(clean[2] + clean[2], 16)
      ];
    }
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      return [
        parseInt(clean.slice(0, 2), 16),
        parseInt(clean.slice(2, 4), 16),
        parseInt(clean.slice(4, 6), 16)
      ];
    }
    return null;
  }

  function rgbToHex(rgb) {
    const toByte = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return `#${toByte(rgb[0])}${toByte(rgb[1])}${toByte(rgb[2])}`;
  }

  function rgba(rgb, alpha) {
    const r = Math.max(0, Math.min(255, Math.round(rgb[0])));
    const g = Math.max(0, Math.min(255, Math.round(rgb[1])));
    const b = Math.max(0, Math.min(255, Math.round(rgb[2])));
    const a = Math.max(0, Math.min(1, Number(alpha)));
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
  }

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function cloneTheme(src) {
    return {
      id: src.id,
      name: src.name,
      group: src.group,
      accentPolicy: src.accentPolicy,
      accentRgb: src.accentRgb.slice(),
      secondaryRgb: src.secondaryRgb.slice(),
      previewColors: src.previewColors.slice(),
      ambient: {
        backdropGlow: src.ambient.backdropGlow,
        shadow: src.ambient.shadow,
        particles: src.ambient.particles
      },
      platter: {
        showChassisRim: Boolean(src.platter.showChassisRim),
        rimStyle: src.platter.rimStyle,
        rimColors: src.platter.rimColors.slice(),
        glowRing: src.platter.glowRing
      },
      visualizer: {
        enabled: Boolean(src.visualizer.enabled),
        style: src.visualizer.style,
        segments: src.visualizer.segments,
        innerOffset: src.visualizer.innerOffset,
        maxLen: src.visualizer.maxLen,
        colorStart: src.visualizer.colorStart,
        colorEnd: src.visualizer.colorEnd,
        peakColor: src.visualizer.peakColor
      },
      progressArc: {
        enabled: Boolean(src.progressArc.enabled),
        radiusOffset: src.progressArc.radiusOffset,
        width: src.progressArc.width,
        trackColor: src.progressArc.trackColor,
        fillStart: src.progressArc.fillStart,
        fillEnd: src.progressArc.fillEnd,
        headDotColor: src.progressArc.headDotColor
      },
      vinyl: {
        style: src.vinyl.style,
        baseColor: src.vinyl.baseColor,
        secondaryColor: src.vinyl.secondaryColor,
        splatterColors: src.vinyl.splatterColors.slice(),
        opacity: src.vinyl.opacity,
        grooveDarkAlpha: src.vinyl.grooveDarkAlpha,
        grooveLightAlpha: src.vinyl.grooveLightAlpha,
        iridescence: src.vinyl.iridescence,
        sheenOpacity: src.vinyl.sheenOpacity,
        edgeRingColor: src.vinyl.edgeRingColor,
        labelStyle: src.vinyl.labelStyle,
        labelColors: src.vinyl.labelColors.slice(),
        labelTextColor: src.vinyl.labelTextColor,
        labelSubColor: src.vinyl.labelSubColor,
        wowWobble: src.vinyl.wowWobble
      },
      tonearm: {
        finish: src.tonearm.finish,
        podColors: src.tonearm.podColors.slice(),
        podBorder: src.tonearm.podBorder,
        armColor: src.tonearm.armColor,
        armHighlight: src.tonearm.armHighlight,
        counterweightColor: src.tonearm.counterweightColor,
        headshellColor: src.tonearm.headshellColor,
        headshellBorder: src.tonearm.headshellBorder,
        fingerLiftColor: src.tonearm.fingerLiftColor,
        cueLeverColor: src.tonearm.cueLeverColor,
        gimbalColor: src.tonearm.gimbalColor,
        screwColor: src.tonearm.screwColor,
        needleGlow: src.tonearm.needleGlow
      },
      spindle: {
        style: src.spindle.style,
        holeColor: src.spindle.holeColor,
        pinColors: src.spindle.pinColors.slice(),
        ringColor: src.spindle.ringColor
      },
      switch: {
        bezelColors: src.switch.bezelColors.slice(),
        dialColors: src.switch.dialColors.slice(),
        bladeColor: src.switch.bladeColor,
        ridgeColors: src.switch.ridgeColors.slice(),
        pipFreeColor: src.switch.pipFreeColor,
        pipWindowColor: src.switch.pipWindowColor,
        pipWallpaperColor: src.switch.pipWallpaperColor
      },
      ui: {
        badgeBg: src.ui.badgeBg,
        badgeBorder: src.ui.badgeBorder,
        badgeText: src.ui.badgeText,
        badgeSub: src.ui.badgeSub,
        accentHex: src.ui.accentHex,
        secondaryHex: src.ui.secondaryHex,
        badgeStyle: src.ui.badgeStyle
      }
    };
  }

  function applyVinylMaterialOverride(resolved, material) {
    resolved.vinyl.style = material;
    switch (material) {
      case 'classic-black':
        resolved.vinyl.baseColor = '#0b0b0e';
        resolved.vinyl.secondaryColor = '#191a1f';
        resolved.vinyl.opacity = 1;
        resolved.vinyl.grooveDarkAlpha = 0.56;
        resolved.vinyl.grooveLightAlpha = 0.16;
        resolved.vinyl.iridescence = 0.08;
        resolved.vinyl.sheenOpacity = 0.34;
        break;
      case 'translucent-smoke':
        resolved.vinyl.opacity = 0.82;
        resolved.vinyl.grooveDarkAlpha = 0.42;
        resolved.vinyl.grooveLightAlpha = 0.24;
        resolved.vinyl.iridescence = Math.max(resolved.vinyl.iridescence, 0.24);
        resolved.vinyl.sheenOpacity = 0.38;
        break;
      case 'clear-crystal':
        resolved.vinyl.opacity = 0.58;
        resolved.vinyl.grooveDarkAlpha = 0.26;
        resolved.vinyl.grooveLightAlpha = 0.36;
        resolved.vinyl.iridescence = Math.max(resolved.vinyl.iridescence, 0.44);
        resolved.vinyl.sheenOpacity = 0.48;
        break;
      case 'marble-swirl':
        resolved.vinyl.opacity = 0.92;
        resolved.vinyl.grooveDarkAlpha = 0.44;
        resolved.vinyl.grooveLightAlpha = 0.22;
        resolved.vinyl.iridescence = Math.max(resolved.vinyl.iridescence, 0.28);
        resolved.vinyl.sheenOpacity = 0.36;
        if (resolved.vinyl.splatterColors.length === 0) {
          resolved.vinyl.splatterColors = [
            resolved.ui.accentHex,
            resolved.ui.secondaryHex,
            resolved.vinyl.secondaryColor
          ];
        }
        break;
      case 'gold-foil':
        resolved.vinyl.opacity = 0.96;
        resolved.vinyl.grooveDarkAlpha = 0.38;
        resolved.vinyl.grooveLightAlpha = 0.26;
        resolved.vinyl.iridescence = 0.26;
        resolved.vinyl.sheenOpacity = 0.46;
        resolved.vinyl.edgeRingColor = 'rgba(255, 197, 33, 0.56)';
        break;
      case 'holographic':
        resolved.vinyl.opacity = 0.92;
        resolved.vinyl.grooveDarkAlpha = 0.34;
        resolved.vinyl.grooveLightAlpha = 0.3;
        resolved.vinyl.iridescence = 0.9;
        resolved.vinyl.sheenOpacity = 0.54;
        break;
      case 'neon-splatter':
        resolved.vinyl.opacity = 0.94;
        resolved.vinyl.grooveDarkAlpha = 0.48;
        resolved.vinyl.grooveLightAlpha = 0.2;
        resolved.vinyl.iridescence = Math.max(resolved.vinyl.iridescence, 0.34);
        resolved.vinyl.sheenOpacity = 0.34;
        if (resolved.vinyl.splatterColors.length === 0) {
          resolved.vinyl.splatterColors = [
            resolved.ui.accentHex,
            resolved.ui.secondaryHex,
            '#fffefe'
          ];
        }
        break;
      case 'matte-obsidian':
        resolved.vinyl.baseColor = '#0c0c10';
        resolved.vinyl.secondaryColor = '#14151a';
        resolved.vinyl.opacity = 1;
        resolved.vinyl.grooveDarkAlpha = 0.62;
        resolved.vinyl.grooveLightAlpha = 0.08;
        resolved.vinyl.iridescence = 0.02;
        resolved.vinyl.sheenOpacity = 0.12;
        break;
    }
  }

  function applyTonearmFinishOverride(resolved, finish) {
    const accent = resolved.accentRgb;
    const secondary = resolved.secondaryRgb;
    const accentHex = resolved.ui.accentHex;
    const secondaryHex = resolved.ui.secondaryHex;

    const presets = {
      'chrome': {
        podColors: ['#4a4d55', '#1d1e24', '#0b0b0e'],
        podBorder: 'rgba(255, 255, 255, 0.26)',
        armColor: '#cfd3dc',
        armHighlight: 'rgba(255, 255, 255, 0.72)',
        counterweightColor: '#2a2d35',
        headshellColor: '#1b1d22',
        headshellBorder: 'rgba(255, 255, 255, 0.32)',
        fingerLiftColor: 'rgba(235, 238, 244, 0.82)',
        cueLeverColor: 'rgba(200, 204, 214, 0.72)',
        gimbalColor: '#4a4e57',
        screwColor: '#d9dde6',
        needleGlow: rgba(accent, 0.94)
      },
      'brushed-gold': {
        podColors: ['#6e5324', '#30210b', '#140e05'],
        podBorder: 'rgba(255, 197, 33, 0.48)',
        armColor: '#e4b84d',
        armHighlight: 'rgba(255, 248, 224, 0.66)',
        counterweightColor: '#3a2912',
        headshellColor: '#211709',
        headshellBorder: 'rgba(255, 197, 33, 0.56)',
        fingerLiftColor: 'rgba(255, 226, 148, 0.9)',
        cueLeverColor: 'rgba(228, 184, 77, 0.8)',
        gimbalColor: '#a67b2e',
        screwColor: '#fff0c2',
        needleGlow: 'rgba(255, 197, 33, 0.96)'
      },
      'matte-black': {
        podColors: ['#2c2d33', '#16171b', '#09090b'],
        podBorder: rgba(accent, 0.46),
        armColor: '#18191d',
        armHighlight: rgba(accent, 0.52),
        counterweightColor: '#121317',
        headshellColor: '#101114',
        headshellBorder: rgba(accent, 0.58),
        fingerLiftColor: rgba(secondary, 0.82),
        cueLeverColor: rgba(accent, 0.76),
        gimbalColor: '#24262c',
        screwColor: accentHex,
        needleGlow: rgba(accent, 0.98)
      },
      'rose-gold': {
        podColors: ['#f0c8ba', '#b88373', '#4f322c'],
        podBorder: 'rgba(244, 196, 180, 0.48)',
        armColor: '#e0a998',
        armHighlight: 'rgba(255, 244, 240, 0.7)',
        counterweightColor: '#69433a',
        headshellColor: '#3f2622',
        headshellBorder: 'rgba(240, 196, 182, 0.5)',
        fingerLiftColor: 'rgba(253, 232, 239, 0.9)',
        cueLeverColor: 'rgba(244, 168, 192, 0.78)',
        gimbalColor: '#b88373',
        screwColor: '#fde8ef',
        needleGlow: 'rgba(255, 198, 218, 0.95)'
      },
      'titanium': {
        podColors: ['#c8d3da', '#6e7c85', '#273138'],
        podBorder: 'rgba(218, 232, 240, 0.42)',
        armColor: '#a6b5bf',
        armHighlight: 'rgba(242, 248, 252, 0.72)',
        counterweightColor: '#3f4c54',
        headshellColor: '#232c33',
        headshellBorder: 'rgba(182, 206, 222, 0.48)',
        fingerLiftColor: 'rgba(232, 242, 248, 0.85)',
        cueLeverColor: 'rgba(166, 181, 191, 0.76)',
        gimbalColor: '#677782',
        screwColor: '#e4eef5',
        needleGlow: rgba(accent, 0.95)
      },
      'neon-edge': {
        podColors: ['#2a1838', '#140b1d', '#09040e'],
        podBorder: rgba(accent, 0.82),
        armColor: '#191420',
        armHighlight: rgba(accent, 0.92),
        counterweightColor: '#120d18',
        headshellColor: '#100c16',
        headshellBorder: rgba(secondary, 0.88),
        fingerLiftColor: secondaryHex,
        cueLeverColor: accentHex,
        gimbalColor: '#261836',
        screwColor: secondaryHex,
        needleGlow: rgba(accent, 1)
      },
      'anodized-pink': {
        podColors: ['#4a124e', '#260236', '#1e002e'],
        podBorder: 'rgba(255, 86, 143, 0.5)',
        armColor: '#d14198',
        armHighlight: 'rgba(255, 254, 254, 0.58)',
        counterweightColor: '#260236',
        headshellColor: '#1e002e',
        headshellBorder: 'rgba(234, 2, 123, 0.6)',
        fingerLiftColor: 'rgba(255, 161, 33, 0.86)',
        cueLeverColor: 'rgba(255, 86, 143, 0.8)',
        gimbalColor: '#ea027b',
        screwColor: '#ffa121',
        needleGlow: 'rgba(255, 86, 143, 0.98)'
      },
      'anodized-cyan': {
        podColors: ['#1b485b', '#0b2236', '#050219'],
        podBorder: 'rgba(80, 185, 222, 0.5)',
        armColor: '#50b9de',
        armHighlight: 'rgba(255, 254, 254, 0.6)',
        counterweightColor: '#0d2233',
        headshellColor: '#050219',
        headshellBorder: 'rgba(80, 185, 222, 0.58)',
        fingerLiftColor: 'rgba(225, 65, 126, 0.88)',
        cueLeverColor: 'rgba(36, 151, 139, 0.82)',
        gimbalColor: '#24978b',
        screwColor: '#79b7cc',
        needleGlow: 'rgba(80, 185, 222, 0.98)'
      }
    };

    const chosen = presets[finish];
    if (!chosen) return;
    resolved.tonearm = {
      finish,
      ...chosen,
      podColors: chosen.podColors.slice()
    };
  }

  function applySpindleStyleOverride(resolved, style) {
    const accent = resolved.accentRgb;
    resolved.spindle.style = style;
    switch (style) {
      case 'classic-chrome':
        resolved.spindle.holeColor = '#09090b';
        resolved.spindle.pinColors = ['#f0f1f4', '#8c9099', '#32343a'];
        resolved.spindle.ringColor = 'rgba(255, 255, 255, 0.28)';
        break;
      case 'gold-cap':
        resolved.spindle.holeColor = '#140f08';
        resolved.spindle.pinColors = ['#fff5d6', '#ffc521', '#7d4d15'];
        resolved.spindle.ringColor = 'rgba(255, 197, 33, 0.72)';
        break;
      case 'minimal-dot':
        resolved.spindle.holeColor = '#0d0d11';
        resolved.spindle.pinColors = ['#fffefe', resolved.ui.accentHex, '#18191e'];
        resolved.spindle.ringColor = rgba(accent, 0.42);
        break;
      case 'led-ring':
        resolved.spindle.holeColor = '#0b0912';
        resolved.spindle.pinColors = ['#fffefe', resolved.ui.accentHex, '#1e002e'];
        resolved.spindle.ringColor = rgba(accent, 0.88);
        break;
      case 'vinyl-core':
        resolved.spindle.holeColor = resolved.vinyl.baseColor;
        resolved.spindle.pinColors = [resolved.vinyl.secondaryColor, resolved.vinyl.baseColor, '#09090b'];
        resolved.spindle.ringColor = resolved.vinyl.edgeRingColor;
        break;
      case 'diamond':
        resolved.spindle.holeColor = '#180522';
        resolved.spindle.pinColors = ['#fffefe', resolved.ui.secondaryHex, resolved.ui.accentHex];
        resolved.spindle.ringColor = rgba(resolved.secondaryRgb, 0.85);
        break;
    }
  }

  function resolveVinylTheme(themeId, settingsOverrides) {
    const overrides = settingsOverrides && typeof settingsOverrides === 'object' ? settingsOverrides : {};
    const isCustom = themeId === 'custom';
    const base = THEME_MAP.get(themeId) || THEME_MAP.get(DEFAULT_THEME_ID);
    const resolved = cloneTheme(base);

    if (isCustom) {
      resolved.id = 'custom';
      resolved.name = 'Custom';
      resolved.group = 'custom';
    }

    // Accent policy
    if (overrides.accentPolicy === 'theme' || overrides.accentPolicy === 'album' || overrides.accentPolicy === 'blend') {
      resolved.accentPolicy = overrides.accentPolicy;
    }

    // Accent / secondary color overrides
    const accentHexOverride = overrides.accentHex || overrides.customAccentHex;
    const parsedAccent = parseHex(accentHexOverride);
    if (parsedAccent) {
      resolved.accentRgb = parsedAccent;
      resolved.ui.accentHex = rgbToHex(parsedAccent);
      resolved.ambient.backdropGlow = rgba(parsedAccent, 0.26);
      resolved.platter.glowRing = rgba(parsedAccent, 0.4);
      resolved.visualizer.colorEnd = resolved.ui.accentHex;
      resolved.progressArc.fillEnd = resolved.ui.accentHex;
      resolved.vinyl.edgeRingColor = rgba(parsedAccent, 0.5);
      resolved.ui.badgeBorder = rgba(parsedAccent, 0.52);
      resolved.previewColors[2] = resolved.ui.accentHex;
    }

    const secondaryHexOverride = overrides.secondaryHex || overrides.customSecondaryHex;
    const parsedSecondary = parseHex(secondaryHexOverride);
    if (parsedSecondary) {
      resolved.secondaryRgb = parsedSecondary;
      resolved.ui.secondaryHex = rgbToHex(parsedSecondary);
      resolved.visualizer.peakColor = resolved.ui.secondaryHex;
      resolved.progressArc.fillStart = resolved.ui.secondaryHex;
      resolved.ui.badgeSub = rgba(parsedSecondary, 0.9);
      resolved.previewColors[3] = resolved.ui.secondaryHex;
    }

    // Vinyl material override
    if (overrides.vinylMaterial && CUSTOMIZER_ENUMS.vinylMaterial.includes(overrides.vinylMaterial)) {
      applyVinylMaterialOverride(resolved, overrides.vinylMaterial);
    }

    // Tonearm finish override
    if (overrides.tonearmFinish && CUSTOMIZER_ENUMS.tonearmFinish.includes(overrides.tonearmFinish)) {
      applyTonearmFinishOverride(resolved, overrides.tonearmFinish);
    }

    // Visualizer overrides
    if (overrides.visualizerMode && CUSTOMIZER_ENUMS.visualizerMode.includes(overrides.visualizerMode)) {
      const mode = overrides.visualizerMode;
      resolved.visualizer.style = mode;
      resolved.visualizer.enabled = mode !== 'off';
      if (mode === 'vu-arc') resolved.visualizer.segments = 36;
      else if (mode === 'waveform') resolved.visualizer.segments = 84;
      else if (mode === 'radial-dots') resolved.visualizer.segments = 60;
      else if (mode === 'ring-bars') resolved.visualizer.segments = 72;
      else if (mode === 'pulse-halo') resolved.visualizer.segments = 64;
    }
    if (typeof overrides.visualizerEnabled === 'boolean') {
      resolved.visualizer.enabled = overrides.visualizerEnabled;
      if (!overrides.visualizerEnabled) {
        resolved.visualizer.style = 'off';
      }
    }
    if (typeof overrides.visualizerIntensity === 'number' && Number.isFinite(overrides.visualizerIntensity)) {
      resolved.visualizer.maxLen = Math.round(resolved.visualizer.maxLen * clamp(overrides.visualizerIntensity, 0.2, 2.0));
    }

    // Spindle override
    if (overrides.spindleStyle && CUSTOMIZER_ENUMS.spindleStyle.includes(overrides.spindleStyle)) {
      applySpindleStyleOverride(resolved, overrides.spindleStyle);
    }

    // Badge style override
    if (overrides.badgeStyle && CUSTOMIZER_ENUMS.badgeStyle.includes(overrides.badgeStyle)) {
      resolved.ui.badgeStyle = overrides.badgeStyle;
    }

    // Progress arc override
    if (typeof overrides.progressArcEnabled === 'boolean') {
      resolved.progressArc.enabled = overrides.progressArcEnabled;
    } else if (typeof overrides.showProgressArc === 'boolean') {
      resolved.progressArc.enabled = overrides.showProgressArc;
    }

    // Platter chassis rim override
    if (typeof overrides.showChassisRim === 'boolean') {
      resolved.platter.showChassisRim = overrides.showChassisRim;
    }

    // Ambient particles & backdrop glow overrides
    if (overrides.ambientParticles === false || overrides.particles === false) {
      resolved.ambient.particles = 'none';
    } else if (typeof overrides.ambientParticles === 'string') {
      resolved.ambient.particles = overrides.ambientParticles;
    } else if (typeof overrides.particles === 'string') {
      resolved.ambient.particles = overrides.particles;
    } else if (overrides.ambientParticles === true && resolved.ambient.particles === 'none') {
      resolved.ambient.particles = 'sparkle';
    }

    if (overrides.backdropGlow === false) {
      resolved.ambient.backdropGlow = 'rgba(0, 0, 0, 0)';
    } else if (typeof overrides.backdropGlow === 'string' && overrides.backdropGlow.trim()) {
      resolved.ambient.backdropGlow = overrides.backdropGlow.trim();
    }

    // Analog wow wobble override
    if (typeof overrides.wowWobble === 'number' && Number.isFinite(overrides.wowWobble)) {
      resolved.vinyl.wowWobble = clamp(overrides.wowWobble, 0, 0.02);
    }

    return resolved;
  }

  window.VINYL_THEMES = VINYL_THEMES;
  window.VINYL_THEME_ENUMS = CUSTOMIZER_ENUMS;
  window.resolveVinylTheme = resolveVinylTheme;
})();
