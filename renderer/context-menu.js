(() => {
  'use strict';

  const DEFAULT_ACCENT = '#ff2e93';
  const DEFAULT_SECONDARY = '#ff8c42';
  const HOVER_SWITCH_DELAY_MS = 70;
  const MAX_STAGE_CONTENT_HEIGHT = 460;
  const STAGE_PAD_PX = 10;

  const stage = document.getElementById('ctx-stage');
  const mainPanel = document.getElementById('ctx-menu-main');
  const api = window.contextMenuAPI;

  if (!stage || !mainPanel || !api) {
    return;
  }

  let currentDirection = 'right';
  let lastWidth = 0;
  let lastHeight = 0;
  let resizeRafId = 0;
  let hoverTimerId = 0;

  /** @type {Array<{ panel: HTMLElement, triggerEl: HTMLElement, parentDepth: number }>} */
  const submenuStack = [];
  /** @type {WeakMap<HTMLElement, { item: object, index: number }>} */
  const elementMeta = new WeakMap();

  function parseHexColor(value, fallback) {
    if (typeof value !== 'string') {
      return null;
    }
    const trimmed = value.trim();
    const shortMatch = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
    if (shortMatch) {
      const s = shortMatch[1];
      const r = parseInt(s[0] + s[0], 16);
      const g = parseInt(s[1] + s[1], 16);
      const b = parseInt(s[2] + s[2], 16);
      return { hex: `#${s[0]}${s[0]}${s[1]}${s[1]}${s[2]}${s[2]}`.toLowerCase(), rgb: `${r}, ${g}, ${b}` };
    }
    const fullMatch = /^#([0-9a-fA-F]{6})$/.exec(trimmed);
    if (fullMatch) {
      const h = fullMatch[1];
      const r = parseInt(h.slice(0, 2), 16);
      const g = parseInt(h.slice(2, 4), 16);
      const b = parseInt(h.slice(4, 6), 16);
      return { hex: `#${h.toLowerCase()}`, rgb: `${r}, ${g}, ${b}` };
    }
    return fallback ? parseHexColor(fallback, null) : null;
  }

  function applyThemeColors(accent, secondary) {
    const rootStyle = document.documentElement.style;
    const primaryColor = parseHexColor(accent, DEFAULT_ACCENT);
    const secondaryColor = parseHexColor(secondary, DEFAULT_SECONDARY);

    if (primaryColor) {
      rootStyle.setProperty('--menu-accent', primaryColor.hex);
      rootStyle.setProperty('--menu-accent-rgb', primaryColor.rgb);
    }
    if (secondaryColor) {
      rootStyle.setProperty('--menu-secondary', secondaryColor.hex);
      rootStyle.setProperty('--menu-secondary-rgb', secondaryColor.rgb);
    }
  }

  function clearHoverTimer() {
    if (hoverTimerId) {
      window.clearTimeout(hoverTimerId);
      hoverTimerId = 0;
    }
  }

  function scheduleResize(force = false) {
    if (resizeRafId) {
      window.cancelAnimationFrame(resizeRafId);
    }
    resizeRafId = window.requestAnimationFrame(() => {
      resizeRafId = 0;
      const rect = stage.getBoundingClientRect();
      const width = Math.ceil(Math.max(rect.width, stage.scrollWidth));
      const height = Math.ceil(Math.max(rect.height, stage.scrollHeight));
      if (width <= 0 || height <= 0) {
        return;
      }
      if (!force && width === lastWidth && height === lastHeight) {
        return;
      }
      lastWidth = width;
      lastHeight = height;
      api.resize(width, height);
    });
  }

  function closeSubmenusFrom(depth) {
    let changed = false;
    while (submenuStack.length > depth) {
      const entry = submenuStack.pop();
      if (entry.triggerEl) {
        entry.triggerEl.classList.remove('is-open');
        entry.triggerEl.setAttribute('aria-expanded', 'false');
      }
      if (entry.panel && entry.panel.parentNode === stage) {
        stage.removeChild(entry.panel);
      }
      changed = true;
    }
    return changed;
  }

  function positionSubmenuPanel(subPanel, triggerEl) {
    const triggerRect = triggerEl.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const rawTop = triggerRect.top - stageRect.top - STAGE_PAD_PX - 6;
    const panelHeight = Math.ceil(subPanel.getBoundingClientRect().height || subPanel.offsetHeight);
    const maxTop = Math.max(0, MAX_STAGE_CONTENT_HEIGHT - panelHeight);
    const clampedTop = Math.max(0, Math.min(Math.round(rawTop), maxTop));
    subPanel.style.marginTop = `${clampedTop}px`;
  }

  function hasSelectableIndicators(items) {
    for (let i = 0; i < items.length; i += 1) {
      const type = items[i] && items[i].type;
      if (type === 'checkbox' || type === 'radio') {
        return true;
      }
    }
    return false;
  }

  function isSubmenuItem(item) {
    if (!item) {
      return false;
    }
    return item.type === 'submenu' || (Array.isArray(item.submenu) && item.submenu.length > 0);
  }

  function clearPanelFocus(panel) {
    const focused = panel.querySelectorAll('.ctx-item.is-focused');
    for (let i = 0; i < focused.length; i += 1) {
      focused[i].classList.remove('is-focused');
    }
  }

  function openSubmenuFor(item, triggerEl, depth) {
    const alreadyOpen = submenuStack[depth];
    if (alreadyOpen && alreadyOpen.triggerEl === triggerEl) {
      return;
    }

    closeSubmenusFrom(depth);

    const subItems = Array.isArray(item.submenu) ? item.submenu : [];
    if (subItems.length === 0) {
      scheduleResize();
      return;
    }

    const subPanel = document.createElement('div');
    subPanel.className = 'ctx-panel ctx-panel-sub';
    subPanel.setAttribute('role', 'menu');
    subPanel.setAttribute('aria-label', item.label == null ? 'Submenu' : String(item.label));
    subPanel.dataset.depth = String(depth + 1);

    populatePanel(subPanel, subItems, depth + 1);
    subPanel.addEventListener('pointerenter', () => {
      clearHoverTimer();
    });
    stage.appendChild(subPanel);

    triggerEl.classList.add('is-open');
    triggerEl.setAttribute('aria-expanded', 'true');

    submenuStack.push({ panel: subPanel, triggerEl, parentDepth: depth });
    positionSubmenuPanel(subPanel, triggerEl);
    scheduleResize();
  }

  function createMenuRow(item, panel, depth, useIndicators, index) {
    const type = typeof item.type === 'string' ? item.type : 'normal';

    if (type === 'separator') {
      const sep = document.createElement('div');
      sep.className = 'ctx-separator';
      sep.setAttribute('role', 'separator');
      return sep;
    }

    if (type === 'header') {
      const header = document.createElement('div');
      header.className = 'ctx-header';
      header.setAttribute('role', 'presentation');
      header.textContent = item.label == null ? '' : String(item.label);
      return header;
    }

    const enabled = item.enabled !== false;
    const isSubmenu = isSubmenuItem(item);
    const hasSubItems = Array.isArray(item.submenu) && item.submenu.length > 0;
    const isCheck = type === 'checkbox';
    const isRadio = type === 'radio';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ctx-item';
    btn.dataset.type = isSubmenu ? 'submenu' : type;

    if (isCheck) {
      btn.setAttribute('role', 'menuitemcheckbox');
      btn.setAttribute('aria-checked', item.checked ? 'true' : 'false');
    } else if (isRadio) {
      btn.setAttribute('role', 'menuitemradio');
      btn.setAttribute('aria-checked', item.checked ? 'true' : 'false');
    } else {
      btn.setAttribute('role', 'menuitem');
    }

    if (item.checked && (isCheck || isRadio)) {
      btn.classList.add('is-checked');
    }

    if (!enabled) {
      btn.classList.add('is-disabled');
      btn.setAttribute('aria-disabled', 'true');
      btn.disabled = true;
    }

    if (isSubmenu) {
      btn.setAttribute('aria-haspopup', 'menu');
      btn.setAttribute('aria-expanded', 'false');
    }

    if (useIndicators) {
      const indicator = document.createElement('span');
      indicator.className = 'ctx-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      btn.appendChild(indicator);
    }

    const copy = document.createElement('span');
    copy.className = 'ctx-copy';

    const label = document.createElement('span');
    label.className = 'ctx-label';
    label.textContent = item.label == null ? '' : String(item.label);
    copy.appendChild(label);

    if (item.sublabel != null && String(item.sublabel).length > 0) {
      const sublabel = document.createElement('span');
      sublabel.className = 'ctx-sublabel';
      sublabel.textContent = String(item.sublabel);
      copy.appendChild(sublabel);
    }

    btn.appendChild(copy);

    if (!isSubmenu && item.accelerator != null && String(item.accelerator).length > 0) {
      const accel = document.createElement('span');
      accel.className = 'ctx-accel';
      accel.textContent = String(item.accelerator);
      btn.appendChild(accel);
    }

    if (isSubmenu) {
      const chevron = document.createElement('span');
      chevron.className = 'ctx-chevron';
      chevron.setAttribute('aria-hidden', 'true');
      btn.appendChild(chevron);
    }

    elementMeta.set(btn, { item, index });

    if (enabled) {
      btn.addEventListener('pointerenter', () => {
        clearPanelFocus(panel);
        clearHoverTimer();

        if (isSubmenu && hasSubItems) {
          if (submenuStack[depth] && submenuStack[depth].triggerEl === btn) {
            return;
          }
          hoverTimerId = window.setTimeout(() => {
            hoverTimerId = 0;
            openSubmenuFor(item, btn, depth);
          }, HOVER_SWITCH_DELAY_MS);
        } else if (submenuStack.length > depth) {
          hoverTimerId = window.setTimeout(() => {
            hoverTimerId = 0;
            if (closeSubmenusFrom(depth)) {
              scheduleResize();
            }
          }, HOVER_SWITCH_DELAY_MS);
        }
      });

      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        clearHoverTimer();

        if (isSubmenu) {
          if (hasSubItems) {
            openSubmenuFor(item, btn, depth);
          }
          return;
        }

        if (item.id !== undefined && item.id !== null) {
          api.selectItem(item.id);
        }
      });
    }

    return btn;
  }

  function populatePanel(panel, items, depth) {
    while (panel.firstChild) {
      panel.removeChild(panel.firstChild);
    }

    const list = Array.isArray(items) ? items : [];
    const useIndicators = hasSelectableIndicators(list);
    panel.classList.toggle('has-indicators', useIndicators);

    for (let i = 0; i < list.length; i += 1) {
      const item = list[i];
      if (!item || typeof item !== 'object') {
        continue;
      }
      panel.appendChild(createMenuRow(item, panel, depth, useIndicators, i));
    }
  }

  function getActivePanel() {
    if (submenuStack.length > 0) {
      return submenuStack[submenuStack.length - 1].panel;
    }
    return mainPanel;
  }

  function getInteractiveItems(panel) {
    return Array.from(panel.querySelectorAll('.ctx-item:not(.is-disabled)'));
  }

  function moveFocus(panel, delta) {
    const items = getInteractiveItems(panel);
    if (items.length === 0) {
      return;
    }
    const currentIndex = items.findIndex((el) => el.classList.contains('is-focused'));
    const nextIndex = currentIndex === -1
      ? (delta >= 0 ? 0 : items.length - 1)
      : (currentIndex + delta + items.length) % items.length;

    clearPanelFocus(panel);
    const target = items[nextIndex];
    target.classList.add('is-focused');
    target.scrollIntoView({ block: 'nearest' });
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      clearHoverTimer();
      api.close();
      return;
    }

    const activePanel = getActivePanel();
    const depth = submenuStack.length;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocus(activePanel, 1);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveFocus(activePanel, -1);
      return;
    }

    const openKey = currentDirection === 'left' ? 'ArrowLeft' : 'ArrowRight';
    const closeKey = currentDirection === 'left' ? 'ArrowRight' : 'ArrowLeft';

    if (event.key === openKey) {
      const focused = activePanel.querySelector('.ctx-item.is-focused:not(.is-disabled)');
      if (!focused) {
        return;
      }
      const meta = elementMeta.get(focused);
      if (meta && isSubmenuItem(meta.item) && Array.isArray(meta.item.submenu) && meta.item.submenu.length > 0) {
        event.preventDefault();
        openSubmenuFor(meta.item, focused, depth);
        const newPanel = getActivePanel();
        if (newPanel !== activePanel) {
          moveFocus(newPanel, 1);
        }
      }
      return;
    }

    if (event.key === closeKey && submenuStack.length > 0) {
      event.preventDefault();
      const entry = submenuStack[submenuStack.length - 1];
      if (closeSubmenusFrom(submenuStack.length - 1)) {
        scheduleResize();
      }
      if (entry && entry.triggerEl) {
        const parentPanel = getActivePanel();
        clearPanelFocus(parentPanel);
        entry.triggerEl.classList.add('is-focused');
      }
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      const focused = activePanel.querySelector('.ctx-item.is-focused:not(.is-disabled)');
      if (focused) {
        event.preventDefault();
        focused.click();
      }
    }
  }

  function renderMenu(payload) {
    const data = payload && typeof payload === 'object' ? payload : {};
    clearHoverTimer();
    closeSubmenusFrom(0);

    currentDirection = data.direction === 'left' ? 'left' : 'right';
    stage.dataset.direction = currentDirection;

    applyThemeColors(data.accent, data.secondary);

    mainPanel.scrollTop = 0;
    populatePanel(mainPanel, data.items, 0);

    lastWidth = 0;
    lastHeight = 0;
    scheduleResize(true);
  }

  stage.addEventListener('pointerleave', () => {
    clearHoverTimer();
  });

  document.addEventListener('keydown', handleKeyDown);

  document.addEventListener('pointerdown', (event) => {
    if (!(event.target instanceof Element) || !event.target.closest('.ctx-panel')) {
      clearHoverTimer();
      api.close();
    }
  });

  const unsubscribeRender = api.onRender(renderMenu);

  window.addEventListener('beforeunload', () => {
    clearHoverTimer();
    if (resizeRafId) {
      window.cancelAnimationFrame(resizeRafId);
      resizeRafId = 0;
    }
    if (typeof unsubscribeRender === 'function') {
      unsubscribeRender();
    }
  });
})();
