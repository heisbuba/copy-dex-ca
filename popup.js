const filterStorageKey = 'dexTokens.filter';

// Runs a function in the DEX Screener page; the shared code is loaded there once per popup
let pageCodeLoaded;
let popupCss;

async function runInPage(tabId, func, ...args) {
  const target = { tabId };
  pageCodeLoaded ??= chrome.scripting.executeScript({ target, world: 'MAIN', files: ['reader.js', 'tokens.js'] });
  await pageCodeLoaded;
  const [{ result }] = await chrome.scripting.executeScript({ target, world: 'MAIN', func, args });
  return result;
}

// Saved pin and hide lists
const emptyFilter = { pinned: [], hidden: [], hiddenInfo: {} };
const readSavedFilter = async () => (await chrome.storage.local.get({ [filterStorageKey]: emptyFilter }))[filterStorageKey];

const saveFilter = (filter) => chrome.storage.local.set({ [filterStorageKey]: filter });

async function showTokens() {
  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!activeTab.url?.startsWith('https://dexscreener.com/')) {
      document.getElementById('status').textContent = 'Open a DEX Screener list and try again.';
      return;
    }
    popupCss ??= fetch('popup.css').then((response) => response.text());
    const [{ tokens, theme, pageInfo }, filter, css] = await Promise.all([
      runInPage(activeTab.id, () => ({
        tokens: window.dexReader.readScreenerTokens(),
        theme: window.dexTokens.readTheme(),
        pageInfo: window.dexReader.readPageInfo(),
      })),
      readSavedFilter(),
      popupCss,
    ]);
    const goToPage = async (direction) => {
      const problem = await runInPage(activeTab.id, (pageDirection) => window.dexReader.goToPage(pageDirection), direction);
      if (!problem) {
        await showTokens();
        window.scrollTo(0, 0);
      }
      return problem;
    };
    const fetchMarketData = (keys) => runInPage(activeTab.id, (pinnedKeys) => window.dexReader.readMarketData(pinnedKeys), keys);
    const saveTheme = (nextTheme) => runInPage(activeTab.id, (value) => window.dexTokens.saveTheme(value), nextTheme);

    window.dexTokens.renderTokens(document, tokens, { filter, save: saveFilter, pagination: { ...pageInfo, go: goToPage }, fetchMarketData }, window.dexTokens.createThemeAction(document, theme, saveTheme), {
      icon: 'float',
      label: 'Float',
      run: async () => {
        await chrome.scripting.executeScript({ target: { tabId: activeTab.id }, files: ['bridge.js'] });
        await runInPage(activeTab.id, (styles) => window.dexTokens.floatList(styles), css);
        window.close();
      },
    });
  } catch (error) {
    document.getElementById('status').textContent = `Could not read this page: ${error.message}`;
  }
}

showTokens();