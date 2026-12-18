// Asset tabs, like TradingView's: a row of tabs over the chart (BTCUSDT | ETHUSDT | … | +),
// each one a whole chart of its own — symbol, timeframe, layout, indicators and drawings —
// that comes back exactly as it was left when its tab is clicked again.
//
// Storage: the active tab IS the workspace Vela already persists (WORKSPACE_KEY); every other
// tab keeps the `getState()` document it had when it was left, under its own key
// (`oc.tab.<id>`, so no single stored value grows with the number of tabs), plus the index
// `oc.tabs`. All of them are `oc.*` keys, so the backup and the account sync carry them.
// Shared preferences (favorite tools and timeframes, tool settings, indicator templates,
// panels, time zone) are not per tab: a switch keeps the current ones.
import type { VelaWorkspace } from '@luxalgo/vela/workspace';
import { whenWorkspace } from './app';
import { themeMode, type ThemeMode } from './theme';
import { load, remove, save, uid } from './storage';
import { confirmDialog, h } from './ui';

interface Tab {
    id: string;
    label: string;
    /** The theme the tab was left in: its charts' colors come back with its state. */
    theme?: ThemeMode;
}
interface TabsIndex {
    active: string;
    tabs: Tab[];
}
type State = ReturnType<VelaWorkspace['getState']>;

const INDEX = 'tabs';
const stateKey = (id: string): string => `tab.${id}`;
const MAX_TABS = 12;
const SHARED = ['timezone', 'favorites', 'timeframeFavorites', 'drawingTools', 'indicatorPresets', 'panels'] as const;
/** Theme tokens the strip borrows from the workspace (it lives outside its root). */
const TOKENS = ['--vela-bg', '--vela-surface', '--vela-fg', '--vela-fg-muted', '--vela-fg-bright', '--vela-border', '--vela-border-faint', '--vela-hover', '--vela-accent'];

/** An empty user-drawings document (an absent one would keep the chart's drawings). */
const EMPTY_DRAWINGS = { version: 1, drawings: [] };

/**
 * A chart's colors that come from the theme. A restored renderer config pins every color it
 * carries (a later theme switch no longer reaches them), so a tab left in the other theme
 * comes back without them and its charts keep the current theme's.
 */
const THEME_COLORS: ReadonlyArray<readonly string[]> = [
    ['layout', 'background'],
    ['layout', 'textColor'],
    ['grid', 'vertLines', 'color'],
    ['grid', 'horzLines', 'color'],
    ['crosshair', 'color'],
    ['crosshair', 'labelBackground'],
    ['priceScale', 'borderColor'],
    ['panes', 'separatorColor'],
];

function withoutThemeColors(chart: unknown): unknown {
    const copy = JSON.parse(JSON.stringify(chart)) as { rendererConfig?: Record<string, unknown> };
    for (const path of THEME_COLORS) {
        let node: unknown = copy.rendererConfig;
        for (const k of path.slice(0, -1)) node = node && typeof node === 'object' ? (node as Record<string, unknown>)[k] : undefined;
        if (node && typeof node === 'object') delete (node as Record<string, unknown>)[path[path.length - 1]!];
    }
    return copy;
}

const shortSymbol = (symbol: string): string => symbol.split(':').pop() || symbol;

function drawingCount(doc: unknown): number {
    if (Array.isArray(doc)) return doc.length;
    const list = (doc as { drawings?: unknown } | null)?.drawings;
    return Array.isArray(list) ? list.length : 0;
}

export function registerTabs(): void {
    void whenWorkspace().then(mount);
}

function mount(ws: VelaWorkspace): void {
    const app = document.getElementById('app');
    if (!app) return;

    const currentLabel = (): string => shortSymbol(ws.active.symbol);
    let idx = load<TabsIndex | null>(INDEX, null);
    if (!idx || !Array.isArray(idx.tabs) || !idx.tabs.length || !idx.tabs.some((t) => t.id === idx!.active)) {
        const id = uid('t');
        idx = { active: id, tabs: [{ id, label: currentLabel() }] };
        save(INDEX, idx);
    }
    const store = (): void => save(INDEX, idx);
    const activeTab = (): Tab => idx!.tabs.find((t) => t.id === idx!.active)!;

    const strip = h('div.oc-tabs', { role: 'tablist', 'aria-label': 'Pestañas de activos' });
    document.body.insertBefore(strip, app);
    document.body.classList.add('oc-has-tabs');
    ws.resize();

    const copyTheme = (): void => {
        const cs = getComputedStyle(ws.root);
        for (const t of TOKENS) strip.style.setProperty(t, cs.getPropertyValue(t));
    };
    new MutationObserver(() => requestAnimationFrame(copyTheme)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-oc-theme'] });

    /** Leaves the active tab (its state saved unless `discard`) and opens `next`. */
    const open = (next: string, state: unknown, discard = false): void => {
        const current = ws.getState();
        if (!discard) {
            save(stateKey(idx!.active), current);
            activeTab().theme = themeMode();
        }
        const target = idx!.tabs.find((t) => t.id === next);
        idx!.active = next;
        if (state) {
            const doc = { ...(state as State) } as Record<string, unknown>;
            for (const k of SHARED) {
                if (current[k] === undefined) delete doc[k];
                else doc[k] = current[k];
            }
            if (target?.theme !== themeMode() && Array.isArray(doc.charts)) doc.charts = doc.charts.map(withoutThemeColors);
            ws.applyState(doc);
        }
        if (target) delete target.theme;
        store();
        remove(stateKey(next));
        render();
    };

    const select = (id: string): void => {
        if (id === idx!.active) return;
        open(id, load<unknown>(stateKey(id), null));
    };

    const add = (): void => {
        if (idx!.tabs.length >= MAX_TABS) {
            ws.toast(`Puedes tener hasta ${MAX_TABS} pestañas.`, 'info');
            return;
        }
        // A fresh chart: one panel with the active chart's market, style and indicators,
        // without its drawings. The symbol search opens to choose the asset.
        const current = ws.getState();
        const base = current.charts.find((c) => c.id === current.activeCellId) ?? current.charts[0];
        const id = uid('t');
        idx!.tabs.push({ id, label: currentLabel() });
        const fresh = base ? { ...current, layout: '1', activeCellId: 'c1', charts: [{ ...base, id: 'c1', drawings: EMPTY_DRAWINGS }] } : null;
        open(id, fresh);
        ws.context().openSymbolSearch();
    };

    const close = async (id: string): Promise<void> => {
        if (idx!.tabs.length < 2) return;
        const i = idx!.tabs.findIndex((t) => t.id === id);
        const tab = idx!.tabs[i];
        if (!tab) return;
        const isActive = id === idx!.active;
        const drawings = isActive
            ? ws.cells().reduce((n, c) => n + c.chart.drawings.all().length, 0)
            : (load<State | null>(stateKey(id), null)?.charts ?? []).reduce((n, c) => n + drawingCount(c.drawings), 0);
        if (drawings > 0) {
            const what = drawings === 1 ? 'se pierde su dibujo' : `se pierden sus ${drawings} dibujos`;
            const ok = await confirmDialog(ws.root, 'Cerrar pestaña', `Al cerrar la pestaña de ${tab.label} ${what}.`, 'Cerrar', true);
            if (!ok) return;
        }
        idx!.tabs.splice(i, 1);
        if (isActive) {
            const next = idx!.tabs[Math.min(i, idx!.tabs.length - 1)]!;
            open(next.id, load<unknown>(stateKey(next.id), null), true);
        } else {
            remove(stateKey(id));
            store();
            render();
        }
    };

    function render(): void {
        strip.replaceChildren(
            ...idx!.tabs.map((t) => {
                const on = t.id === idx!.active;
                const tab = h('div.oc-tab', { role: 'tab', 'aria-selected': on ? 'true' : 'false', tabindex: on ? '0' : '-1', title: t.label, 'data-tab': t.id });
                tab.append(h('span.oc-tab-label', { text: t.label }));
                if (idx!.tabs.length > 1) {
                    const x = h('button.oc-tab-close', { type: 'button', 'aria-label': `Cerrar ${t.label}`, title: 'Cerrar pestaña', text: '×' });
                    x.addEventListener('click', (e) => {
                        e.stopPropagation();
                        void close(t.id);
                    });
                    tab.append(x);
                }
                tab.addEventListener('click', () => select(t.id));
                tab.addEventListener('auxclick', (e) => e.button === 1 && void close(t.id));
                tab.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && select(t.id));
                return tab;
            }),
            (() => {
                const plus = h('button.oc-tab-add', { type: 'button', 'aria-label': 'Nueva pestaña', title: 'Nueva pestaña (otro activo)', text: '+' });
                plus.addEventListener('click', add);
                return plus;
            })(),
        );
        strip.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    // The active tab's name follows its chart (symbol search, watchlist, active panel).
    const relabel = (): void => {
        const label = currentLabel();
        const tab = activeTab();
        if (tab.label === label) return;
        tab.label = label;
        store();
        render();
    };
    ws.on('state:changed', relabel);
    ws.on('cell:active', relabel);

    copyTheme();
    render();
    relabel();
}
