Tradingspot by TPFX
Personal, free charting platform built for personal use and for a YouTube video. It runs 100% on your computer (no accounts, no custom servers, no API keys) and uses public real-time market data and official macro data.

It is built on open-source projects: Vela (LuxAlgo's charting engine), PineTS (Pine Script execution in JavaScript), and Monaco (the VS Code editor). It is not a TradingView product and is not affiliated with TradingView.

Quick start (Windows)
Install Node.js LTS from https://nodejs.org (minimum 20.19 or 22.12; tested with Node 24.13.0).

Double-click INICIAR.bat.

The first time installs dependencies (npm install, takes a couple of minutes).

Then it opens your browser to http://localhost:5173.

Keep the black terminal window open while using the app. To close it: Ctrl+C or close the window.

From a terminal, it is the same as:

Bash


npm install
npm run dev
# opens http://localhost:5173
Everything is saved in the browser, tied to the address. Always open http://localhost:5173 (not 127.0.0.1:5173, which the browser treats as a different site) and use Backup (top bar icon) to move your setup to another machine.

What's included
Chart: candlesticks, Heikin Ashi, bars, line, area, baseline, and more; linear, logarithmic, and percentage scales; zoom, history scrolling, crosshair, auto-scale, OHLC, volume, candle countdown, symbol comparison, screenshots, fullscreen, and multi-chart with sync.

Timeframes: 1m, 3m, 5m, 15m, 30m, 1h, 2h, 4h, 6h, 8h, 12h, 1D, 3D, 1W, 1M (the 3-day timeframe is built from daily candles and matches Binance's 3-day candles).

Live data without keys: Binance (spot and perpetuals), Coinbase, and Hyperliquid (including HIP-3 markets for gold, silver, oil, indices, EUR/USD, and stocks). Connection indicator (Live / Delayed / Offline) and automatic reconnection. Reaching the oldest candle automatically loads more history (up to 20,000 candles), and the "All" range button shows all available history.

Official macro data without keys: M2 for 21 economies (ECONOMICS:USM2, ECONOMICS:CNM2, etc.) and daily exchange rates (FX:EURUSD, FX_IDC:CADUSD, etc.), with expressions like ECONOMICS:EUM2*FX:EURUSD. TradingView Global M2 scripts (for example, MigueFinance's) run without changes. Data comes from central banks, the IMF, and the OECD, is downloaded by the local server, and stays cached; details and approximations in docs/DATOS-MACRO.md.

Drawing tools from Vela: lines, Fibonacci, patterns, measurements, shapes, text, icons, long/short positions; magnet, lock, duplicate, undo/redo, hide, clear all.

Indicators: all 108 native Vela indicators with search by name, ticker/acronym (RSI, MACD, VWAP, etc.), and categories, favorites, parameters, colors, hide/remove, and multiple instances.

Pine Editor (Monaco, in Spanish) with highlighting, autocomplete, find/replace, error console with line numbers, .pine import/export, and the My indicators library with built-in examples. If a script requests data the app doesn't have (TVC:DXY, ECONOMICS:USGDP, etc.), it warns on run; huge values display compactly on the axis ("123.5 B").

Two execution modes: Pine Script (v5/v6 supported by PineTS) and PineTS (JavaScript), the latter sandboxed and only with your permission.

Adapt with AI: if a script fails to run, copies a complete prompt to the clipboard (PineTS version, actual error, and code) to paste into ChatGPT or Claude. The app does not call any AI.

Extras: watchlist with live prices, local price alerts, Bar Replay, strategy tester (PineTS engine metrics), dark/light theme, and backup.

Tradingspot by TPFX identity (2025 brandbook): white logo on dark backgrounds (black in light theme), also on the chart watermark and screenshots; brand green palette, Montserrat typography, favicon, and loading screen. Logos are in public/brand/.

Prefer to build your own version from scratch? Use the Claude Code prompt in PROMPT-CLAUDE-CODE.md.

Full details: docs/INFORME-FUNCIONALIDADES.md · Pine compatibility: docs/COMPATIBILIDAD-PINE.md · Macro data: docs/DATOS-MACRO.md · Licenses: docs/LICENCIAS.md

Suggested video flow
Open with INICIAR.bat → starts on BTC/USDT 4h with live data.

Switch timeframes (4h → 1h → 1D) and assets from the Watchlist.

Indicators → search and add several (RSI, MACD, Bollinger, EMA, VWAP, etc.).

Draw a trendline (Lines group) and a Fibonacci tool.

Pine Editor → Open → "Tradingspot by TPFX Demo · Trend and signals" → Run.

Paste a public TradingView indicator → Run. If it fails, Adapt with AI → paste the prompt into ChatGPT or Claude → paste the response → Run.

Save to My indicators.

Close the browser, reopen http://localhost:5173: everything is still there.

Automated tests
Bash


npm run typecheck   # strict TypeScript
npm run test:e2e    # Playwright with your installed Google Chrome (real market data)
There are 39 end-to-end tests against real data: loading and real time (spot and perpetuals), all 15 timeframes, indicators, drawings, Pine v5/v6 editor and execution, inputs, request.security, errors, missing data and huge values, Global M2 with official macro data, library, persistence, backup, sandboxed JavaScript mode, "Adapt with AI", alerts, strategies, Bar Replay, watchlist, multi-chart, providers, themes, and progressive history. SMA, EMA, and RSI are compared against an independent implementation, and US M2 against FRED.

The report is saved at tests/.report/index.html. Without Chrome installed: npx playwright install chromium and then set PW_CHANNEL=chromium before npm run test:e2e.

Disclaimer
Personal and educational tool. Signals from sample indicators are programming examples, not investment advice. Hyperliquid HIP-3 prices are prices from those perpetual markets, not official quotes of the underlying asset. Pine Script® is a trademark of TradingView, Inc.; this project is not affiliated with TradingView.
