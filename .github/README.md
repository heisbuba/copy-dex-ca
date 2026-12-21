# Copy DEX CA

Is a simple Chrome extension that lets you collect, copy, pin and manage token contract addresses directly from DEXscreener while simultaneously viewing their market data. No need to keep switching between the page and another tool just to copy token addresses and run a deep scan.

<p align="center">
  <img src="temp/interface.png" alt="Copy DEX CA Floating Window Interface" width="400">
  <br>
  <em>Copy DEX CA floating window interface</em>
</p>

## What it do

- **Read token addresses:** Automatically reads token information from DEX Screener lists across different chains.
- **Copy addresses:** Copy all visible token addresses at once, or include their tickers for easier identification.
- **Pin tokens:** Keep interesting tokens at the top of your list so you don't lose track of them.
- **Hide tokens:** Remove unwanted tokens from your working list. You can also hide all unpinned tokens at once.
- **Manage saved tokens:** Review your pinned and hidden tokens, copy their addresses, and restore them whenever you want.
- **Floating window:** Keep your token list in a separate floating window while you continue browsing DEX Screener.
- **Live market data:** View token age, market cap, volume, liquidity and price changes for all listed tokens.
- **Auto-refresh:** The floating window checks for changes every 10 seconds. You can pause or resume this whenever you want.
- **Pagination:** Move between DEX Screener pages without closing the extension.
- **Light and dark themes:** Choose the appearance you prefer.

## How to Install

The extension is currently distributed as source code. You can install it manually through Chrome's Developer Mode.

1. Download or clone this repository.
2. Extract the folder if you downloaded it as a ZIP file.
3. Open `chrome://extensions/` in Chrome.
4. Turn on **Developer mode**.
5. Click **Load unpacked**.
6. Select the extracted `Copy DEX CA` folder.

## How to Use

1. Open any supported token list on [DEX Screener](https://dexscreener.com/).
2. Click the Copy DEX CA extension icon.
3. Your token list will appear with the available token information.
4. Click a token row to copy its contract address.
5. Use **Copy addresses** to copy the addresses of all visible tokens, or **Copy with tickers** to include their names.

### Pinning and Hiding Tokens

Right-click any token row to access additional actions.

- **Pin to top:** Keep a token at the top of your list.
- **Hide ticker:** Remove a token from the main list.
- **Hide all unpinned:** Keep your pinned tokens and hide the rest.

Your pinned and hidden lists remain saved in your browser, even after you close the extension.

### Floating Window

Click **Float** to open your token list in a separate window.

This allows you to keep an eye on your tokens and their market information while navigating DEX Screener. The window refreshes automatically, but you can pause or resume the refresh whenever you want.

## Permissions

The extension requests three permissions:

- `activeTab` – Access the currently active tab when you open the extension.
- `scripting` – Read token information from DEX Screener, navigate its list pages and create the floating window.
- `storage` – Save your pinned and hidden tokens.

## Disclaimer

Copy DEX CA is an independent browser extension and is not affiliated with, endorsed by or officially connected to DEX Screener.

It is simply a tool for making token address collection and management easier.

---

<p align="center">
  <a href="temp/LICENSE">MIT License</a>
</p>
