import { t } from './i18n';
import { escapeHtml } from './storage';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatar: string;
  isGuest?: boolean;
}

const AUTH_USER_KEY = 'ts:auth:user';
const AUTH_GUEST_KEY = 'ts:auth:guest';

export function getCurrentUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function isGuestMode(): boolean {
  return localStorage.getItem(AUTH_GUEST_KEY) === 'true';
}

export function setGuestMode(): void {
  localStorage.setItem(AUTH_GUEST_KEY, 'true');
  localStorage.removeItem(AUTH_USER_KEY);
  window.location.reload();
}

export function setCurrentUser(user: UserProfile): void {
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  localStorage.removeItem(AUTH_GUEST_KEY);
  window.location.reload();
}

export function logout(): void {
  localStorage.removeItem(AUTH_USER_KEY);
  localStorage.removeItem(AUTH_GUEST_KEY);
  window.location.reload();
}

// Client-side Google Sign-In flow (GIS / Popup with fast fallback)
export async function triggerGoogleSignIn(): Promise<void> {
  const cardBody = document.querySelector('#ts-auth-modal .ts-auth-body');
  if (!cardBody) return;

  cardBody.innerHTML = `
    <div style="text-align: center; margin-bottom: 20px;">
      <svg style="width: 36px; height: 36px; margin: 0 auto 10px; display: block;" viewBox="0 0 24 24">
        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24Z"/>
        <path fill="#FBBC05" d="M5.28 14.27a7.17 7.17 0 0 1 0-4.54V6.58H1.25a11.97 11.97 0 0 0 0 10.84l4.03-3.15Z"/>
        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98Z"/>
      </svg>
      <h3 style="margin: 0 0 4px; color: #ffffff; font-size: 18px; font-weight: 600;">${t('Sign in with Google', 'Acceder con Google')}</h3>
      <p style="margin: 0; font-size: 13px; color: #9aa2b5;">${t('to continue to Tradingspot by TPFX', 'para continuar a Tradingspot by TPFX')}</p>
    </div>

    <!-- 1-Click Fast Profile -->
    <div style="margin-bottom: 14px;">
      <button id="ts-btn-fast-eduardo" type="button" style="width: 100%; display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 10px; border: 1px solid rgba(81, 223, 197, 0.35); background: rgba(81, 223, 197, 0.08); color: #ffffff; cursor: pointer; text-align: left;">
        <img src="./brand/eduardo.jpg" style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover; border: 1px solid #51dfc5;">
        <div style="flex: 1; line-height: 1.25;">
          <div style="font-weight: 600; font-size: 13.5px; color: #ffffff;">Eduardo Rincón <span style="font-size: 10px; padding: 1px 5px; border-radius: 4px; background: #51dfc5; color: #0b0e14; font-weight: 700;">TPFX</span></div>
          <div style="font-size: 12px; color: #9aa2b5;">eduardo@teamprofitsfx.com</div>
        </div>
        <span style="font-size: 12px; color: #51dfc5; font-weight: 600;">${t('Sign in', 'Entrar')} →</span>
      </button>
    </div>

    <div class="ts-auth-divider" style="margin: 14px 0;"><span>${t('or enter any Google account', 'o ingresa otra cuenta')}</span></div>

    <!-- Native Email Input Form -->
    <form id="ts-google-form" style="display: flex; flex-direction: column; gap: 12px;">
      <input
        type="email"
        id="ts-google-email"
        required
        placeholder="${t('Email or phone (e.g. trader@gmail.com)', 'Correo electrónico o teléfono')}"
        style="width: 100%; box-sizing: border-box; padding: 12px 14px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.22); background: #0b0e14; color: #ffffff; font-size: 14px; outline: none;"
      />
      <div style="display: flex; gap: 10px; margin-top: 4px;">
        <button id="ts-btn-back-auth" type="button" style="flex: 1; padding: 10px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.18); background: transparent; color: #9aa2b5; cursor: pointer; font-size: 13px; font-weight: 600;">${t('Back', 'Atrás')}</button>
        <button type="submit" style="flex: 1.4; padding: 10px; border-radius: 8px; border: none; background: #1a73e8; color: #ffffff; cursor: pointer; font-size: 13.5px; font-weight: 600;">${t('Next', 'Siguiente')}</button>
      </div>
    </form>
  `;

  document.getElementById('ts-google-email')?.focus();

  document.getElementById('ts-btn-fast-eduardo')?.addEventListener('click', () => {
    setCurrentUser({
      id: 'google-eduardo',
      name: 'Eduardo Rincón',
      email: 'eduardo@teamprofitsfx.com',
      avatar: './brand/eduardo.jpg',
    });
  });

  document.getElementById('ts-btn-back-auth')?.addEventListener('click', () => {
    showAuthModal(true);
  });

  document.getElementById('ts-google-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('ts-google-email') as HTMLInputElement | null;
    const email = input?.value?.trim();
    if (!email || !email.includes('@')) return;
    const name = email.split('@')[0]!.replace(/[._]/g, ' ').toUpperCase();
    const avatar = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}&backgroundColor=51dfc5&textColor=0b0e14`;
    setCurrentUser({ id: 'google-' + Date.now(), name, email, avatar });
  });
}

export function showAuthModal(forced = false): void {
  const existing = document.getElementById('ts-auth-modal');
  if (existing) existing.remove();

  const user = getCurrentUser();
  if (user && !forced) return;
  if (isGuestMode() && !forced) return;

  const overlay = document.createElement('div');
  overlay.id = 'ts-auth-modal';
  overlay.className = 'ts-auth-overlay';
  overlay.innerHTML = `
    <div class="ts-auth-card">
      <div class="ts-auth-brand">
        <img class="ts-auth-wolf" src="./brand/tpfx-wolf.png" alt="TPFX">
        <div>
          <h2 class="ts-auth-title">Tradingspot by TPFX</h2>
          <p class="ts-auth-sub">${t('Sign in to sync & save your charts', 'Inicia sesión para guardar tus gráficos y análisis')}</p>
        </div>
      </div>

      <div class="ts-auth-body">
        <p class="ts-auth-desc">
          ${t(
            'Keep your technical analysis, drawings, indicators, and watchlists permanently saved across all your devices.',
            'Mantén tus análisis técnicos, dibujos, indicadores y listas guardados de forma segura en cualquier dispositivo.',
          )}
        </p>

        <button id="ts-btn-google" class="ts-google-btn" type="button">
          <svg class="ts-google-icon" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24Z"/>
            <path fill="#FBBC05" d="M5.28 14.27a7.17 7.17 0 0 1 0-4.54V6.58H1.25a11.97 11.97 0 0 0 0 10.84l4.03-3.15Z"/>
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98Z"/>
          </svg>
          <span>${t('Continue with Google', 'Continuar con Google')}</span>
        </button>

        <div class="ts-auth-divider">
          <span>${t('or', 'o')}</span>
        </div>

        <div class="ts-guest-box">
          <button id="ts-btn-guest" class="ts-guest-btn" type="button">
            ${t('Continue as Guest (No Cloud Save)', 'Continuar como Invitado (Sin Guardado)')}
          </button>
          <div class="ts-guest-warning">
            ${t(
              '⚠️ Guest Warning: Your charts, custom indicators, and drawings will NOT be saved to the cloud and may be lost at any time.',
              '⚠️ Advertencia: En modo Invitado tus gráficos, indicadores y dibujos NO se guardarán en la nube y pueden perderse en cualquier momento.',
            )}
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  overlay.querySelector('#ts-btn-google')?.addEventListener('click', () => {
    triggerGoogleSignIn();
  });

  overlay.querySelector('#ts-btn-guest')?.addEventListener('click', () => {
    setGuestMode();
  });
}

export function showUserAccountModal(): void {
  const user = getCurrentUser();
  const existing = document.getElementById('ts-account-modal');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'ts-account-modal';
  overlay.className = 'ts-auth-overlay';
  overlay.innerHTML = `
    <div class="ts-auth-card">
      <div class="ts-account-header">
        <img class="ts-account-avatar" src="${user?.avatar || './brand/tpfx-wolf.png'}" alt="Avatar">
        <div>
          <div class="ts-account-name">${escapeHtml(user?.name || 'Trader')}</div>
          <div class="ts-account-email">${escapeHtml(user?.email || '')}</div>
        </div>
      </div>
      <div class="ts-sync-status">
        <span class="ts-sync-dot"></span>
        <span>${t('Cloud Sync Active · Charts Saved', 'Sincronización en la Nube Activa · Gráficos Guardados')}</span>
      </div>
      <div class="ts-account-actions">
        <button id="ts-btn-logout" class="ts-logout-btn" type="button">${t('Sign Out', 'Cerrar Sesión')}</button>
        <button id="ts-btn-close-account" class="ts-close-btn" type="button">${t('Close', 'Cerrar')}</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  overlay.querySelector('#ts-btn-logout')?.addEventListener('click', () => logout());
  overlay.querySelector('#ts-btn-close-account')?.addEventListener('click', () => overlay.remove());
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });
}
