(() => {
  const ROOT_ID = 'youtube-post-scheduler-floating-root';
  const OPEN_MESSAGE = 'YPT_OPEN_FLOATING_PANEL';
  const TOGGLE_MESSAGE = 'YPT_TOGGLE_FLOATING_PANEL';
  const PANEL_STATE_KEY = 'floatingPanelOpen';
  const GEOMETRY_KEY = 'floatingPanelGeometry';
  const LOCK_KEY = 'floatingPanelUnlocked';
  const THEME_KEY = 'youtubeTheme';
  const DEFAULT_GEOMETRY = {
    width: 420,
    height: 720,
    right: 24,
    top: 128
  };

  if (window.__youtubePostSchedulerFloatingPanelLoaded) {
    window.dispatchEvent(new Event('ypt-floating-panel-refresh'));
    return;
  }

  window.__youtubePostSchedulerFloatingPanelLoaded = true;

  let root;
  let shell;
  let launcher;
  let panel;
  let iframe;
  let closeButton;
  let lockButton;
  let currentChannelUrl = '';
  let isEligible = false;
  let isOpen = false;
  let isUnlocked = false;
  let currentTheme = 'dark';
  let geometry = { ...DEFAULT_GEOMETRY };
  let saveGeometryTimer;
  let closeAnimationTimer;

  function normalizePath(pathname) {
    return pathname.replace(/\/+$/, '');
  }

  function getChannelPath(channelUrl) {
    if (!channelUrl) return '';

    try {
      return normalizePath(new URL(channelUrl).pathname);
    } catch (error) {
      return '';
    }
  }

  function isCurrentChannelPostsPage() {
    const channelPath = getChannelPath(currentChannelUrl);
    if (!channelPath) return false;

    return window.location.hostname === 'www.youtube.com' &&
      normalizePath(window.location.pathname) === `${channelPath}/posts`;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function clampGeometry(nextGeometry) {
    const minWidth = Math.min(300, Math.max(260, window.innerWidth - 24));
    const minHeight = Math.min(340, Math.max(280, window.innerHeight - 24));
    const maxWidth = Math.max(minWidth, window.innerWidth - 16);
    const maxHeight = Math.max(minHeight, window.innerHeight - 16);
    const width = clamp(nextGeometry.width, minWidth, maxWidth);
    const height = clamp(nextGeometry.height, minHeight, maxHeight);
    const top = clamp(nextGeometry.top, 8, Math.max(8, window.innerHeight - height - 8));
    const left = nextGeometry.left ?? (window.innerWidth - width - (nextGeometry.right ?? DEFAULT_GEOMETRY.right));
    const clampedLeft = clamp(left, 8, Math.max(8, window.innerWidth - width - 8));

    return {
      width,
      height,
      top,
      left: clampedLeft
    };
  }

  function clampResizeGeometry(nextGeometry, direction) {
    const minWidth = Math.min(300, Math.max(260, window.innerWidth - 24));
    const minHeight = Math.min(340, Math.max(280, window.innerHeight - 24));
    const maxWidth = Math.max(minWidth, window.innerWidth - 16);
    const maxHeight = Math.max(minHeight, window.innerHeight - 16);
    let { left, top, width, height } = nextGeometry;

    if (direction.includes('e')) {
      width = clamp(width, minWidth, Math.min(maxWidth, window.innerWidth - left - 8));
    }

    if (direction.includes('s')) {
      height = clamp(height, minHeight, Math.min(maxHeight, window.innerHeight - top - 8));
    }

    if (direction.includes('w')) {
      const right = nextGeometry.left + nextGeometry.width;
      width = clamp(width, minWidth, Math.min(maxWidth, right - 8));
      left = clamp(right - width, 8, right - minWidth);
    }

    if (direction.includes('n')) {
      const bottom = nextGeometry.top + nextGeometry.height;
      height = clamp(height, minHeight, Math.min(maxHeight, bottom - 8));
      top = clamp(bottom - height, 8, bottom - minHeight);
    }

    return clampGeometry({ left, top, width, height });
  }

  function applyGeometry() {
    const nextGeometry = clampGeometry(geometry);
    geometry = nextGeometry;

    panel.style.width = `${nextGeometry.width}px`;
    panel.style.height = `${nextGeometry.height}px`;
    panel.style.top = `${nextGeometry.top}px`;
    panel.style.left = `${nextGeometry.left}px`;
  }

  function persistGeometrySoon() {
    clearTimeout(saveGeometryTimer);
    saveGeometryTimer = setTimeout(() => {
      chrome.storage.local.set({ [GEOMETRY_KEY]: geometry });
    }, 180);
  }

  function persistGeometryNow() {
    clearTimeout(saveGeometryTimer);
    chrome.storage.local.set({ [GEOMETRY_KEY]: geometry });
  }

  function detectYouTubeTheme() {
    const app = document.querySelector('ytd-app');
    const html = document.documentElement;
    const body = document.body;
    const appStyle = app ? getComputedStyle(app) : null;
    const htmlStyle = getComputedStyle(html);
    const bodyStyle = getComputedStyle(body);
    const ytBackground =
      appStyle?.getPropertyValue('--yt-spec-base-background').trim() ||
      appStyle?.getPropertyValue('--yt-spec-general-background-a').trim() ||
      bodyStyle.getPropertyValue('--yt-spec-base-background').trim() ||
      htmlStyle.backgroundColor ||
      bodyStyle.backgroundColor;
    const ytText =
      appStyle?.getPropertyValue('--yt-spec-text-primary').trim() ||
      bodyStyle.getPropertyValue('--yt-spec-text-primary').trim() ||
      bodyStyle.color;
    const hasDarkAttr = html.hasAttribute('dark') || body.hasAttribute('dark') || app?.hasAttribute('dark') || app?.hasAttribute('is-dark-theme');
    const explicitlyLight = html.getAttribute('dark') === 'false' || app?.getAttribute('dark') === 'false';

    function luminance(color) {
      const hex = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
      if (hex) {
        const value = hex[1].length === 3
          ? hex[1].split('').map((char) => char + char).join('')
          : hex[1];
        const r = parseInt(value.slice(0, 2), 16);
        const g = parseInt(value.slice(2, 4), 16);
        const b = parseInt(value.slice(4, 6), 16);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }

      const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
      if (!match) return hasDarkAttr ? 0 : 255;
      const [, r, g, b] = match.map(Number);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }

    if (explicitlyLight) return 'light';
    if (hasDarkAttr && luminance(ytBackground) < 170) return 'dark';
    if (luminance(ytBackground) > 170 || luminance(ytText) < 90) return 'light';
    return 'dark';
  }

  function syncTheme() {
    const nextTheme = detectYouTubeTheme();
    if (nextTheme === currentTheme) return;

    currentTheme = nextTheme;
    chrome.storage.local.set({ [THEME_KEY]: currentTheme });
    paintState();
  }

  function updateCloseTarget() {
    const panelRect = panel.getBoundingClientRect();
    const launcherRect = launcher.getBoundingClientRect();
    const panelCenterX = panelRect.left + panelRect.width / 2;
    const panelCenterY = panelRect.top + panelRect.height / 2;
    const launcherCenterX = launcherRect.left + launcherRect.width / 2;
    const launcherCenterY = launcherRect.top + launcherRect.height / 2;

    panel.style.setProperty('--close-x', `${launcherCenterX - panelCenterX}px`);
    panel.style.setProperty('--close-y', `${launcherCenterY - panelCenterY}px`);
  }

  function paintState(options = {}) {
    shell.dataset.eligible = String(isEligible);
    shell.dataset.open = String(isOpen);
    shell.dataset.closing = String(Boolean(options.closing));
    shell.dataset.unlocked = String(isUnlocked);
    shell.dataset.theme = currentTheme;
  }

  function setOpenState(nextOpen, options = {}) {
    if (!isEligible && nextOpen) return;

    isOpen = nextOpen;
    clearTimeout(closeAnimationTimer);

    if (isOpen) {
      applyGeometry();
      paintState();
      chrome.storage.local.set({ [PANEL_STATE_KEY]: true });
      persistGeometryNow();
      return;
    }

    if (options.instant) {
      paintState();
      chrome.storage.local.set({ [PANEL_STATE_KEY]: false });
      return;
    }

    updateCloseTarget();
    paintState({ closing: true });
    chrome.storage.local.set({ [PANEL_STATE_KEY]: false });
    closeAnimationTimer = window.setTimeout(() => {
      if (!isOpen) {
        paintState();
      }
    }, 360);
  }

  function setUnlocked(nextUnlocked) {
    isUnlocked = nextUnlocked;
    chrome.storage.local.set({ [LOCK_KEY]: isUnlocked });
    paintState();
    lockButton.setAttribute('aria-pressed', String(isUnlocked));
    lockButton.title = isUnlocked ? 'Paneli kilitle' : 'Paneli duzenle';
  }

  function syncVisibility() {
    isEligible = isCurrentChannelPostsPage();

    if (!isEligible) {
      setOpenState(false, { instant: true });
      return;
    }

    if (isOpen) {
      applyGeometry();
    }

    paintState();
  }

  function buildUi() {
    root = document.createElement('div');
    root.id = ROOT_ID;
    const shadow = root.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = `
      :host {
        all: initial;
        color-scheme: dark light;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      }

      .shell {
        position: static;
        --launcher-bg: rgba(16, 16, 16, 0.82);
        --launcher-border: rgba(255, 255, 255, 0.18);
        --panel-bg: rgba(10, 10, 10, 0.86);
        --panel-border: rgba(255, 255, 255, 0.14);
        --panel-shadow: 0 28px 80px rgba(0, 0, 0, 0.58), 0 0 0 1px rgba(255, 0, 0, 0.12);
        --bar-bg: rgba(10, 10, 10, 0.76);
        --bar-border: rgba(255, 255, 255, 0.1);
        --title: rgba(255, 255, 255, 0.84);
      }

      .shell[data-theme="light"] {
        --launcher-bg: rgba(255, 255, 255, 0.88);
        --launcher-border: rgba(20, 20, 20, 0.12);
        --panel-bg: rgba(255, 255, 255, 0.92);
        --panel-border: rgba(20, 20, 20, 0.12);
        --panel-shadow: 0 28px 80px rgba(0, 0, 0, 0.18), 0 0 0 1px rgba(255, 0, 0, 0.08);
        --bar-bg: rgba(255, 255, 255, 0.8);
        --bar-border: rgba(20, 20, 20, 0.1);
        --title: rgba(16, 16, 16, 0.84);
      }

      .shell[data-theme="light"] .launcher {
        box-shadow: 0 18px 42px rgba(0, 0, 0, 0.18), 0 0 0 1px rgba(255, 0, 0, 0.1);
      }

      .shell[data-theme="light"] .launcher:hover {
        box-shadow: 0 22px 48px rgba(0, 0, 0, 0.22), 0 0 0 1px rgba(255, 0, 0, 0.18);
      }

      .launcher {
        position: fixed;
        right: 28px;
        bottom: 28px;
        z-index: 2147483647;
        width: 66px;
        height: 66px;
        display: grid;
        place-items: center;
        border: 1px solid var(--launcher-border);
        border-radius: 999px;
        background: var(--launcher-bg);
        box-shadow: 0 18px 42px rgba(0, 0, 0, 0.42), 0 0 0 1px rgba(255, 0, 0, 0.08);
        backdrop-filter: blur(16px);
        cursor: pointer;
        opacity: 0;
        pointer-events: none;
        transform: translateY(16px) scale(0.92);
        transition: opacity 0.26s ease, transform 0.26s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.22s ease;
        animation: launcherFloat 3.2s ease-in-out infinite;
      }

      .shell[data-eligible="true"] .launcher {
        opacity: 1;
        pointer-events: auto;
        transform: translateY(0) scale(1);
      }

      .shell[data-open="true"] .launcher {
        opacity: 0;
        pointer-events: none;
        transform: translateY(12px) scale(0.82);
      }

      .launcher:hover {
        transform: translateY(-3px) scale(1.04);
        box-shadow: 0 22px 48px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 0, 0, 0.2);
      }

      .shell[data-eligible="true"] .launcher::after {
        content: "";
        position: absolute;
        inset: -8px;
        border-radius: inherit;
        background: radial-gradient(circle, rgba(255, 0, 0, 0.24), transparent 62%);
        opacity: 0.55;
        z-index: -1;
        animation: launcherPulse 2.4s ease-in-out infinite;
      }

      .launcher img {
        width: 40px;
        height: 40px;
        border-radius: 12px;
        pointer-events: none;
      }

      @keyframes launcherFloat {
        0%, 100% {
          margin-bottom: 0;
        }
        50% {
          margin-bottom: 5px;
        }
      }

      @keyframes launcherPulse {
        0%, 100% {
          opacity: 0.36;
          transform: scale(0.96);
        }
        50% {
          opacity: 0.7;
          transform: scale(1.05);
        }
      }

      .panel {
        position: fixed;
        z-index: 2147483646;
        min-width: 300px;
        min-height: 340px;
        overflow: hidden;
        border: 1px solid var(--panel-border);
        border-radius: 18px;
        background: var(--panel-bg);
        box-shadow: var(--panel-shadow);
        backdrop-filter: blur(20px);
        opacity: 0;
        pointer-events: none;
        transform-origin: calc(100% - 28px) calc(100% - 28px);
        transform: translateX(42px) scale(0.94);
        transition:
          opacity 0.34s ease,
          transform 0.38s cubic-bezier(0.16, 1, 0.3, 1),
          box-shadow 0.22s ease,
          border-color 0.22s ease;
      }

      .shell[data-open="true"] .panel {
        opacity: 1;
        pointer-events: auto;
        transform: translateX(0) scale(1);
      }

      .shell[data-closing="true"] .panel {
        opacity: 0;
        pointer-events: none;
        transform: translate(var(--close-x, 42px), var(--close-y, 90px)) scale(0.12);
      }

      .shell[data-unlocked="true"] .panel {
        border-color: rgba(255, 212, 92, 0.48);
        box-shadow: 0 30px 86px rgba(0, 0, 0, 0.62), 0 0 0 1px rgba(255, 212, 92, 0.22);
      }

      .bar {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 46px;
        z-index: 3;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 14px;
        border-bottom: 1px solid var(--bar-border);
        background: var(--bar-bg);
        backdrop-filter: blur(16px);
      }

      .shell[data-unlocked="true"] .bar {
        cursor: grab;
      }

      .shell[data-unlocked="true"] .bar:active {
        cursor: grabbing;
      }

      .traffic {
        display: flex;
        align-items: center;
        gap: 9px;
        height: 100%;
      }

      .control {
        width: 17px;
        height: 17px;
        display: grid;
        place-items: center;
        border: 0;
        border-radius: 999px;
        cursor: pointer;
        color: rgba(0, 0, 0, 0.64);
        padding: 0;
        line-height: 0;
        transition: transform 0.16s ease, filter 0.16s ease;
      }

      .control:hover {
        filter: brightness(1.1);
        transform: scale(1.08);
      }

      .control svg {
        width: 10px;
        height: 10px;
        display: block;
        opacity: 0.72;
        transition: opacity 0.16s ease;
      }

      .traffic:hover .control svg,
      .control:focus-visible svg,
      .shell[data-unlocked="true"] .lock-control svg {
        opacity: 1;
      }

      .close-control {
        background: #ff5f57;
      }

      .lock-control {
        background: #ffbd2e;
      }

      .title {
        min-width: 0;
        flex: 1;
        color: var(--title);
        font-size: 13px;
        font-weight: 700;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      iframe {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        top: 46px;
        width: 100%;
        height: calc(100% - 46px);
        border: 0;
        background: #0a0a0a;
      }

      .resize-handle {
        position: absolute;
        z-index: 4;
        display: none;
        pointer-events: auto;
      }

      .shell[data-unlocked="true"] .resize-handle {
        display: block;
      }

      .resize-n,
      .resize-s {
        left: 14px;
        right: 14px;
        height: 16px;
        cursor: ns-resize;
      }

      .resize-n {
        top: 0;
      }

      .resize-s {
        bottom: 0;
      }

      .resize-e,
      .resize-w {
        top: 14px;
        bottom: 14px;
        width: 16px;
        cursor: ew-resize;
      }

      .resize-e {
        right: 0;
      }

      .resize-w {
        left: 0;
      }

      .resize-ne,
      .resize-nw,
      .resize-se,
      .resize-sw {
        width: 26px;
        height: 26px;
      }

      .resize-ne {
        top: 0;
        right: 0;
        cursor: nesw-resize;
      }

      .resize-nw {
        top: 0;
        left: 0;
        cursor: nwse-resize;
      }

      .resize-se {
        right: 0;
        bottom: 0;
        cursor: nwse-resize;
      }

      .resize-sw {
        left: 0;
        bottom: 0;
        cursor: nesw-resize;
      }

      @media (max-width: 720px) {
        .launcher {
          right: 18px;
          bottom: 18px;
          width: 52px;
          height: 52px;
        }

        .panel {
          width: calc(100vw - 20px) !important;
          height: calc(100vh - 92px) !important;
          left: 10px !important;
          top: 72px !important;
        }
      }
    `;

    shell = document.createElement('div');
    shell.className = 'shell';
    currentTheme = detectYouTubeTheme();
    chrome.storage.local.set({ [THEME_KEY]: currentTheme });
    paintState();

    launcher = document.createElement('button');
    launcher.className = 'launcher';
    launcher.type = 'button';
    launcher.title = 'Gonderi takvimini ac';
    launcher.setAttribute('aria-label', 'Gonderi takvimini ac');
    launcher.innerHTML = `<img src="${chrome.runtime.getURL('icons/icon48.png')}" alt="">`;
    launcher.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
    });
    launcher.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      setOpenState(!isOpen);
    });

    panel = document.createElement('section');
    panel.className = 'panel';
    panel.setAttribute('aria-label', 'YouTube Gonderi Planlayici');

    const bar = document.createElement('div');
    bar.className = 'bar';

    const traffic = document.createElement('div');
    traffic.className = 'traffic';

    closeButton = document.createElement('button');
    closeButton.className = 'control close-control';
    closeButton.type = 'button';
    closeButton.title = 'Paneli kapat';
    closeButton.setAttribute('aria-label', 'Paneli kapat');
    closeButton.innerHTML = `<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2.2 2.2l5.6 5.6M7.8 2.2L2.2 7.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
    closeButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      setOpenState(false);
    });

    lockButton = document.createElement('button');
    lockButton.className = 'control lock-control';
    lockButton.type = 'button';
    lockButton.title = 'Paneli duzenle';
    lockButton.setAttribute('aria-label', 'Paneli duzenle');
    lockButton.innerHTML = `<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 5h6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`;
    lockButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      setUnlocked(!isUnlocked);
    });

    const title = document.createElement('div');
    title.className = 'title';
    title.textContent = 'Gonderi Takvimi';

    iframe = document.createElement('iframe');
    iframe.title = 'YouTube Gonderi Planlayici';
    iframe.src = chrome.runtime.getURL('sidepanel/sidepanel.html?floating=1');
    iframe.setAttribute('allow', 'clipboard-read; clipboard-write');

    traffic.append(closeButton, lockButton);
    bar.append(traffic, title);
    panel.append(bar, iframe);

    ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach((direction) => {
      const handle = document.createElement('div');
      handle.className = `resize-handle resize-${direction}`;
      handle.dataset.direction = direction;
      panel.appendChild(handle);
    });

    shell.append(launcher, panel);
    shadow.append(style, shell);
    document.documentElement.appendChild(root);

    attachDrag(bar);
    attachResize();
  }

  function attachDrag(bar) {
    let startX = 0;
    let startY = 0;
    let startLeft = 0;
    let startTop = 0;

    bar.addEventListener('pointerdown', (event) => {
      if (!isUnlocked || event.target.closest('button')) return;

      event.preventDefault();
      bar.setPointerCapture(event.pointerId);
      startX = event.clientX;
      startY = event.clientY;
      startLeft = geometry.left;
      startTop = geometry.top;
    });

    bar.addEventListener('pointermove', (event) => {
      if (!bar.hasPointerCapture(event.pointerId)) return;

      geometry = clampGeometry({
        ...geometry,
        left: startLeft + event.clientX - startX,
        top: startTop + event.clientY - startY
      });
      applyGeometry();
      persistGeometrySoon();
    });

    bar.addEventListener('pointerup', (event) => {
      if (bar.hasPointerCapture(event.pointerId)) {
        bar.releasePointerCapture(event.pointerId);
        persistGeometryNow();
      }
    });
  }

  function attachResize() {
    panel.addEventListener('pointerdown', (event) => {
      const handle = event.target.closest('.resize-handle');
      if (!isUnlocked || !handle) return;

      event.preventDefault();
      event.stopPropagation();

      const direction = handle.dataset.direction;
      const startX = event.clientX;
      const startY = event.clientY;
      const startGeometry = { ...geometry };

      function move(pointerEvent) {
        const dx = pointerEvent.clientX - startX;
        const dy = pointerEvent.clientY - startY;
        const next = { ...startGeometry };

        if (direction.includes('e')) next.width = startGeometry.width + dx;
        if (direction.includes('s')) next.height = startGeometry.height + dy;
        if (direction.includes('w')) {
          next.width = startGeometry.width - dx;
          next.left = startGeometry.left + dx;
        }
        if (direction.includes('n')) {
          next.height = startGeometry.height - dy;
          next.top = startGeometry.top + dy;
        }

        geometry = clampResizeGeometry(next, direction);
        applyGeometry();
        persistGeometrySoon();
      }

      function end() {
        window.removeEventListener('pointermove', move, true);
        window.removeEventListener('pointerup', end, true);
        window.removeEventListener('pointercancel', end, true);
        persistGeometryNow();
      }

      window.addEventListener('pointermove', move, true);
      window.addEventListener('pointerup', end, true);
      window.addEventListener('pointercancel', end, true);
    });
  }

  async function loadState() {
    const data = await chrome.storage.local.get([
      'channelUrl',
      PANEL_STATE_KEY,
      GEOMETRY_KEY,
      LOCK_KEY
    ]);

    currentChannelUrl = data.channelUrl || '';
    geometry = data[GEOMETRY_KEY] ? { ...DEFAULT_GEOMETRY, ...data[GEOMETRY_KEY] } : { ...DEFAULT_GEOMETRY };
    isOpen = Boolean(data[PANEL_STATE_KEY]);
    isUnlocked = Boolean(data[LOCK_KEY]);

    applyGeometry();
    setUnlocked(isUnlocked);
    syncVisibility();
  }

  function patchHistory() {
    const notify = () => window.setTimeout(() => {
      syncTheme();
      syncVisibility();
    }, 80);
    const pushState = history.pushState;
    const replaceState = history.replaceState;

    history.pushState = function patchedPushState(...args) {
      const result = pushState.apply(this, args);
      notify();
      return result;
    };

    history.replaceState = function patchedReplaceState(...args) {
      const result = replaceState.apply(this, args);
      notify();
      return result;
    };

    window.addEventListener('popstate', notify);
    window.addEventListener('yt-navigate-finish', notify);
    window.addEventListener('ypt-floating-panel-refresh', notify);

    const themeObserver = new MutationObserver(() => syncTheme());
    const attributeFilter = ['dark', 'system-icons', 'class', 'style', 'is-dark-theme', 'theme'];
    themeObserver.observe(document.documentElement, { attributes: true, childList: true, subtree: true, attributeFilter });
    if (document.body) {
      themeObserver.observe(document.body, { attributes: true, attributeFilter });
    }

    window.setInterval(syncTheme, 1500);
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;

    if (changes.channelUrl) {
      currentChannelUrl = changes.channelUrl.newValue || '';
      syncVisibility();
    }

    if (changes[PANEL_STATE_KEY]) {
      const nextOpen = Boolean(changes[PANEL_STATE_KEY].newValue);
      if (nextOpen !== isOpen) {
        isOpen = nextOpen;
        syncVisibility();
      }
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type === OPEN_MESSAGE) {
      setOpenState(true);
      sendResponse({ ok: true });
      return;
    }

    if (message?.type === TOGGLE_MESSAGE) {
      setOpenState(!isOpen);
      sendResponse({ ok: true });
    }
  });

  window.addEventListener('resize', () => {
    if (isEligible) {
      applyGeometry();
      persistGeometrySoon();
    }
  });

  buildUi();
  patchHistory();
  loadState();
})();
