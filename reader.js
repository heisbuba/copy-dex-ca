// Reads token rows and turns pages on the DEX Screener page
window.dexReader = (() => {
  // --- Reading rows ---

  const shortChainNames = { solana: 'sol', ethereum: 'eth', arbitrum: 'arb', avalanche: 'avax', optimism: 'op', polygon: 'pol' };

  const changeColumns = [['5m', 'priceChangeM5'], ['1h', 'priceChangeH1'], ['6h', 'priceChangeH6'], ['24h', 'priceChangeH24']];

  const averageMonthDays = 30.44;

  function formatAge(createdAt) {
    const minutes = Math.max(0, Math.floor((Date.now() - createdAt) / 60000));
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d`;
    if (days < 365) return `${Math.floor(days / averageMonthDays)}mo`;
    return `${Math.floor(days / 365)}y`;
  }

  function readScreenerTokens() {
    // Finds a row's pair data in React's props; the live copy and its alternate, up the tree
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

    // Age from the pair's timestamp ({ seconds } or a plain number); the text DEX Screener shows is the fallback
    function toTimestamp(value) {
      const number = Number(value?.seconds ?? value);
      if (!(number > 0)) return null;
      return number < 1e12 ? number * 1000 : number;
    }

    function readCell(rowLink, name) {
      const cell = rowLink.querySelector(`[data-cell="${name}"]`);
      if (!cell) return null;
      const leaf = Array.from(cell.querySelectorAll('*')).find((element) => !element.children.length && element.textContent.trim());
      return (leaf ?? cell).textContent.replace(/\s+/g, '') || null;
    }

    // Only the price-change columns DEX Screener currently shows; hidden ones stay in the page
    function readChanges(rowLink) {
      const changes = [];
      for (const [label, columnName] of changeColumns) {
        const value = rowLink.querySelector(`[data-cell="${columnName}"]`)?.checkVisibility() ? readCell(rowLink, columnName) : null;
        if (/\d/.test(value)) changes.push([label, value]);
      }
      return changes;
    }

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
        changes: readChanges(rowLink),
      };
    });
  }

  // --- Page turning ---
  const rowsPerPage = 100;
  const pageLoadTimeout = 10000;
  const pageSummaryPattern = /([\d,]+)\s*-\s*([\d,]+)\s+of\s+([\d,]+)/;
  const pageProblems = {
    unavailable: 'No link to that page was found.',
    reload: "DEX Screener would reload the page for this, which isn't supported.",
    challenge: 'DEX Screener is showing a security check.',
    timeout: 'The page did not load in time.',
  };

  // Page 1 has no /page-N suffix
  const getPageNumber = (path) => Number(path.match(/\/page-(\d+)\/?$/)?.[1] ?? 1);

  const findPageSummary = () =>
    Array.from(document.querySelectorAll('span.chakra-text')).find((element) => pageSummaryPattern.test(element.textContent));

  function findPageLink(direction) {
    const targetPage = getPageNumber(window.location.pathname) + direction;
    const footerLinks = findPageSummary()?.parentElement.parentElement.querySelectorAll('a[href]') ?? [];
    return Array.from(footerLinks).find((link) => getPageNumber(new URL(link.href).pathname) === targetPage);
  }

  function readPageInfo() {
    const page = getPageNumber(window.location.pathname);
    const summaryMatch = findPageSummary()?.textContent.match(pageSummaryPattern);
    return {
      page,
      rankOffset: summaryMatch ? Number(summaryMatch[1].replace(/,/g, '')) - 1 : (page - 1) * rowsPerPage,
      hasPrevious: Boolean(findPageLink(-1)),
      hasNext: Boolean(findPageLink(1)),
    };
  }

  async function goToPage(direction) {
    const link = findPageLink(direction);
    if (!link) return pageProblems.unavailable;

    const pageBefore = getPageNumber(window.location.pathname);
    const summaryBefore = findPageSummary()?.textContent;

    // A full page reload would close the floating window
    let wouldReload = false;
    const blockReload = (event) => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      wouldReload = true;
    };
    window.addEventListener('click', blockReload);
    link.click();
    window.removeEventListener('click', blockReload);
    if (wouldReload) return pageProblems.reload;

    const deadline = Date.now() + pageLoadTimeout;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 150));
      if (/just a moment/i.test(document.title)) return pageProblems.challenge;

      const summaryNow = findPageSummary()?.textContent;
      if (getPageNumber(window.location.pathname) !== pageBefore && summaryNow && summaryNow !== summaryBefore) return null;
    }
    return pageProblems.timeout;
  }

  // --- Market data for pinned tokens ---
  const tokensPerRequest = 30;
  const formatMoney = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 1 });
  const showMoney = (value) => (value == null ? null : formatMoney.format(value));

  const toMarketToken = (pair) => ({
    age: pair.pairCreatedAt ? formatAge(pair.pairCreatedAt) : null,
    mc: showMoney(pair.marketCap),
    vol: showMoney(pair.volume?.h24),
    liq: showMoney(pair.liquidity?.usd),
    changes: changeColumns.flatMap(([label, columnName]) => {
      const value = pair.priceChange?.[columnName.replace('priceChange', '').toLowerCase()];
      return value == null ? [] : [[label, `${value}%`]];
    }),
  });

  // Keys are "chain:address"; each token uses its pool with the most liquidity
  async function readMarketData(keys) {
    const chainIds = Object.fromEntries(Object.entries(shortChainNames).map(([chainId, shortName]) => [shortName, chainId]));
    const keysByChain = new Map();
    for (const key of keys) {
      const chain = key.slice(0, key.indexOf(':'));
      keysByChain.set(chain, [...(keysByChain.get(chain) ?? []), key]);
    }

    const requests = [];
    for (const [chain, chainKeys] of keysByChain) {
      for (let start = 0; start < chainKeys.length; start += tokensPerRequest) {
        requests.push(readBatch(chain, chainKeys.slice(start, start + tokensPerRequest)));
      }
    }

    async function readBatch(chain, batchKeys) {
      const addresses = batchKeys.map((key) => encodeURIComponent(key.slice(chain.length + 1))).join(',');
      const response = await fetch(`https://api.dexscreener.com/tokens/v1/${chainIds[chain] ?? chain}/${addresses}`);
      if (!response.ok) throw new Error(`DEX Screener API ${response.status}`);

      const pairs = (await response.json()).sort((first, second) => (second.liquidity?.usd ?? 0) - (first.liquidity?.usd ?? 0));
      return batchKeys.flatMap((key) => {
        const address = key.slice(chain.length + 1).toLowerCase();
        const pair = pairs.find((candidate) => candidate.baseToken.address.toLowerCase() === address);
        return pair ? [[key, toMarketToken(pair)]] : [];
      });
    }

    const results = await Promise.allSettled(requests);
    return {
      tokens: Object.fromEntries(results.flatMap((result) => result.value ?? [])),
      failed: results.some((result) => result.status === 'rejected'),
    };
  }

  return { readScreenerTokens, readPageInfo, goToPage, readMarketData };
})();