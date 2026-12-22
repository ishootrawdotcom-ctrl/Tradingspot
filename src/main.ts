import { applyPendingCloudRestore, startCloudSync } from './app/firebase';
applyPendingCloudRestore();
import { showAuthModal, getCurrentUser } from './app/auth';
import { getLang, toggleLang, t } from './app/i18n';
import { bootNotice } from './app/boot';
import { VelaWorkspace } from '@luxalgo/vela/workspace';
import { BinanceProvider } from '@luxalgo/vela/providers/binance';
import { CoinbaseProvider } from '@luxalgo/vela/providers/coinbase';
import { HyperliquidProvider } from '@luxalgo/vela/providers/hyperliquid';
import { withThreeDay } from './market/three-day';
import { withFuturesStream } from './market/binance-futures';
import { MacroProvider } from './market/macro';
import { KrakenProvider } from './market/kraken';
import { APP_FORMATTERS } from './app/number-format';
import { registerHistoryAutoload } from './market/history';
import { registerLocale } from '@luxalgo/vela/plugin';
import es from '@luxalgo/vela/locales/es';
import { ES_EXTRA } from './app/locale-es-extra';
import { PineWorkerEngine } from '@luxalgo/vela-pinets';
import { setWorkspace } from './app/app';
import { registerBackup } from './app/backup';
import { registerAppIcons } from './app/icons';
import { registerStatus } from './app/status';
import { WORKSPACE_KEY } from './app/storage';
import { THEME_IDS, registerThemeActions, registerThemes, themeMode, applyThemeMode } from './app/theme';
import { registerWatermarkLogo } from './app/watermark';
import { registerAlerts } from './alerts/alerts';
import { registerIndicatorPicker } from './indicators/picker';
import { registerEditor } from './pine/editor';
import { registerLibraryPanel } from './pine/library-panel';
import { createSandboxedWorker } from './pine/sandbox';
import { onRestoreNotice, registerScriptPersistence } from './pine/scripts';
import { registerReplay } from './replay/replay';
import { registerStrategyTester } from './strategy/tester';
import { registerWatchlistPanel } from './watchlist/panel';
import '@fontsource-variable/montserrat'; // brandbook typeface, bundled locally (OFL-1.1)
import './styles/app.css';

// Contributions register at import time, before the shell is built (Vela SDK rule).
registerLocale(es);
registerLocale(ES_EXTRA);
registerAppIcons();
registerThemes();
registerThemeActions();
registerScriptPersistence();
registerIndicatorPicker();
registerEditor();
registerLibraryPanel();
registerWatchlistPanel();
registerAlerts();
registerReplay();
registerStrategyTester();
registerStatus();
registerBackup();
registerHistoryAutoload();
registerWatermarkLogo();

const mode = themeMode();
document.documentElement.dataset.ocTheme = mode;

const ws = new VelaWorkspace('#app', {
    layout: '1',
    symbol: 'BINANCE:BTCUSDT',
    timeframe: '240',
    bars: 3000,
    live: true,
    theme: THEME_IDS[mode],
    locale: getLang(),
    // Huge values (e.g. a global M2 sum) read compact on the fixed-width price axis.
    formatters: APP_FORMATTERS,
    autofocus: true,
    providers: {
        binance: () => withThreeDay(withFuturesStream(new BinanceProvider())),
        coinbase: () => withThreeDay(new CoinbaseProvider()),
        hyperliquid: () => withThreeDay(new HyperliquidProvider()),
        // Official M2 and exchange-rate series, as in TradingView's ECONOMICS:/FX:/FX_IDC:
        // symbols, downloaded by the local server (server/macro.ts).
        economics: () => new MacroProvider('economics'),
        fx: () => new MacroProvider('fx'),
        fx_idc: () => new MacroProvider('fx_idc'),
    kraken: () => new KrakenProvider(),
    },
    // Both modes use the official, unmodified PineWorkerEngine; its worker is started inside
    // a sandboxed iframe (src/pine/sandbox.ts). One unit per language, so stopping a stuck
    // JavaScript script never takes the Pine scripts down with it.
    engines: {
        pine: () => new PineWorkerEngine({ props: 'strategy', createWorker: () => createSandboxedWorker('pine') }),
        'pinets-js': () => new PineWorkerEngine({ props: 'strategy', createWorker: () => createSandboxedWorker('pinets-js') }),
    },
    defaultLanguage: 'pine',
    timeframes: ['1', '3', '5', '15', '30', '60', '120', '240', '360', '480', '720', 'D', '3D', 'W', 'M'],
    topbar: {
        left: ['oc.brand', 'symbol', 'compare', 'timeframes', 'style', 'indicators', 'oc.editor', 'oc.replay', 'layout', 'undo-redo'],
        right: ['oc.status', 'actions', 'alerts', 'ts.auth', 'ts.community', 'ts.lang', 'oc.theme', 'oc.backup', 'screenshot', 'fullscreen'],
    },
    sidebar: { top: ['oc.watchlist', 'oc.alerts', 'oc.library', 'oc.tester', '|', 'objects', 'dataWindow'] },
    persist: WORKSPACE_KEY,
});
setWorkspace(ws);
startCloudSync();
showAuthModal();

// Mobile Top Bar (only visible on phones <= 768px)
if (!document.getElementById('ts-mobile-bar')) {
  const u = getCurrentUser();
  const mbar = document.createElement('div');
  mbar.id = 'ts-mobile-bar';
  mbar.innerHTML = `
    <button type="button" id="ts-m-brand" class="ts-m-brand">
      <img src="./brand/tpfx-wolf.png" alt="TPFX" class="ts-m-wolf">
      <span>Tradingspot</span>
    </button>
    <div class="ts-m-actions">
      <button type="button" id="ts-m-comm" class="ts-m-btn" title="Community">👥</button>
      <button type="button" id="ts-m-lang" class="ts-m-btn">${getLang().toUpperCase()}</button>
      <button type="button" id="ts-m-theme" class="ts-m-btn">${themeMode() === 'dark' ? '☀️' : '🌙'}</button>
      <button type="button" id="ts-m-auth" class="ts-m-auth">
        ${u ? `<img src="${u.avatar}" class="ts-m-av"><span>${u.name.split(' ')[0]}</span>` : t('Log In', 'Entrar')}
      </button>
    </div>
  `;
  document.body.prepend(mbar);
  mbar.querySelector('#ts-m-brand')?.addEventListener('click', () => {
    document.querySelector<HTMLButtonElement>('button[aria-label*="Free Community"], button[title*="Free Community"], button[aria-label*="Comunidad"], button[title*="Comunidad"]')?.click();
  });
  mbar.querySelector('#ts-m-comm')?.addEventListener('click', () => {
    for (const b of document.querySelectorAll('button')) {
      if (b.textContent?.includes('Free Community') || b.textContent?.includes('Comunidad Gratis')) { b.click(); break; }
    }
  });
  mbar.querySelector('#ts-m-lang')?.addEventListener('click', () => toggleLang());
  mbar.querySelector('#ts-m-theme')?.addEventListener('click', () => {
    applyThemeMode(themeMode() === 'dark' ? 'light' : 'dark');
    const btn = mbar.querySelector('#ts-m-theme');
    if (btn) btn.textContent = themeMode() === 'dark' ? '☀️' : '🌙';
  });
  mbar.querySelector('#ts-m-auth')?.addEventListener('click', () => {
    for (const b of document.querySelectorAll('button')) {
      if (b !== mbar.querySelector('#ts-m-auth') && (b.textContent?.includes('Log In') || b.textContent?.includes('Entrar') || b.textContent?.includes('Guest') || b.textContent?.includes('Invitado') || (u && b.textContent?.includes(u.name.split(' ')[0]!)))) {
        b.click();
        return;
      }
    }
    showAuthModal(true);
  });
}
onRestoreNotice((msg) => ws.toast(msg, 'info', 6000));
if (bootNotice) ws.toast(bootNotice.message, bootNotice.kind, 6000);

void ws.chart.ready().then(() => document.getElementById('oc-splash')?.remove());

(window as unknown as { __ws: VelaWorkspace }).__ws = ws;
