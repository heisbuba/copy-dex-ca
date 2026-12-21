// Connects the floating window on the page to the extension's saved pin and hide lists
if (!window.isDexTokensBridgeConnected?.()) {
  window.isDexTokensBridgeConnected = () => Boolean(chrome.runtime?.id);

  const channel = 'dexTokens';
  const filterStorageKey = 'dexTokens.filter';

  const sendFilter = (filter) => window.postMessage({ channel, type: 'filterChanged', filter }, window.location.origin);

  window.addEventListener('message', async (event) => {
    if (event.source !== window || event.data?.channel !== channel || !chrome.runtime?.id) return;

    try {
      if (event.data.type === 'loadFilter') {
        sendFilter((await chrome.storage.local.get(filterStorageKey))[filterStorageKey]);
      } else if (event.data.type === 'saveFilter') {
        await chrome.storage.local.set({ [filterStorageKey]: event.data.filter });
      }
    } catch (error) {
      // Ignores only calls cut off by an extension reload
      if (chrome.runtime?.id) throw error;
    }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[filterStorageKey]) sendFilter(changes[filterStorageKey].newValue);
  });
}