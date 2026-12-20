function escapeMenuLabel(label, isWin = process.platform === 'win32') {
  const str = String(label == null ? '' : label);
  return isWin ? str.replace(/&/g, '&&') : str;
}

function buildLanguageSubmenu({ languages, currentLang, isWin, onChangeLanguage }) {
  return languages.map((lang) => ({
    label: escapeMenuLabel(lang.label, isWin),
    type: 'radio',
    checked: currentLang === lang.code,
    click: () => onChangeLanguage(lang.code)
  }));
}

function buildThemeSubmenu({
  t,
  settings,
  catalog,
  isWin = process.platform === 'win32',
  getThemeDisplayName,
  sanitizePresetConfig,
  onOpenCustomizer,
  onApplyTheme,
  onApplyPreset,
  onUpdateSettings,
  onResetVisuals
}) {
  const esc = (label) => escapeMenuLabel(label, isWin);
  const gtaThemes = catalog.filter((item) => item.category === 'gta6');
  const studioThemes = catalog.filter((item) => item.category === 'studio');
  const aestheticThemes = catalog.filter(
    (item) => item.category !== 'gta6' && item.category !== 'studio'
  );

  const items = [
    {
      label: esc(t.customizeStudio),
      click: () => onOpenCustomizer()
    }
  ];

  if (settings.themeId === 'custom') {
    items.push({ type: 'separator' });
    items.push({
      label: esc(t.theme_custom || 'Custom'),
      type: 'radio',
      checked: true,
      enabled: false
    });
  }

  const pushSection = (headerLabel, list) => {
    if (list.length === 0) return;
    items.push({ type: 'separator' });
    items.push({ label: esc(headerLabel), enabled: false });
    for (const theme of list) {
      items.push({
        label: esc(getThemeDisplayName(theme, t)),
        type: 'radio',
        checked: settings.themeId === theme.id,
        click: () => onApplyTheme(theme.id)
      });
    }
  };

  pushSection(t.themeGtaSection, gtaThemes);
  pushSection(t.themeStudioSection, studioThemes);
  pushSection(t.themeAestheticSection, aestheticThemes);

  if (Array.isArray(settings.userPresets) && settings.userPresets.length > 0) {
    items.push({ type: 'separator' });
    items.push({
      label: esc(t.presetsMenu),
      submenu: settings.userPresets.map((preset) => ({
        label: esc(preset.name),
        click: () => {
          const cleanConfig = sanitizePresetConfig ? sanitizePresetConfig(preset.config) : preset.config;
          if (cleanConfig && Object.keys(cleanConfig).length > 0) {
            onApplyPreset(cleanConfig);
          }
        }
      }))
    });
  }

  items.push({ type: 'separator' });
  items.push({
    label: esc(t.progressRing),
    type: 'checkbox',
    checked: settings.showProgressRing,
    click: (item) => onUpdateSettings({ showProgressRing: item.checked })
  });
  items.push({
    label: esc(t.miniControls),
    type: 'checkbox',
    checked: settings.showMiniControls,
    click: (item) => onUpdateSettings({ showMiniControls: item.checked })
  });
  items.push({
    label: esc(t.particlesToggle),
    type: 'checkbox',
    checked: settings.showVinylParticles,
    click: (item) => onUpdateSettings({ showVinylParticles: item.checked })
  });
  items.push({
    label: esc(t.resetVisuals),
    click: () => onResetVisuals()
  });

  return items;
}

function buildLayerSubmenu({
  t,
  settings,
  latestLayerState,
  activeTargetHwnd,
  isWin = process.platform === 'win32',
  onSetLayerMode,
  onLockBehindLayer,
  onToggleLockPageTitle
}) {
  const esc = (label) => escapeMenuLabel(label, isWin);
  const windows = Array.isArray(latestLayerState.windows) ? latestLayerState.windows : [];

  const items = [
    {
      label: esc(t.layerTop),
      type: 'radio',
      checked: settings.layerMode === 'top',
      click: () => onSetLayerMode('top')
    }
  ];

  if (isWin) {
    items.push({
      label: esc(t.layerLockBehind),
      type: 'radio',
      checked: settings.layerMode === 'window',
      click: () => {
        void onLockBehindLayer();
      }
    });
  }

  items.push({
    label: esc(t.layerWallpaper),
    type: 'radio',
    checked: settings.layerMode === 'wallpaper',
    click: () => onSetLayerMode('wallpaper')
  });

  if (isWin) {
    items.push({ type: 'separator' });
    items.push({
      label: esc(t.lockBrowserTab),
      type: 'checkbox',
      checked: settings.lockPageTitle,
      click: (item) => onToggleLockPageTitle(item.checked)
    });

    if (windows.length > 0) {
      items.push({ type: 'separator' });
      items.push({ label: esc(t.chooseTargetWindow), enabled: false });
      for (const win of windows.slice(0, 10)) {
        if (!win || typeof win !== 'object') continue;
        const isSelected = settings.layerMode === 'window' && activeTargetHwnd === win.hwnd;
        const rawWinTitle = win.title != null ? String(win.title) : '';
        const displayWinTitle = rawWinTitle.trim() ? rawWinTitle : String(t.toastWindowFallback || '');
        items.push({
          label: esc(displayWinTitle.slice(0, 44)),
          type: 'radio',
          checked: isSelected,
          click: () => onSetLayerMode('window', win.hwnd, rawWinTitle)
        });
      }
    }
  }

  return items;
}

function buildContextMenuTemplate({
  mediaMeta,
  latestMediaState,
  settings,
  t,
  isWin = process.platform === 'win32',
  languages,
  catalog,
  getThemeDisplayName,
  sanitizePresetConfig,
  latestLayerState,
  activeTargetHwnd,
  onSendCommand,
  onOpenCustomizer,
  onApplyTheme,
  onApplyPreset,
  onUpdateSettings,
  onResetVisuals,
  onSetLayerMode,
  onLockBehindLayer,
  onToggleLockPageTitle,
  onSetPreferredSession,
  onPickVideoFile,
  onResizeWidget,
  onChangeLanguage,
  onTriggerShareCard,
  onCenterWidget,
  onQuit
}) {
  const esc = (label) => escapeMenuLabel(label, isWin);
  const hasMediaMeta = mediaMeta && typeof mediaMeta === 'object' && Object.keys(mediaMeta).length > 0;
  const meta = hasMediaMeta
    ? mediaMeta
    : (latestMediaState && typeof latestMediaState === 'object' ? latestMediaState : {});
  const safeTitle = meta.title != null ? String(meta.title) : '';
  const safeArtist = meta.artist != null ? String(meta.artist) : '';
  const titleText = safeTitle ? `${safeTitle}${safeArtist ? ' — ' + safeArtist : ''}` : String(t.noMedia || '');
  const sessions = Array.isArray(meta.sessions) ? meta.sessions : [];

  const sessionSubmenu = [
    {
      label: esc(t.autoSource),
      type: 'radio',
      checked: !settings.preferredAppId,
      click: () => onSetPreferredSession(null)
    }
  ];

  if (sessions.length > 0) {
    sessionSubmenu.push({ type: 'separator' });
    for (const sess of sessions) {
      if (!sess || typeof sess !== 'object') continue;
      const shortApp = String(sess.appId || 'App').replace(/\.exe$/i, '');
      const sessTitle = sess.title != null ? String(sess.title) : '';
      const rawLabel = sessTitle ? `${shortApp}: ${sessTitle.slice(0, 32)}` : shortApp;
      sessionSubmenu.push({
        label: esc(rawLabel),
        type: 'radio',
        checked: settings.preferredAppId === sess.appId,
        click: () => onSetPreferredSession(sess.appId)
      });
    }
  }

  return [
    { label: esc(titleText.slice(0, 48)), enabled: false },
    { type: 'separator' },
    {
      label: esc(meta.status === 'Playing' ? t.pause : t.play),
      click: () => onSendCommand({ cmd: 'toggle' })
    },
    { label: esc(t.nextTrack), click: () => onSendCommand({ cmd: 'next' }) },
    { label: esc(t.prevTrack), click: () => onSendCommand({ cmd: 'prev' }) },
    { type: 'separator' },
    {
      label: esc(t.customizeStudio),
      accelerator: 'CmdOrCtrl+,',
      click: () => onOpenCustomizer()
    },
    {
      label: esc(t.themeMenu),
      submenu: buildThemeSubmenu({
        t,
        settings,
        catalog,
        isWin,
        getThemeDisplayName,
        sanitizePresetConfig,
        onOpenCustomizer,
        onApplyTheme,
        onApplyPreset,
        onUpdateSettings,
        onResetVisuals
      })
    },
    {
      label: esc(t.layerMenu),
      submenu: buildLayerSubmenu({
        t,
        settings,
        latestLayerState,
        activeTargetHwnd,
        isWin,
        onSetLayerMode,
        onLockBehindLayer,
        onToggleLockPageTitle
      })
    },
    {
      label: esc(t.vinylStyle),
      submenu: [
        {
          label: esc(t.artPicture),
          type: 'radio',
          checked: settings.artMode === 'picture',
          click: () => onUpdateSettings({ artMode: 'picture' })
        },
        {
          label: esc(t.artBlend),
          type: 'radio',
          checked: settings.artMode === 'blend',
          click: () => onUpdateSettings({ artMode: 'blend' })
        },
        {
          label: esc(t.artClassic),
          type: 'radio',
          checked: settings.artMode === 'classic',
          click: () => onUpdateSettings({ artMode: 'classic' })
        }
      ]
    },
    {
      label: esc(t.showTonearm),
      type: 'checkbox',
      checked: settings.showTonearm,
      click: (item) => onUpdateSettings({ showTonearm: item.checked })
    },
    {
      label: esc(t.notifyTrackChange),
      type: 'checkbox',
      checked: settings.showTrackToast,
      click: (item) => onUpdateSettings({ showTrackToast: item.checked })
    },
    {
      label: esc(t.crackleMenu),
      submenu: [
        {
          label: esc(t.crackleOff),
          type: 'radio',
          checked: settings.crackleLevel === 0,
          click: () => onUpdateSettings({ crackleLevel: 0 })
        },
        {
          label: esc(t.crackleSubtle),
          type: 'radio',
          checked: settings.crackleLevel > 0 && settings.crackleLevel <= 0.22,
          click: () => onUpdateSettings({ crackleLevel: 0.15 })
        },
        {
          label: esc(t.crackleVintage),
          type: 'radio',
          checked: settings.crackleLevel > 0.22,
          click: () => onUpdateSettings({ crackleLevel: 0.38 })
        }
      ]
    },
    {
      label: esc(t.scratchMenu),
      submenu: [
        {
          label: esc(t.scratchPrecise),
          type: 'radio',
          checked: settings.scratchSensitivity <= 8,
          click: () => onUpdateSettings({ scratchSensitivity: 6.0 })
        },
        {
          label: esc(t.scratchBalanced),
          type: 'radio',
          checked: settings.scratchSensitivity > 8 && settings.scratchSensitivity <= 18,
          click: () => onUpdateSettings({ scratchSensitivity: 12.0 })
        },
        {
          label: esc(t.scratchFast),
          type: 'radio',
          checked: settings.scratchSensitivity > 18,
          click: () => onUpdateSettings({ scratchSensitivity: 24.0 })
        }
      ]
    },
    { type: 'separator' },
    {
      label: esc(t.videoMenu),
      submenu: [
        {
          label: esc(t.chooseVideo),
          click: () => {
            void onPickVideoFile();
          }
        },
        {
          label: esc(t.rotateVideo),
          type: 'checkbox',
          checked: settings.videoRotate,
          enabled: Boolean(settings.videoPath),
          click: (item) => onUpdateSettings({ videoRotate: item.checked })
        },
        {
          label: esc(t.removeVideo),
          enabled: Boolean(settings.videoPath),
          click: () => onUpdateSettings({ videoPath: null })
        }
      ]
    },
    {
      label: esc(t.mediaSourceMenu),
      submenu: sessionSubmenu
    },
    { type: 'separator' },
    {
      label: esc(t.sizeMenu),
      submenu: [
        {
          label: esc(t.sizeCompact),
          type: 'radio',
          checked: settings.size <= 260,
          click: () => onResizeWidget(240)
        },
        {
          label: esc(t.sizeDefault),
          type: 'radio',
          checked: settings.size > 260 && settings.size <= 380,
          click: () => onResizeWidget(340)
        },
        {
          label: esc(t.sizeLarge),
          type: 'radio',
          checked: settings.size > 380 && settings.size <= 500,
          click: () => onResizeWidget(460)
        },
        {
          label: esc(t.sizeGiant),
          type: 'radio',
          checked: settings.size > 500,
          click: () => onResizeWidget(560)
        }
      ]
    },
    {
      label: esc(t.languageMenu),
      submenu: buildLanguageSubmenu({
        languages,
        currentLang: settings.language,
        isWin,
        onChangeLanguage
      })
    },
    {
      label: esc(t.lockPosSize),
      type: 'checkbox',
      checked: settings.pinned,
      click: (item) => onUpdateSettings({ pinned: item.checked })
    },
    {
      label: esc(t.passThrough),
      type: 'checkbox',
      checked: settings.clickThroughLock,
      click: (item) => onUpdateSettings({ clickThroughLock: item.checked })
    },
    {
      label: esc(t.obsCleanMode || 'OBS / Streamer Mode'),
      type: 'checkbox',
      checked: Boolean(settings.obsCleanMode),
      click: (item) => onUpdateSettings({ obsCleanMode: item.checked })
    },
    {
      label: esc(t.shareCard || 'Export Share Card PNG…'),
      accelerator: 'CmdOrCtrl+Shift+S',
      click: () => {
        if (typeof onTriggerShareCard === 'function') {
          onTriggerShareCard();
        }
      }
    },
    {
      label: esc(t.centerScreen),
      click: () => onCenterWidget()
    },
    { type: 'separator' },
    {
      label: esc(t.quit),
      click: () => onQuit()
    }
  ];
}

function buildContextMenu(options) {
  const template = buildContextMenuTemplate(options);
  return options.Menu ? options.Menu.buildFromTemplate(template) : template;
}

function buildTrayMenuTemplate({
  isVisible,
  settings,
  t,
  isWin = process.platform === 'win32',
  languages,
  catalog,
  getThemeDisplayName,
  sanitizePresetConfig,
  latestLayerState,
  activeTargetHwnd,
  onToggleVisibility,
  onOpenCustomizer,
  onApplyTheme,
  onApplyPreset,
  onUpdateSettings,
  onResetVisuals,
  onSetLayerMode,
  onLockBehindLayer,
  onToggleLockPageTitle,
  onChangeLanguage,
  onTriggerShareCard,
  onCenterWidget,
  onQuit
}) {
  const esc = (label) => escapeMenuLabel(label, isWin);

  return [
    {
      label: esc(isVisible ? t.hideVinyl : t.showVinyl),
      click: () => onToggleVisibility()
    },
    { type: 'separator' },
    {
      label: esc(t.themeMenu),
      submenu: buildThemeSubmenu({
        t,
        settings,
        catalog,
        isWin,
        getThemeDisplayName,
        sanitizePresetConfig,
        onOpenCustomizer,
        onApplyTheme,
        onApplyPreset,
        onUpdateSettings,
        onResetVisuals
      })
    },
    {
      label: esc(t.layerMenu),
      submenu: buildLayerSubmenu({
        t,
        settings,
        latestLayerState,
        activeTargetHwnd,
        isWin,
        onSetLayerMode,
        onLockBehindLayer,
        onToggleLockPageTitle
      })
    },
    {
      label: esc(t.languageMenu),
      submenu: buildLanguageSubmenu({
        languages,
        currentLang: settings.language,
        isWin,
        onChangeLanguage
      })
    },
    {
      label: esc(t.lockPosSize),
      type: 'checkbox',
      checked: settings.pinned,
      click: (item) => onUpdateSettings({ pinned: item.checked })
    },
    {
      label: esc(t.passThrough),
      type: 'checkbox',
      checked: settings.clickThroughLock,
      click: (item) => onUpdateSettings({ clickThroughLock: item.checked })
    },
    {
      label: esc(t.obsCleanMode || 'OBS / Streamer Mode'),
      type: 'checkbox',
      checked: Boolean(settings.obsCleanMode),
      click: (item) => onUpdateSettings({ obsCleanMode: item.checked })
    },
    {
      label: esc(t.shareCard || 'Export Share Card PNG…'),
      click: () => {
        if (typeof onTriggerShareCard === 'function') {
          onTriggerShareCard();
        }
      }
    },
    {
      label: esc(t.centerScreen),
      click: () => onCenterWidget()
    },
    { type: 'separator' },
    { label: esc(t.quit), click: () => onQuit() }
  ];
}

function buildTrayMenu(options) {
  const template = buildTrayMenuTemplate(options);
  return options.Menu ? options.Menu.buildFromTemplate(template) : template;
}

module.exports = {
  escapeMenuLabel,
  buildLanguageSubmenu,
  buildThemeSubmenu,
  buildLayerSubmenu,
  buildContextMenuTemplate,
  buildContextMenu,
  buildTrayMenuTemplate,
  buildTrayMenu
};
