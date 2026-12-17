// Shared by the popup and the DEX Screener page
window.dexTokens = (() => {
  const shortChainNames = { solana: 'sol', ethereum: 'eth', arbitrum: 'arb', avalanche: 'avax', optimism: 'op', polygon: 'pol' };

  // Collects token symbols and addresses from the screener rows
  function readScreenerTokens() {
    function findPair(value, pairAddress, depth, visited) {
      if (!value || typeof value !== 'object' || depth > 5) return null;
      if (value === window || value instanceof Node || visited.has(value)) return null;
      visited.add(value);

      if (value.baseToken?.address && value.pairAddress?.toLowerCase() === pairAddress) {
        return value;
      }
      for (const [key, childValue] of Object.entries(value)) {
        if (key.startsWith('_')) continue;
        const pair = findPair(childValue, pairAddress, depth + 1, visited);
        if (pair) return pair;
      }
      return null;
    }

    // Searches both React copies of a row and its parents
    function findPairInReact(rowLink, pairAddress) {
      const reactKey = Object.keys(rowLink).find((key) => key.startsWith('__reactFiber$'));
      let reactNode = rowLink[reactKey];

      for (let level = 0; reactNode && level < 8; level++) {
        for (const nodeVersion of [reactNode, reactNode.alternate]) {
          const pair = findPair(nodeVersion?.memoizedProps, pairAddress, 0, new Set());
          if (pair) return pair;
        }
        reactNode = reactNode.return;
      }
      return null;
    }

    const initialPairs = window.__SERVER_DATA?.route?.data?.dexScreenerData?.pairs ?? [];
    const rowLinks = document.querySelectorAll('a[href^="/"]:has([data-slot="tokenInfoWrapper"])');

    // Accepts milliseconds, seconds, numeric strings or date strings; returns milliseconds or null
    function toTimestamp(value) {
      let number = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
      if (Number.isNaN(number) && typeof value === 'string') number = Date.parse(value);
      if (!Number.isFinite(number) || number <= 0) return null;
      return number < 1e12 ? number * 1000 : number;
    }

    // Turns a timestamp into the short style DEX Screener uses (5m, 3h, 12d, 2mo, 1y)
    function formatAge(createdAt) {
      const minutes = Math.max(0, Math.floor((Date.now() - createdAt) / 60000));
      if (minutes < 60) return `${minutes}m`;
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return `${hours}h`;
      const days = Math.floor(hours / 24);
      if (days < 30) return `${days}d`;
      if (days < 365) return `${Math.floor(days / 30)}mo`;
      return `${Math.floor(days / 365)}y`;
    }

    // Copies what DEX Screener shows in one of a row's columns (e.g. "$1.3M"), ignoring its duplicate colored/plain copies
    function readCell(rowLink, name) {
      const cell = rowLink.querySelector(`[data-cell="${name}"]`);
      if (!cell) return null;
      const leaf = Array.from(cell.querySelectorAll('*')).find((element) => !element.children.length && element.textContent.trim());
      return (leaf ?? cell).textContent.replace(/\s+/g, '') || null;
    }

    // Fallback: copies the age text DEX Screener already shows in the row
    function readAgeFromRow(rowLink) {
      const shown = readCell(rowLink, 'pairAge');
      if (shown) return shown;
      const cell = Array.from(rowLink.querySelectorAll('*')).find(
        (element) => !element.children.length && /^\d+\s?(s|m|h|d|mo|y)$/i.test(element.textContent.trim())
      );
      return cell ? cell.textContent.trim().replace(/\s/g, '') : null;
    }

    return Array.from(rowLinks, (rowLink) => {
      const [, chainId, pairPath] = rowLink.getAttribute('href').split('/');
      const pairAddress = decodeURIComponent(pairPath.split('?')[0]).toLowerCase();
      const pair =
        findPairInReact(rowLink, pairAddress) ??
        initialPairs.find((initialPair) => initialPair.pairAddress.toLowerCase() === pairAddress);

      return {
        chain: shortChainNames[chainId] ?? chainId,
        symbol: pair?.baseToken.symbol ?? rowLink.innerText.replace(/\s+/g, ' ').slice(0, 30),
        address: pair?.baseToken.address ?? null,
        age: (toTimestamp(pair?.pairCreatedAt) ? formatAge(toTimestamp(pair.pairCreatedAt)) : null) ?? readAgeFromRow(rowLink),
        mc: readCell(rowLink, 'marketCap'),
        vol: readCell(rowLink, 'volume'),
        liq: readCell(rowLink, 'liquidity'),
      };
    });
  }

  async function copyText(text, label) {
    await label.ownerDocument.defaultView.navigator.clipboard.writeText(text);
    if (label.classList.contains('copied')) return;

    const originalLabel = label.textContent;
    label.textContent = 'Copied';
    label.classList.add('copied');
    setTimeout(() => {
      label.textContent = originalLabel;
      label.classList.remove('copied');
    }, 1000);
  }

  function createElement(doc, tag, props) {
    return Object.assign(doc.createElement(tag), props);
  }

  function createSpan(doc, className, textContent) {
    return createElement(doc, 'span', { className, textContent });
  }

  // A token is identified by chain and address; rows without an address can't be pinned or hidden
  const getKey = ({ chain, address }) => (address ? `${chain}:${address}` : null);

  function createTokenItem(doc, { symbol, address, chain, age, mc, vol, liq }, index, showChain, { pinned, hidden }) {
    const item = doc.createElement('li');
    const rowButton = doc.createElement('button');
    const copyLabel = createSpan(doc, 'copy-label', hidden ? 'Hidden' : address ? 'Copy' : '');

    const symbolLabel = createSpan(doc, 'symbol', symbol);
    if (showChain) symbolLabel.append(createSpan(doc, 'chain', chain));
    if (pinned) {
      const pinMark = createSpan(doc, 'pin-mark', '');
      pinMark.title = 'Pinned';
      pinMark.append(createIcon(doc, 'pin'));
      symbolLabel.append(pinMark);
    }

    const addressLabel = createSpan(doc, 'address', '');
    if (address) {
      // Sui-style module suffixes are hidden here but still copied
      const [hash] = address.split('::');
      addressLabel.append(createSpan(doc, 'address-start', hash.slice(0, -8)), hash.slice(-8));
    } else {
      addressLabel.textContent = 'Address not read';
    }

    // Age, market cap, volume and liquidity as shown on DEX Screener
    const statsLabel = createSpan(doc, 'stats', '');
    if (age) statsLabel.append(createSpan(doc, 'stat age', age));
    for (const [label, value] of [['mc', mc], ['vol', vol], ['liq', liq]]) {
      if (!value) continue;
      const stat = createSpan(doc, 'stat', '');
      stat.append(createSpan(doc, 'stat-label', `${label} `), value);
      statsLabel.append(stat);
    }

    rowButton.className = `token-row${pinned ? ' is-pinned' : ''}${hidden ? ' is-hidden' : ''}`;
    rowButton.disabled = !address;
    rowButton.addEventListener('click', () => {
      if (!hidden) copyText(address, copyLabel);
    });
    rowButton.append(
      createSpan(doc, 'rank', index + 1),
      symbolLabel,
      copyLabel,
      ...(statsLabel.childElementCount ? [statsLabel] : []),
      addressLabel
    );

    item.append(rowButton);
    return item;
  }

  function getStatus(tokens, activeTokens, pinnedCount) {
    if (!tokens.length) return 'No tokens found. Open a DEX Screener list and try again.';
    if (!activeTokens.length) return 'All rows hidden';

    const unreadCount = activeTokens.filter((token) => !token.address).length;
    const status = unreadCount ? `${activeTokens.length} rows, ${unreadCount} not read` : `${activeTokens.length} rows, all read`;
    return pinnedCount ? `${status}, ${pinnedCount} pinned` : status;
  }

  const iconPaths = {
    light: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5',
    dark: 'M20 14.5A8.5 8.5 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500',
    float: 'M14 4h6v6M20 4l-8 8M10 5H5v14h14v-5',
    refresh: 'M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6',
    minimize: 'M6 15l6-6 6 6',
    expand: 'M6 9l6 6 6-6',
    pin: 'M15 4.5l-4 4-4 1.5-1.5 1.5 7 7 1.5-1.5 1.5-4 4-4M9 15l-4.5 4.5M14.5 4l5.5 5.5',
    show: 'M10 12a2 2 0 1 0 4 0 2 2 0 0 0-4 0M21 12c-2.4 4-5.4 6-9 6s-6.6-2-9-6c2.4-4 5.4-6 9-6s6.6 2 9 6',
    hide: 'M10.585 10.587a2 2 0 0 0 2.829 2.828M16.681 16.673A8.717 8.717 0 0 1 12 18c-3.6 0-6.6-2-9-6 1.272-2.12 2.712-3.678 4.32-4.674m2.86-1.146A9.055 9.055 0 0 1 12 6c3.6 0 6.6 2 9 6-.666 1.11-1.379 2.067-2.138 2.87M3 3l18 18',
    pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
    play: 'M7 4v16l13-8z',
    filter: 'M4 4h16v2.172a2 2 0 0 1-.586 1.414L15 12v7l-6 2v-8.5L4.52 7.572A2 2 0 0 1 4 6.227z',
  };

  function createIcon(doc, icon) {
    const createShape = (tag) => doc.createElementNS('http://www.w3.org/2000/svg', tag);
    const svg = createShape('svg');
    const path = createShape('path');
    svg.setAttribute('viewBox', '0 0 24 24');
    path.setAttribute('d', iconPaths[icon]);
    svg.append(path);
    return svg;
  }

  // Icon-only buttons keep their name as tooltip and accessible label
  function setIcon(button, icon, label) {
    button.replaceChildren(createIcon(button.ownerDocument, icon));
    button.title = button.ariaLabel = label;
  }

  // Theme follows the system until toggled; saved on DEX Screener so both views share it
  const readTheme = () => localStorage.getItem('dexTokens.theme');
  const saveTheme = (theme) => localStorage.setItem('dexTokens.theme', theme);

  // Pinned and hidden tokens are saved the same way, keyed by chain and address
  const filterStorageKey = 'dexTokens.filter';

  function readFilter() {
    try {
      const { pinned, hidden } = JSON.parse(localStorage.getItem(filterStorageKey)) ?? {};
      return { pinned: pinned ?? [], hidden: hidden ?? [] };
    } catch {
      return { pinned: [], hidden: [] };
    }
  }

  const saveFilter = (filter) => localStorage.setItem(filterStorageKey, JSON.stringify(filter));

  // Auto-refresh is on unless the person paused it; the floating window checks every 15 seconds
  const autoRefreshKey = 'dexTokens.autoRefresh';
  const autoRefreshInterval = 15000;

  function createThemeAction(doc, theme, onChange) {
    const { style } = doc.documentElement;
    style.colorScheme = theme ?? '';
    const isDark = () => (style.colorScheme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
    const getTarget = () => (isDark() ? { icon: 'light', label: 'Light mode' } : { icon: 'dark', label: 'Dark mode' });

    return {
      ...getTarget(),
      run: (button) => {
        style.colorScheme = isDark() ? 'light' : 'dark';
        const { icon, label } = getTarget();
        setIcon(button, icon, label);
        onChange(style.colorScheme);
      },
    };
  }

  // One menu per document; opening another closes the previous one
  const openMenus = new WeakMap();

  function openMenu(doc, event, items) {
    openMenus.get(doc)?.();

    const trigger = event.currentTarget.querySelector('button');
    const menu = createElement(doc, 'div', { className: 'menu' });
    menu.setAttribute('role', 'menu');

    const buttons = [];
    for (const entry of items) {
      if (entry === 'separator') {
        menu.append(createElement(doc, 'div', { className: 'menu-separator' }));
        continue;
      }
      const button = createElement(doc, 'button', { className: 'menu-item' });
      button.setAttribute('role', 'menuitem');
      button.append(createIcon(doc, entry.icon), entry.label);
      button.addEventListener('click', () => {
        close();
        entry.run();
      });
      buttons.push(button);
      menu.append(button);
    }

    const onPointerDown = (pointerEvent) => {
      if (!menu.contains(pointerEvent.target)) close();
    };
    const onKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') {
        close();
        trigger?.focus();
      } else if (keyEvent.key === 'Tab') {
        close();
      } else if (keyEvent.key === 'ArrowDown' || keyEvent.key === 'ArrowUp') {
        keyEvent.preventDefault();
        const step = keyEvent.key === 'ArrowDown' ? 1 : -1;
        const current = buttons.indexOf(doc.activeElement);
        buttons[(current + step + buttons.length) % buttons.length].focus();
      }
    };
    const win = doc.defaultView;
    function close() {
      menu.remove();
      doc.removeEventListener('pointerdown', onPointerDown, true);
      doc.removeEventListener('keydown', onKeyDown, true);
      win.removeEventListener('blur', close);
      openMenus.delete(doc);
    }

    doc.addEventListener('pointerdown', onPointerDown, true);
    doc.addEventListener('keydown', onKeyDown, true);
    win.addEventListener('blur', close);
    openMenus.set(doc, close);

    doc.body.append(menu);

    // The keyboard menu key reports no pointer position, so fall back to the row
    let { clientX: x, clientY: y } = event;
    if (!x && !y) {
      const rowBox = event.currentTarget.getBoundingClientRect();
      x = rowBox.left + 24;
      y = rowBox.top + rowBox.height / 2;
    }
    menu.style.left = `${Math.max(4, Math.min(x, win.innerWidth - menu.offsetWidth - 4))}px`;
    menu.style.top = `${Math.max(4, Math.min(y, win.innerHeight - menu.offsetHeight - 4))}px`;
    buttons[0].focus();
  }

  // Draws the whole list into the popup or the floating window
  function renderTokens(doc, tokens, { filter, save }, ...windowActions) {
    const createButton = (textContent, onClick, className = '') => {
      const button = createElement(doc, 'button', { textContent, className });
      button.addEventListener('click', () => onClick(button));
      return button;
    };
    const createIconButton = ({ icon, label, run }) => {
      const button = createButton('', run, 'window-action');
      setIcon(button, icon, label);
      return button;
    };
    const copyButton = (text, formatTokens, className) =>
      createButton(text, (button) => copyText(formatTokens().join('\n'), button), className);

    const pinned = new Set(filter.pinned);
    const hidden = new Set(filter.hidden);
    const entries = tokens.map((token, index) => ({ token, index, key: getKey(token) }));
    const tokenKeys = [...new Set(entries.flatMap(({ key }) => key ?? []))];
    const showChain = new Set(tokens.map(({ chain }) => chain)).size > 1;

    const replaceSet = (set, values) => {
      set.clear();
      values.forEach((value) => set.add(value));
    };

    // Applies a pin or hide change, saves it, and offers a way back
    function change(update, message) {
      const before = { pinned: [...pinned], hidden: [...hidden] };
      update();
      save({ pinned: [...pinned], hidden: [...hidden] });
      draw({
        message,
        undo: () => {
          replaceSet(pinned, before.pinned);
          replaceSet(hidden, before.hidden);
          save(before);
          draw();
        },
      });
    }

    // Clears every hidden token, including ones that aren't on this page right now
    const unhideAll = () => {
      const count = tokenKeys.filter((key) => hidden.has(key)).length;
      change(() => hidden.clear(), `Unhid ${count} rows`);
    };

    function getMenuItems({ symbol }, key) {
      if (hidden.has(key)) {
        return [
          { icon: 'show', label: 'Unhide ticker', run: () => change(() => hidden.delete(key), `Unhid ${symbol}`) },
          { icon: 'show', label: 'Unhide all', run: unhideAll },
        ];
      }

      const isPinned = pinned.has(key);
      const items = [
        {
          icon: 'pin',
          label: isPinned ? 'Unpin' : 'Pin in place',
          run: () => change(() => (isPinned ? pinned.delete(key) : pinned.add(key)), `${isPinned ? 'Unpinned' : 'Pinned'} ${symbol}`),
        },
        {
          icon: 'hide',
          label: 'Hide ticker',
          run: () => change(() => {
            hidden.add(key);
            pinned.delete(key);
          }, `Hid ${symbol}`),
        },
      ];

      const unpinnedKeys = tokenKeys.filter((tokenKey) => !pinned.has(tokenKey) && !hidden.has(tokenKey));
      if (tokenKeys.some((tokenKey) => pinned.has(tokenKey)) && unpinnedKeys.length) {
        items.push('separator', {
          icon: 'filter',
          label: 'Hide all unpinned',
          run: () => change(() => unpinnedKeys.forEach((tokenKey) => hidden.add(tokenKey)), `Hid ${unpinnedKeys.length} unpinned`),
        });
      }
      return items;
    }

    function createToast({ message, undo }) {
      const toast = createElement(doc, 'div', { className: 'toast' });
      toast.setAttribute('role', 'status');
      toast.append(createSpan(doc, '', message), createButton('Undo', undo));
      setTimeout(() => toast.remove(), 5000);
      return toast;
    }

    function draw(toast) {
      const hiddenCount = tokenKeys.filter((key) => hidden.has(key)).length;
      if (!hiddenCount) delete doc.body.dataset.showHidden;
      const showHidden = doc.body.dataset.showHidden === 'true';

      // Hidden rows leave the list and the copy buttons, but every row keeps its original rank
      const shownEntries = entries.filter(({ key }) => showHidden || !hidden.has(key));
      const activeTokens = entries.filter(({ key }) => !hidden.has(key)).map(({ token }) => token);
      const uniqueTokens = [...new Map(activeTokens.map((token, index) => [getKey(token) ?? index, token])).values()];
      const pinnedCount = tokenKeys.filter((key) => pinned.has(key)).length;

      const header = doc.createElement('header');
      const titleRow = createElement(doc, 'div', { className: 'title-row' });
      titleRow.append(createElement(doc, 'p', { id: 'status', textContent: getStatus(tokens, activeTokens, pinnedCount) }));

      if (hiddenCount) {
        const chip = createButton('', () => {
          doc.body.dataset.showHidden = !showHidden;
          draw();
        }, `hidden-chip${showHidden ? ' active' : ''}`);
        chip.append(createIcon(doc, showHidden ? 'show' : 'hide'), `${hiddenCount} hidden`);
        chip.title = showHidden ? 'Stop showing hidden rows' : 'Show hidden rows';
        chip.setAttribute('aria-pressed', showHidden);
        titleRow.append(chip);
      }

      titleRow.append(...windowActions.map(createIconButton));
      header.append(titleRow);

      if (activeTokens.length) {
        const actions = createElement(doc, 'div', { className: 'actions' });
        actions.append(
          copyButton('Copy addresses', () => [...new Set(activeTokens.flatMap(({ address }) => address ?? []))], 'secondary'),
          copyButton('Copy with tickers', () =>
            uniqueTokens.map(({ symbol, address, chain }, index) =>
              `${index + 1}. ${symbol}${showChain ? ` (${chain})` : ''} - ${address ?? 'not read'}`
            )
          )
        );
        header.append(actions);
      }

      if (showHidden) {
        const bar = createElement(doc, 'div', { className: 'hidden-bar' });
        bar.append(createSpan(doc, '', 'Hidden rows are dimmed'), createButton('Unhide all', unhideAll));
        header.append(bar);
      }

      const list = createElement(doc, 'ol', { id: 'token-list' });
      list.append(...shownEntries.map(({ token, index, key }) => {
        const item = createTokenItem(doc, token, index, showChain, { pinned: pinned.has(key), hidden: hidden.has(key) });
        if (key) {
          item.addEventListener('contextmenu', (event) => {
            event.preventDefault();
            openMenu(doc, event, getMenuItems(token, key));
          });
        }
        return item;
      }));

      openMenus.get(doc)?.();
      doc.body.replaceChildren(header, list);
      if (toast) doc.body.append(createToast(toast));
    }

    draw();
  }

  // Opens the always-on-top window from the DEX Screener page
  async function openFloatingList(css) {
    const pipWindow = await documentPictureInPicture.requestWindow({ width: 390, height: 560 });
    const styles = new pipWindow.CSSStyleSheet();
    styles.replaceSync(css);
    pipWindow.document.adoptedStyleSheets = [styles];

    const { document: pipDocument } = pipWindow;
    let expandedHeight;

    // Collapses to the header, then restores the previous height
    const toggleMinimize = (button) => {
      const minimized = pipDocument.body.classList.toggle('minimized');
      if (minimized) expandedHeight = pipWindow.outerHeight;
      setIcon(button, minimized ? 'expand' : 'minimize', minimized ? 'Expand' : 'Minimize');

      const frameHeight = pipWindow.outerHeight - pipWindow.innerHeight;
      const height = minimized ? frameHeight + pipDocument.querySelector('header').offsetHeight : expandedHeight;
      pipWindow.resizeTo(pipWindow.outerWidth, height);
      if (!minimized) refresh(true);
    };

    let autoRefresh = localStorage.getItem(autoRefreshKey) !== 'off';
    let lastSignature;

    // Redraws from the page; automatic runs skip when nothing changed or when a menu or Undo bar is open
    const refresh = (auto = false) => {
      const tokens = readScreenerTokens();
      const signature = JSON.stringify(tokens);
      const minimized = pipDocument.body.classList.contains('minimized');
      if (auto && (minimized || signature === lastSignature || pipDocument.querySelector('.menu, .toast'))) return;
      lastSignature = signature;

      const scrollY = pipWindow.scrollY;
      renderTokens(
        pipDocument,
        tokens,
        { filter: readFilter(), save: saveFilter },
        createThemeAction(pipDocument, readTheme(), saveTheme),
        {
          icon: autoRefresh ? 'pause' : 'play',
          label: autoRefresh ? 'Pause auto-refresh' : 'Resume auto-refresh',
          run: (button) => {
            autoRefresh = !autoRefresh;
            localStorage.setItem(autoRefreshKey, autoRefresh ? 'on' : 'off');
            setIcon(button, autoRefresh ? 'pause' : 'play', autoRefresh ? 'Pause auto-refresh' : 'Resume auto-refresh');
            if (autoRefresh) refresh(true);
          },
        },
        { icon: minimized ? 'expand' : 'minimize', label: minimized ? 'Expand' : 'Minimize', run: toggleMinimize }
      );
      pipWindow.scrollTo(0, scrollY);
    };

    // The window's own timer keeps running at full speed even when the DEX Screener tab is in the background
    pipWindow.setInterval(() => {
      try {
        if (autoRefresh) refresh(true);
      } catch {
        // The page may be mid-navigation; the next tick tries again
      }
    }, autoRefreshInterval);
    refresh();
  }

  // Falls back to an on-page button when Chrome wants a click on the page itself
  async function floatList(css) {
    try {
      await openFloatingList(css);
    } catch (error) {
      if (error.name !== 'NotAllowedError') throw error;

      document.getElementById('open-floating-list')?.remove();
      const button = createElement(document, 'button', { id: 'open-floating-list', textContent: 'Open floating list' });
      button.style.cssText =
        'position:fixed;right:16px;bottom:16px;z-index:2147483647;padding:10px 14px;border:0;border-radius:6px;background:#1d4ed8;color:#fff;font:600 13px system-ui;cursor:pointer';
      button.addEventListener('click', () => {
        button.remove();
        openFloatingList(css);
      });
      document.body.append(button);
    }
  }

  return { readScreenerTokens, readTheme, saveTheme, readFilter, saveFilter, createThemeAction, renderTokens, floatList };
})();