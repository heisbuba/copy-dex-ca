// Runs a function in the DEX Screener page, after loading the shared code there
async function runInPage(tabId, func, ...args) {
  const target = { tabId };
  await chrome.scripting.executeScript({ target, world: 'MAIN', files: ['tokens.js'] });
  const [{ result }] = await chrome.scripting.executeScript({ target, world: 'MAIN', func, args });
  return result;
}

async function showTokens() {
  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!activeTab.url?.startsWith('https://dexscreener.com/')) {
      document.getElementById('status').textContent = 'Open a DEX Screener list and try again.';
      return;
    }
    const tokens = await runInPage(activeTab.id, () => window.dexTokens.readScreenerTokens());
    const theme = await runInPage(activeTab.id, () => window.dexTokens.readTheme());
    const filter = await runInPage(activeTab.id, () => window.dexTokens.readFilter());
    const saveFilter = (nextFilter) => runInPage(activeTab.id, (value) => window.dexTokens.saveFilter(value), nextFilter);
    const saveTheme = (nextTheme) => runInPage(activeTab.id, (value) => window.dexTokens.saveTheme(value), nextTheme);
    const css = await (await fetch('popup.css')).text();

    window.dexTokens.renderTokens(document, tokens, { filter, save: saveFilter }, window.dexTokens.createThemeAction(document, theme, saveTheme), {
      icon: 'float',
      label: 'Float',
      run: async () => {
        await runInPage(activeTab.id, (styles) => window.dexTokens.floatList(styles), css);
        window.close();
      },
    });
  } catch (error) {
    document.getElementById('status').textContent = `Could not read this page: ${error.message}`;
  }
}

showTokens();