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
  const clientId = localStorage.getItem('ts:google_client_id') || (window as any).__GOOGLE_CLIENT_ID__;

  if (!clientId) {
    const entered = window.prompt(
      t(
        'To connect REAL Google Sign-In, paste your free Google Client ID (from console.cloud.google.com). Or enter your email to test now:',
        'Para activar la ventana REAL de Google, pega tu Google Client ID gratuito. O ingresa tu email para probar ahora:',
      ),
      '',
    );
    if (!entered) return;
    if (entered.includes('.apps.googleusercontent.com')) {
      localStorage.setItem('ts:google_client_id', entered.trim());
      alert(t('Google Client ID saved! Click Continue with Google again.', '¡Google Client ID guardado! Vuelve a darle clic a Continuar con Google.'));
      return;
    }
    if (entered.includes('@')) {
      const email = entered.trim();
      const name = email.split('@')[0]!.replace(/[._]/g, ' ').toUpperCase();
      const avatar = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}&backgroundColor=51dfc5&textColor=0b0e14`;
      setCurrentUser({ id: 'user-' + Date.now(), name, email, avatar });
      return;
    }
    return;
  }

  // Official Google Sign-In Popup
  if ((window as any).google?.accounts?.id) {
    (window as any).google.accounts.id.initialize({
      client_id: clientId,
      callback: (response: any) => {
        try {
          const base64Url = response.credential.split('.')[1];
          const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
          const payload = JSON.parse(decodeURIComponent(atob(base64).split('').map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')));
          setCurrentUser({
            id: payload.sub,
            name: payload.name || payload.email.split('@')[0],
            email: payload.email,
            avatar: payload.picture || '/brand/tpfx-wolf.png',
          });
        } catch {
          alert('Error al procesar cuenta de Google');
        }
      },
    });
    (window as any).google.accounts.id.prompt();
  } else {
    // Direct Google OAuth2 fallback popup window
    const redirectUri = window.location.origin;
    const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=email%20profile`;
    window.open(url, 'google_login', 'width=500,height=600');
  }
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
        <img class="ts-auth-wolf" src="/brand/tpfx-wolf.png" alt="TPFX">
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
        <img class="ts-account-avatar" src="${user?.avatar || '/brand/tpfx-wolf.png'}" alt="Avatar">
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
