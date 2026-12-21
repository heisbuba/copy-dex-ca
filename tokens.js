// List, theme and floating window; shared by the popup and the DEX Screener page
window.dexTokens = (() => {
  // --- Building the list ---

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

  // Tokens are keyed by chain and address; rows without an address have no key
  const getKey = ({ chain, address }) => (address ? `${chain}:${address}` : null);

  function createAddressLabel(doc, address) {
    const addressLabel = createSpan(doc, 'address', '');
    if (address) {
      // Sui-style module suffixes are hidden here but still copied
      const [hash] = address.split('::');
      addressLabel.append(createSpan(doc, 'address-start', hash.slice(0, -8)), hash.slice(-8));
    } else {
      addressLabel.textContent = 'Address not read';
    }
    return addressLabel;
  }

  function createStats(doc, { age, mc, vol, liq }) {
    const statsLabel = createSpan(doc, 'stats', '');
    for (const [label, value] of [['age', age], ['mc', mc], ['vol', vol], ['liq', liq]]) {
      if (!value) continue;
      const stat = createSpan(doc, 'stat', '');
      stat.append(createSpan(doc, 'stat-label', `${label} `), value);
      statsLabel.append(stat);
    }
    return statsLabel;
  }

  const splitKey = (key) => {
    const separatorIndex = key.indexOf(':');
    return { chain: key.slice(0, separatorIndex), address: key.slice(separatorIndex + 1) };
  };

  function createHiddenItem(doc, key, info, onUnhide) {
    const { chain, address } = splitKey(key);
    const symbolLabel = createSpan(doc, 'symbol', info?.symbol ?? 'Unknown token');
    const copyLabel = createSpan(doc, 'copy-label', 'Copy');
    symbolLabel.append(createSpan(doc, 'chain', chain));

    const titleLine = createSpan(doc, 'hidden-title', '');
    titleLine.append(symbolLabel, copyLabel);

    const details = createElement(doc, 'button', { className: 'hidden-details', title: 'Copy address' });
    details.addEventListener('click', () => copyText(address, copyLabel));
    details.append(titleLine, createAddressLabel(doc, address));
    if (info?.hiddenAt) {
      const hiddenDate = new Date(info.hiddenAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
      details.append(createSpan(doc, 'hidden-date', `Hidden ${hiddenDate}`));
    }

    const unhideButton = createElement(doc, 'button', { className: 'unhide-button', textContent: 'Unhide' });
    unhideButton.addEventListener('click', onUnhide);

    const item = createElement(doc, 'li', { className: 'hidden-item' });
    item.append(details, unhideButton);
    return item;
  }

  const getTrend = (value) => (Number.parseFloat(value) === 0 ? 'flat' : value.startsWith('-') ? 'down' : 'up');

  function createChangeCard(doc, changes) {
    const card = createSpan(doc, 'change-card', '');
    for (const [label, value] of changes) {
      const change = createSpan(doc, `change ${getTrend(value)}`, '');
      change.append(createSpan(doc, 'stat-label', `${label} `), value);
      card.append(change);
    }
    return card;
  }

  function createTokenItem(doc, token, index, showChain, { pinned, hidden }) {
    const { symbol, address, chain, changes } = token;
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

    const addressLabel = createAddressLabel(doc, address);

    const statsLabel = createStats(doc, token);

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
    if (changes?.length) item.append(createChangeCard(doc, changes));
    return item;
  }

  function getStatus(tokens, activeTokens, uniqueCount) {
    if (!tokens.length) return 'No tokens found. Open a DEX Screener list and try again.';
    if (!activeTokens.length) return 'All rows hidden';

    const unreadCount = activeTokens.filter((token) => !token.address).length;
    const duplicateCount = activeTokens.length - uniqueCount;
    const rowCount = duplicateCount
      ? `${uniqueCount} of ${activeTokens.length} rows`
      : `${activeTokens.length} ${activeTokens.length === 1 ? 'row' : 'rows'}`;
    return [rowCount, unreadCount && `${unreadCount} not read`].filter(Boolean).join(' · ');
  }

  // --- Icons ---

  const iconPaths = {
    light: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5',
    dark: 'M20 14.5A8.5 8.5 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500',
    float: 'M14 4h6v6M20 4l-8 8M10 5H5v14h14v-5',
    minimize: 'M6 15l6-6 6 6',
    expand: 'M6 9l6 6 6-6',
    pin: 'M15 4.5l-4 4-4 1.5-1.5 1.5 7 7 1.5-1.5 1.5-4 4-4M9 15l-4.5 4.5M14.5 4l5.5 5.5',
    show: 'M10 12a2 2 0 1 0 4 0 2 2 0 0 0-4 0M21 12c-2.4 4-5.4 6-9 6s-6.6-2-9-6c2.4-4 5.4-6 9-6s6.6 2 9 6',
    hide: 'M10.585 10.587a2 2 0 0 0 2.829 2.828M16.681 16.673A8.717 8.717 0 0 1 12 18c-3.6 0-6.6-2-9-6 1.272-2.12 2.712-3.678 4.32-4.674m2.86-1.146A9.055 9.055 0 0 1 12 6c3.6 0 6.6 2 9 6-.666 1.11-1.379 2.067-2.138 2.87M3 3l18 18',
    pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
    play: 'M7 4v16l13-8z',
    back: 'M15 6l-6 6 6 6',
    next: 'M9 6l6 6-6 6',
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

  function setIcon(button, icon, label) {
    button.replaceChildren(createIcon(button.ownerDocument, icon));
    button.title = button.ariaLabel = label;
  }

  // --- Theme (that follows the system until toggled) ---
  const readTheme = () => localStorage.getItem('dexTokens.theme');
  const saveTheme = (theme) => localStorage.setItem('dexTokens.theme', theme);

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

  // --- Saved pin and hide lists (the floating window syncs a copy through bridge.js) ---

  const bridgeChannel = 'dexTokens';
  const bridgeTimeout = 3000;
  let pageFilter = { pinned: [], hidden: [], hiddenInfo: {} };

  const sendToBridge = (message) => window.postMessage({ channel: bridgeChannel, ...message }, window.location.origin);
  let isFilterLoaded = false;
  const readFilter = () => pageFilter;
  const readLoadedFilter = () => (isFilterLoaded ? pageFilter : null);

  function saveFilter(filter) {
    pageFilter = filter;
    sendToBridge({ type: 'saveFilter', filter });
  }

  // Resolves when the saved lists arrive, or after a timeout; listens until the floating window closes
  function loadFilterFromBridge(floatingWindow) {
    isFilterLoaded = false;
    return new Promise((resolve) => {
      const receiveFilter = (event) => {
        if (event.source !== window || event.data?.channel !== bridgeChannel || event.data.type !== 'filterChanged') return;
        pageFilter = { pinned: [], hidden: [], hiddenInfo: {}, ...event.data.filter };
        isFilterLoaded = true;
        resolve();
      };
      window.addEventListener('message', receiveFilter);
      floatingWindow.addEventListener('pagehide', () => window.removeEventListener('message', receiveFilter));
      sendToBridge({ type: 'loadFilter' });
      setTimeout(resolve, bridgeTimeout);
    });
  }

  // --- Context menu (One menu per document) ---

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

  // --- Market data of pinned tokens ---

  const marketDataLifetime = 5000;
  const marketData = { tokens: {}, requestedKeys: new Set(), requestedAt: 0, isLoading: false, failed: false };
  let redrawList;

  async function loadMarketData(keys, fetchMarketData) {
    const isFresh = Date.now() - marketData.requestedAt < marketDataLifetime && keys.every((key) => marketData.requestedKeys.has(key));
    if (!keys.length || marketData.isLoading || isFresh) return;

    Object.assign(marketData, { isLoading: true, requestedKeys: new Set(keys) });
    try {
      const { tokens, failed } = await fetchMarketData(keys);
      Object.assign(marketData.tokens, tokens);
      marketData.failed = failed;
    } catch {
      marketData.failed = true;
    }
    Object.assign(marketData, { isLoading: false, requestedAt: Date.now() });
    redrawList();
  }

  // --- Drawing ---

  // Draws the whole list into the popup or the floating window
  function renderTokens(doc, tokens, { filter, readLatestFilter, save, pagination, fetchMarketData }, ...windowActions) {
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
    const hiddenInfo = new Map(Object.entries(filter.hiddenInfo ?? {}));
    const pinnedInfo = new Map(Object.entries(filter.pinnedInfo ?? {}));
    const entries = tokens.map((token, index) => ({ token, index, key: getKey(token) }));
    const tokenKeys = [...new Set(entries.flatMap(({ key }) => key ?? []))];
    const showChain = new Set(tokens.map(({ chain }) => chain)).size > 1;

    const replaceSet = (set, values) => {
      set.clear();
      values.forEach((value) => set.add(value));
    };

    const getFilter = () => ({
      pinned: [...pinned],
      hidden: [...hidden],
      hiddenInfo: Object.fromEntries(hiddenInfo),
      pinnedInfo: Object.fromEntries(pinnedInfo),
    });
    const findToken = (key) => entries.find((entry) => entry.key === key)?.token;

    const replaceMap = (map, values = {}) => {
      map.clear();
      Object.entries(values).forEach(([key, value]) => map.set(key, value));
    };

    function restoreFilter(savedFilter) {
      replaceSet(pinned, savedFilter.pinned);
      replaceSet(hidden, savedFilter.hidden);
      replaceMap(hiddenInfo, savedFilter.hiddenInfo);
      replaceMap(pinnedInfo, savedFilter.pinnedInfo);
    }

    // Picks up changes saved elsewhere; false while the saved lists are not loaded
    function syncFilter() {
      const latestFilter = readLatestFilter ? readLatestFilter() : getFilter();
      if (latestFilter) restoreFilter(latestFilter);
      return Boolean(latestFilter);
    }

    // Reverses one change without touching later ones
    function revertChange(before, after) {
      for (const [keysName, infoName, keys, infoMap] of [['pinned', 'pinnedInfo', pinned, pinnedInfo], ['hidden', 'hiddenInfo', hidden, hiddenInfo]]) {
        for (const key of after[keysName]) {
          if (before[keysName].includes(key)) continue;
          keys.delete(key);
          infoMap.delete(key);
        }
        for (const key of before[keysName]) {
          if (after[keysName].includes(key)) continue;
          keys.add(key);
          if (before[infoName][key]) infoMap.set(key, before[infoName][key]);
        }
      }
    }

    // Adds details for newly saved keys and drops them for removed ones
    function trackChanges(previousKeys, keys, infoMap, dateField) {
      const previousSet = new Set(previousKeys);
      for (const key of previousSet) {
        if (!keys.has(key)) infoMap.delete(key);
      }
      for (const key of keys) {
        if (!previousSet.has(key)) infoMap.set(key, { symbol: findToken(key)?.symbol ?? null, [dateField]: Date.now() });
      }
    }

    function nameHiddenTokens() {
      let named = false;
      for (const key of hidden) {
        const info = hiddenInfo.get(key);
        const symbol = findToken(key)?.symbol;
        if (info?.symbol || !symbol) continue;
        hiddenInfo.set(key, { hiddenAt: null, ...info, symbol });
        named = true;
      }
      if (named) save(getFilter());
    }

    // Applies a pin or hide change, saves it, and offers a way back
    function change(update, message) {
      if (!syncFilter()) {
        draw({ message: 'Saved lists not loaded' });
        return;
      }
      const before = getFilter();
      update();
      trackChanges(before.hidden, hidden, hiddenInfo, 'hiddenAt');
      trackChanges(before.pinned, pinned, pinnedInfo, 'pinnedAt');
      const after = getFilter();
      save(after);
      draw({
        message,
        undo: () => {
          syncFilter();
          revertChange(before, after);
          save(getFilter());
          draw();
        },
      });
    }

    // Includes hidden tokens that aren't on this page
    const unhideAll = () => {
      const count = hidden.size;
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
          label: isPinned ? 'Unpin' : 'Pin to top',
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
          run: () => change(() => unpinnedKeys.forEach((tokenKey) => pinned.has(tokenKey) || hidden.add(tokenKey)), `Hid ${unpinnedKeys.length} unpinned`),
        });
      }
      return items;
    }

    function createToast({ message, undo }) {
      const toast = createElement(doc, 'div', { className: 'toast' });
      toast.setAttribute('role', 'status');
      toast.append(createSpan(doc, '', message), ...(undo ? [createButton('Undo', undo)] : []));
      setTimeout(() => toast.remove(), 5000);
      return toast;
    }

    let isChangingPage = false;

    async function changePage(direction) {
      isChangingPage = true;
      draw();
      const problem = await pagination.go(direction);
      isChangingPage = false;
      if (problem) draw({ message: problem });
    }

    function createPager() {
      const pager = createElement(doc, 'footer', { className: 'pager' });
      const previousButton = createIconButton({ icon: 'back', label: 'Previous page', run: () => changePage(-1) });
      const nextButton = createIconButton({ icon: 'next', label: 'Next page', run: () => changePage(1) });
      previousButton.disabled = isChangingPage || !pagination.hasPrevious;
      nextButton.disabled = isChangingPage || !pagination.hasNext;
      pager.append(previousButton, createSpan(doc, 'page-label', isChangingPage ? 'Loading…' : `Page ${pagination.page}`), nextButton);
      return pager;
    }

    function openView(view) {
      doc.body.dataset.view = view;
      draw();
    }

    function closeView() {
      delete doc.body.dataset.view;
      draw();
    }

    function showHiddenInList() {
      doc.body.dataset.showHidden = true;
      closeView();
    }

    function createViewHeader(title, actionButtons) {
      const header = doc.createElement('header');
      const titleRow = createElement(doc, 'div', { className: 'title-row' });
      titleRow.append(
        createIconButton({ icon: 'back', label: 'Back to list', run: closeView }),
        createElement(doc, 'p', { id: 'status', textContent: title }),
        ...windowActions.map(createIconButton)
      );
      header.append(titleRow);

      if (actionButtons.length) {
        const actions = createElement(doc, 'div', { className: 'actions' });
        actions.append(...actionButtons);
        header.append(actions);
      }
      return header;
    }

    function createViewList(items, emptyText) {
      const list = createElement(doc, 'ol', { id: 'token-list' });
      list.append(...(items.length ? items : [createElement(doc, 'li', { className: 'empty', textContent: emptyText })]));
      return list;
    }

    const sortNewestFirst = (keys, infoMap, dateField) =>
      [...keys].sort((first, second) => (infoMap.get(second)?.[dateField] ?? 0) - (infoMap.get(first)?.[dateField] ?? 0));

    function createHiddenView() {
      const actionButtons = hidden.size ? [createButton('Show in list', showHiddenInList, 'secondary'), createButton('Unhide all', unhideAll)] : [];
      const items = sortNewestFirst(hidden, hiddenInfo, 'hiddenAt').map((key) =>
        createHiddenItem(doc, key, hiddenInfo.get(key), () => change(() => hidden.delete(key), `Unhid ${hiddenInfo.get(key)?.symbol ?? 'token'}`))
      );
      return [createViewHeader(`${hidden.size} hidden`, actionButtons), createViewList(items, 'No hidden tokens')];
    }

    // Main list row with the pinned date and Unpin
    function createPinnedItem(key, index) {
      const { symbol, pinnedAt } = pinnedInfo.get(key);
      const liveToken = marketData.tokens[key] ?? findToken(key);
      const token = { ...liveToken, ...splitKey(key), symbol };
      const item = createTokenItem(doc, token, index, true, { pinned: false, hidden: false });
      item.className = 'pinned-item';

      const shownDate = new Date(pinnedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
      item.querySelector('.symbol').append(createSpan(doc, 'pinned-date', shownDate));

      if (!liveToken) {
        const note = marketData.requestedKeys.has(key) && !marketData.isLoading ? 'No market data' : 'Loading market data…';
        item.querySelector('.address').before(createSpan(doc, 'row-note', note));
      }

      item.append(createButton('Unpin', () => change(() => pinned.delete(key), `Unpinned ${symbol}`), 'unpin-button'));
      return item;
    }

    function createPinnedView() {
      const keys = sortNewestFirst(pinned, pinnedInfo, 'pinnedAt');
      const pinnedTokens = keys.map((key) => ({ ...splitKey(key), symbol: pinnedInfo.get(key).symbol }));
      const showPinnedChain = new Set(pinnedTokens.map(({ chain }) => chain)).size > 1;
      const actionButtons = keys.length
        ? [
            copyButton('Copy addresses', () => pinnedTokens.map(({ address }) => address), 'secondary'),
            copyButton('Copy with tickers', () =>
              pinnedTokens.map(({ symbol, address, chain }, index) =>
                `${index + 1}. ${symbol}${showPinnedChain ? ` (${chain})` : ''} - ${address}`
              )
            ),
          ]
        : [];

      const items = keys.map(createPinnedItem);
      loadMarketData(keys, fetchMarketData);
      const title = `${keys.length} pinned${marketData.failed ? ' · data not loaded' : ''}`;
      return [createViewHeader(title, actionButtons), createViewList(items, 'No pinned tokens')];
    }

    function draw(toast) {
      nameHiddenTokens();
      const createView = { hidden: createHiddenView, pinned: createPinnedView }[doc.body.dataset.view];
      if (createView) {
        openMenus.get(doc)?.();
        doc.body.replaceChildren(...createView());
        if (toast) doc.body.append(createToast(toast));
        return;
      }

      if (!hidden.size) delete doc.body.dataset.showHidden;
      const showHidden = doc.body.dataset.showHidden === 'true';

      // Hidden rows leave the list and the copy buttons, but every row keeps its original rank
      // Pinned tokens come first, then the site's order; sort is stable
      const orderedEntries = [...entries].sort((first, second) => pinned.has(second.key) - pinned.has(first.key));
      const shownEntries = orderedEntries.filter(({ key }) => showHidden || !hidden.has(key));
      const activeTokens = orderedEntries.filter(({ key }) => !hidden.has(key)).map(({ token }) => token);
      const uniqueTokens = [...new Map(activeTokens.map((token, index) => [getKey(token) ?? index, token])).values()];

      const hasPager = pagination && (pagination.page > 1 || pagination.hasPrevious || pagination.hasNext);
      const status = getStatus(tokens, activeTokens, uniqueTokens.length);

      const header = doc.createElement('header');
      const titleRow = createElement(doc, 'div', { className: 'title-row' });
      const repeatCount = activeTokens.length - uniqueTokens.length;
      const statusTip = repeatCount ? `${status} · ${repeatCount} repeated ${repeatCount === 1 ? 'row' : 'rows'} removed (same token on another pool)` : status;
      titleRow.append(createElement(doc, 'p', { id: 'status', textContent: status, title: statusTip }));

      if (pinned.size) {
        const chip = createButton('', () => openView('pinned'), 'header-chip');
        chip.append(createIcon(doc, 'pin'), `${pinned.size} pinned`);
        chip.title = 'View pinned tokens';
        titleRow.append(chip);
      }

      if (hidden.size) {
        const chip = createButton('', () => openView('hidden'), `header-chip${showHidden ? ' active' : ''}`);
        chip.append(createIcon(doc, showHidden ? 'show' : 'hide'), `${hidden.size} hidden`);
        chip.title = 'Review hidden tokens';
        titleRow.append(chip);
      }

      titleRow.append(...windowActions.map(createIconButton));
      header.append(titleRow);

      if (activeTokens.length) {
        const actions = createElement(doc, 'div', { className: 'actions' });
        actions.append(
          copyButton('Copy addresses', () => uniqueTokens.flatMap(({ address }) => address ?? []), 'secondary'),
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
        bar.append(createSpan(doc, '', 'Hidden rows are dimmed'), createButton('Stop showing', () => {
          delete doc.body.dataset.showHidden;
          draw();
        }));
        header.append(bar);
      }

      const list = createElement(doc, 'ol', { id: 'token-list' });
      list.append(...shownEntries.map(({ token, index, key }) => {
        const item = createTokenItem(doc, token, index + (pagination?.rankOffset ?? 0), showChain, { pinned: pinned.has(key), hidden: hidden.has(key) });
        if (key) {
          item.addEventListener('contextmenu', (event) => {
            event.preventDefault();
            openMenu(doc, event, getMenuItems(token, key));
          });
        }
        return item;
      }));

      openMenus.get(doc)?.();
      doc.body.replaceChildren(header, list, ...(hasPager ? [createPager()] : []));
      if (toast) doc.body.append(createToast(toast));
    }

    // Keeps an open Undo bar when market data arrives
    redrawList = () => {
      const toast = doc.querySelector('.toast');
      draw();
      if (toast) doc.body.append(toast);
    };
    draw();
  }

  // --- Floating window (needs reader.js loaded in the page first) ---

  // Auto-refresh is on unless paused it and floating window checks every 10 seconds
  const autoRefreshKey = 'dexTokens.autoRefresh';
  const autoRefreshInterval = 10000;

  async function openFloatingList(css) {
    const { readScreenerTokens, readPageInfo, goToPage, readMarketData } = window.dexReader;
    const pipWindow = await documentPictureInPicture.requestWindow({ width: 390, height: 560 });
    const styles = new pipWindow.CSSStyleSheet();
    styles.replaceSync(css);
    pipWindow.document.adoptedStyleSheets = [styles];
    await loadFilterFromBridge(pipWindow);

    const { document: pipDocument } = pipWindow;
    let expandedHeight;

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

    const goToFloatingPage = async (direction) => {
      const problem = await goToPage(direction);
      if (!problem) {
        refresh();
        pipWindow.scrollTo(0, 0);
      }
      return problem;
    };

    // Redraws from the page; automatic runs skip when minimized, unchanged, or a menu, Undo bar or hovered row is open
    const refresh = (auto = false) => {
      const tokens = readScreenerTokens();
      const signature = JSON.stringify([tokens, readFilter()]);
      const minimized = pipDocument.body.classList.contains('minimized');
      const isUnchanged = signature === lastSignature && pipDocument.body.dataset.view !== 'pinned';
      if (auto && (minimized || isUnchanged || pipDocument.querySelector('.menu, .toast, li:hover'))) return;
      lastSignature = signature;

      const scrollY = pipWindow.scrollY;
      renderTokens(
        pipDocument,
        tokens,
        { filter: readFilter(), readLatestFilter: readLoadedFilter, save: saveFilter, pagination: { ...readPageInfo(), go: goToFloatingPage }, fetchMarketData: readMarketData },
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

    // The window's own timer, because background tabs throttle theirs
    pipWindow.setInterval(() => {
      try {
        if (autoRefresh) refresh(true);
      } catch {
        // The page may be mid-navigation; the next tick tries again
      }
    }, autoRefreshInterval);
    refresh();
  }

  // Chrome may want a click on the page itself, so fall back to an on-page button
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

  return { readTheme, saveTheme, createThemeAction, renderTokens, floatList };
})();