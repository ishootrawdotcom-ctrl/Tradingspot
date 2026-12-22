import { getCurrentUser, isGuestMode, showAuthModal, showUserAccountModal } from './auth';
import { getLang, toggleLang, t } from './i18n';
// Visual identity: Tradingspot by TPFX dark/light themes (Vela's theme registry), the brand button and
// the theme toggle in the topbar, and the "Acerca de" dialog with versions and attributions.
import { createTheme, registerTheme } from '@luxalgo/vela';
import { registerWidgetAction, type WidgetContext } from '@luxalgo/vela/plugin';
import { Dialog } from '@luxalgo/vela/ui';
import { workspace, VERSIONS } from './app';
import { load, save } from './storage';

export type ThemeMode = 'dark' | 'light';
export const THEME_IDS: Record<ThemeMode, string> = { dark: 'tradingspot-dark', light: 'tradingspot-light' };

/** Tradingspot by TPFX brandbook 2025: color palette (dark to light) and the gradient's mint end. */
export const BRAND = {
    ink: '#041111',
    ink2: '#0D1916',
    deep: '#042320',
    pine: '#02403B',
    teal: '#027268',
    green: '#25A091',
    mint: '#51DFC5',
} as const;

/** Montserrat is the brandbook's text face. It styles the app's chrome only: the chart canvas
 *  keeps the narrower system sans so prices still fit the fixed-width price axis. */
export const BRAND_FONT = "'Montserrat Variable', Montserrat, 'Segoe UI', system-ui, sans-serif";

export function registerThemes(): void {
    registerTheme({
        id: THEME_IDS.dark,
        label: t("Tradingspot by TPFX Dark", "Tradingspot by TPFX oscuro"),
        theme: createTheme({
            base: 'dark',
            accent: BRAND.green,
            radius: 'md',
            colors: {
        background: '#E0E3EB',
        grid: 'rgba(0, 0, 0, 0.06)',
        border: '#000000',
        up: '#84B88A',
        down: '#000000',
        accent: '#84B88A',
      },
            tokens: { font: BRAND_FONT, 'accent-bright': '#2EB5A3', 'fg-on-fill': '#FFFFFF', 'surface-elev': BRAND.ink2, 'surface-overlay': BRAND.ink2 },
        }),
    });
    registerTheme({
        id: THEME_IDS.light,
        label: t("Tradingspot by TPFX Light", "Tradingspot by TPFX claro"),
        theme: createTheme({
            base: 'light',
            accent: BRAND.teal,
            radius: 'md',
            colors: {
        background: '#E0E3EB',
        grid: 'rgba(0, 0, 0, 0.06)',
        border: '#000000',
        up: '#84B88A',
        down: '#000000',
        accent: '#84B88A',
      },
            tokens: { font: BRAND_FONT, 'accent-bright': '#03857A', 'fg-on-fill': '#FFFFFF' },
        }),
    });
}

export const themeMode = (): ThemeMode => load<ThemeMode>('theme', 'dark');

export function applyThemeMode(mode: ThemeMode): void {
    save('theme', mode);
    document.documentElement.dataset.ocTheme = mode;
    workspace()?.setTheme(THEME_IDS[mode]);
}

function aboutDialog(ctx: WidgetContext): void {
    const body = document.createElement('div');
    body.className = 'oc-about';
    body.innerHTML = `
    <div class="oc-about-head">
      <span class="oc-about-logo"></span>
      <img class="ts-about-wolf" src="./brand/tpfx-wolf.png" alt="TPFX">
      <div><b>Tradingspot by TPFX</b><small>v${VERSIONS.app} · ${t('free & open access', 'uso personal, gratuito')}</small></div>
    </div>
    <p>${t(
      'Technical analysis platform. Public live market data from Binance, Coinbase, Hyperliquid and Kraken (no API keys required).',
      'Plataforma de análisis técnico. Datos de mercado públicos de Binance, Coinbase, Hyperliquid y Kraken (sin claves de API).',
    )}</p>
    <div class="ts-creator-card">
      <img class="ts-creator-avatar" src="./brand/eduardo.jpg" alt="Eduardo Rincón">
      <div class="ts-creator-info">
        <div class="ts-creator-name">Eduardo Rincón <span class="ts-badge">TPFX</span></div>
        <div class="ts-creator-role">${t('Trader & Founder · Team Profits FX', 'Trader y Fundador · Team Profits FX')}</div>
        <p class="ts-creator-bio">${t(
          'Welcome to my free trading platform. Built so every trader can analyze Nasdaq, Forex, Crypto & Commodities with zero limits.',
          'Bienvenido a mi plataforma gratuita. Creada para que cualquier trader analice Nasdaq, Forex, Cripto y Commodities sin límites.',
        )}</p>
      </div>
    </div>
    <div class="ts-community-actions">
      <a class="ts-cta-btn ts-cta-tg" href="https://t.me/+dJBq3jsXzpI4Mjkx" target="_blank" rel="noopener noreferrer">${t('Join Free Telegram Community', 'Unirme al Telegram Gratis')}</a>
      <a class="ts-cta-btn ts-cta-web" href="https://www.teamprofitsfx.com" target="_blank" rel="noopener noreferrer">www.teamprofitsfx.com</a>
    </div>`;
    const dlg = new Dialog({ title: t("About Tradingspot by TPFX", "Acerca de Tradingspot by TPFX"), content: body, host: ctx.host, closeOnBackdrop: true, onOpenChange: (o) => !o && setTimeout(() => dlg.destroy(), 300) });
    dlg.show();
}

function communityDialog(ctx: WidgetContext): void {
  const body = document.createElement('div');
  body.className = 'oc-about';
  body.innerHTML = `
    <div class="oc-about-head">
      <img class="ts-about-wolf" src="./brand/tpfx-wolf.png" alt="TPFX">
      <div><b>${t('Free Trading Community · TPFX', 'Comunidad Gratuita de Trading · TPFX')}</b><small>Tradingspot by TPFX</small></div>
    </div>
    <div class="ts-creator-card">
      <img class="ts-creator-avatar" src="./brand/eduardo.jpg" alt="Eduardo Rincón">
      <div class="ts-creator-info">
        <div class="ts-creator-name">Eduardo Rincón <span class="ts-badge">TPFX</span></div>
        <div class="ts-creator-role">${t('Trader & Founder · Team Profits FX', 'Trader y Fundador · Team Profits FX')}</div>
        <p class="ts-creator-bio">${t(
          'Welcome to my free trading platform. Built so every trader can analyze Nasdaq, Forex, Crypto & Commodities with zero limits.',
          'Bienvenido a mi plataforma gratuita. Creada para que cualquier trader analice Nasdaq, Forex, Cripto y Commodities sin límites.',
        )}</p>
      </div>
    </div>
    <div class="ts-community-actions">
      <a class="ts-cta-btn ts-cta-tg" href="https://t.me/+dJBq3jsXzpI4Mjkx" target="_blank" rel="noopener noreferrer">${t('Join Free Telegram Community', 'Unirme al Telegram Gratis')}</a>
      <a class="ts-cta-btn ts-cta-web" href="https://www.teamprofitsfx.com" target="_blank" rel="noopener noreferrer">www.teamprofitsfx.com</a>
    </div>`;
  const dlg = new Dialog({
    title: t('Free Community & Creator', 'Comunidad Gratuita y Creador'),
    content: body,
    host: ctx.host,
    closeOnBackdrop: true,
    onOpenChange: (o) => !o && setTimeout(() => dlg.destroy(), 300),
  });
  dlg.show();
}

export function registerThemeActions(): void {
    registerWidgetAction({
        id: 'oc.brand',
        target: 'topbar',
        align: 'left',
        order: -1000,
        icon: 'oc-logo',
        label: 'Tradingspot by TPFX',
        run: (ctx) => aboutDialog(ctx),
    });
    registerWidgetAction({
        id: 'ts.auth',
    target: 'topbar',
    label: getCurrentUser() ? getCurrentUser()!.name.split(' ')[0]! : t('Log In', 'Entrar'),
    run: () => {
      if (getCurrentUser()) showUserAccountModal();
      else showAuthModal(true);
    },
  });
  registerWidgetAction({
    id: 'ts.community',
    target: 'topbar',
    icon: 'ts-community',
    label: t('Free Community', 'Comunidad Gratis'),
    run: (ctx) => communityDialog(ctx),
  });
  registerWidgetAction({
    id: 'ts.lang',
    target: 'topbar',
    icon: 'ts-lang',
    label: getLang() === 'es' ? 'ES' : 'EN',
    run: () => toggleLang(),
  });
  registerWidgetAction({
    id: 'oc.theme',
        target: 'topbar',
        icon: 'oc-sun',
        iconOnly: true,
        label: t("Toggle dark/light theme", "Cambiar tema claro/oscuro"),
        run: () => applyThemeMode(themeMode() === 'dark' ? 'light' : 'dark'),
    });
}
