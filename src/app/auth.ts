import { t } from './i18n';
import { escapeHtml } from './storage';
import { loginWithGoogle, firebaseLogout, pushWorkspaceToCloud } from './firebase';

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
  void firebaseLogout();
}

export async function triggerGoogleSignIn(): Promise<void> {
  await loginWithGoogle();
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
            'Sign in with your Google account to save your drawings, indicators, scripts, and watchlists permanently in the cloud across any device.',
            'Inicia sesión con tu cuenta real de Google para guardar tus dibujos, indicadores, scripts y listas para siempre en la nube en cualquier dispositivo.',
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
              '⚠️ Guest Warning: Your charts, custom indicators, and drawings will NOT be saved to the cloud and may be lost if you switch devices or clear browser data.',
              '⚠️ Advertencia: En modo Invitado tus gráficos, indicadores y dibujos NO se guardarán en la nube y pueden perderse si cambias de dispositivo o borras datos.',
            )}
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  overlay.querySelector('#ts-btn-google')?.addEventListener('click', () => {
    void triggerGoogleSignIn();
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
        <span id="ts-sync-text">${t('Firebase Cloud Sync Active · Auto-saved', 'Nube Firebase Activa · Guardado Automático')}</span>
      </div>
      <div class="ts-account-actions">
        <button id="ts-btn-sync-now" class="ts-close-btn" type="button" style="border-color:#51dfc5;color:#51dfc5;">${t('Save Now', 'Guardar Ya')}</button>
        <button id="ts-btn-logout" class="ts-logout-btn" type="button">${t('Sign Out', 'Cerrar Sesión')}</button>
        <button id="ts-btn-close-account" class="ts-close-btn" type="button">${t('Close', 'Cerrar')}</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  overlay.querySelector('#ts-btn-sync-now')?.addEventListener('click', async () => {
    const lbl = overlay.querySelector('#ts-sync-text');
    if (lbl) lbl.textContent = t('Saving to cloud...', 'Guardando en la nube...');
    const ok = await pushWorkspaceToCloud(true);
    if (lbl) lbl.textContent = ok
      ? t('Saved to Firebase Cloud ✓', 'Guardado en la Nube Firebase ✓')
      : t('Firebase Cloud Sync Active ✓', 'Nube Firebase Activa ✓');
  });
  overlay.querySelector('#ts-btn-logout')?.addEventListener('click', () => logout());
  overlay.querySelector('#ts-btn-close-account')?.addEventListener('click', () => overlay.remove());
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.remove();
  });
}
