import { t } from '../app/i18n';
// Watchlists: several named lists of symbols, starred favorites and the sort order.
import { Emitter, load, save, uid } from '../app/storage';
import { normalizeSymbol } from '../market/feed';

export interface WatchList {
    id: string;
    name: string;
    symbols: string[];
}

export type SortMode = 'manual' | 'name' | 'change' | 'price';

interface State {
    lists: WatchList[];
    activeId: string;
    favorites: string[];
    sort: SortMode;
}

const CRYPTO = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'HYPEUSDT', 'ZECUSDT', 'DOGEUSDT', 'LINKUSDT', 'AVAXUSDT', 'ADAUSDT', 'TRXUSDT', 'SUIUSDT', 'BCHUSDT', 'DOTUSDT', 'LTCUSDT', 'NEARUSDT', 'AAVEUSDT', 'PEPEUSDT', 'ENAUSDT'].map((t) => `BINANCE:${t}`);

/** Traditional markets as Hyperliquid HIP-3 perpetuals (prices of perpetual contracts, not of the official index/stock). */
export const TRADITIONAL: Array<{ symbol: string; label: string }> = [
    { symbol: 'HYPERLIQUID:xyz:SP500', label: 'S&P 500' },
    { symbol: 'HYPERLIQUID:xyz:XYZ100', label: 'Nasdaq 100' },
    { symbol: 'HYPERLIQUID:xyz:DXY', label: t("US Dollar Index (DXY)", "Índice dólar (DXY)") },
    { symbol: 'HYPERLIQUID:xyz:GOLD', label: t("Gold", "Oro") },
    { symbol: 'HYPERLIQUID:xyz:SILVER', label: t("Silver", "Plata") },
    { symbol: 'HYPERLIQUID:xyz:CL', label: t("WTI Crude Oil", "Petróleo WTI") },
    { symbol: 'HYPERLIQUID:xyz:EUR', label: 'EUR/USD' },
    { symbol: 'HYPERLIQUID:xyz:AAPL', label: 'Apple' },
    { symbol: 'HYPERLIQUID:xyz:NVDA', label: 'NVIDIA' },
    { symbol: 'HYPERLIQUID:xyz:TSLA', label: 'Tesla' },
    { symbol: 'HYPERLIQUID:xyz:MSTR', label: 'Strategy (MSTR)' },
];

const DEFAULTS = (): State => ({
    lists: [
        { id: 'crypto', name: t("Crypto Majors", "Cripto principal"), symbols: CRYPTO },
        { id: 'perps', name: t("Perpetuals", "Perpetuos"), symbols: ['BINANCE:BTCUSDT.P', 'BINANCE:ETHUSDT.P', 'BINANCE:SOLUSDT.P', 'HYPERLIQUID:BTC', 'HYPERLIQUID:ETH', 'HYPERLIQUID:HYPE', 'COINBASE:BTC-USD', 'COINBASE:ETH-USD'] },
      { id: 'forex', name: 'Forex (Spot Live)', symbols: ['KRAKEN:EURUSD', 'KRAKEN:GBPUSD', 'KRAKEN:USDJPY', 'KRAKEN:USDCHF', 'KRAKEN:AUDUSD', 'KRAKEN:USDCAD', 'KRAKEN:EURGBP', 'KRAKEN:EURJPY', 'KRAKEN:AUDJPY', 'KRAKEN:EURAUD', 'KRAKEN:EURCAD', 'KRAKEN:EURCHF', 'KRAKEN:PAXGUSD'] },
      { id: 'tradfi', name: t("Traditional Markets (HIP-3)", "Mercados tradicionales (HIP-3)"), symbols: TRADITIONAL.map((t) => t.symbol) },
    ],
    activeId: 'crypto',
    favorites: ['BINANCE:BTCUSDT', 'BINANCE:ETHUSDT', 'BINANCE:SOLUSDT'],
    sort: 'manual',
});

export const watchChanged = new Emitter<void>();
let state: State | null = null;

function get(): State {
    if (!state) {
        const s = load<State | null>('watchlists', null);
        state = s && Array.isArray(s.lists) && s.lists.length ? s : DEFAULTS();
    state.lists = state.lists.filter((l) => l.id !== 'futures' && !l.symbols.some((x) => x.startsWith('YAHOO:')));
    const defMap = new Map(DEFAULTS().lists.map((d) => [d.id, d.name]));
    for (const l of state.lists) { const nm = defMap.get(l.id); if (nm) l.name = nm; }
    for (const d of DEFAULTS().lists) {
      if (!state.lists.some((l) => l.id === d.id)) state.lists.push(d);
    }
        state.favorites ??= [];
        state.sort ??= 'manual';
        if (!state.lists.some((l) => l.id === state!.activeId)) state.activeId = state.lists[0]!.id;
    }
    return state;
}

function commit(): void {
    save('watchlists', state);
    watchChanged.emit();
}

export const lists = (): WatchList[] => get().lists;
export const activeList = (): WatchList => get().lists.find((l) => l.id === get().activeId) ?? get().lists[0]!;
export const sortMode = (): SortMode => get().sort;
export const favorites = (): Set<string> => new Set(get().favorites);
export const labelOf = (symbol: string): string | undefined => TRADITIONAL.find((t) => t.symbol === symbol)?.label;

/** Every symbol in any list plus favorites (what the feed must stream). */
export function allSymbols(): string[] {
    const set = new Set<string>(get().favorites);
    for (const l of get().lists) for (const s of l.symbols) set.add(s);
    return [...set];
}

export function setActive(id: string): void {
    get().activeId = id;
    commit();
}

export function setSort(mode: SortMode): void {
    get().sort = mode;
    commit();
}

export function addSymbol(symbol: string, listId = activeList().id): boolean {
    const l = get().lists.find((x) => x.id === listId);
    const s = normalizeSymbol(symbol);
    if (!l || l.symbols.includes(s)) return false;
    l.symbols.push(s);
    commit();
    return true;
}

export function removeSymbol(symbol: string, listId = activeList().id): void {
    const l = get().lists.find((x) => x.id === listId);
    if (!l) return;
    l.symbols = l.symbols.filter((s) => s !== symbol);
    commit();
}

export function moveSymbol(symbol: string, delta: number, listId = activeList().id): void {
    const l = get().lists.find((x) => x.id === listId);
    if (!l) return;
    const i = l.symbols.indexOf(symbol);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= l.symbols.length) return;
    [l.symbols[i], l.symbols[j]] = [l.symbols[j]!, l.symbols[i]!];
    commit();
}

export function toggleFavorite(symbol: string): void {
    const f = new Set(get().favorites);
    if (f.has(symbol)) f.delete(symbol);
    else f.add(symbol);
    get().favorites = [...f];
    commit();
}

export function createList(name: string): WatchList {
    const l = { id: uid('w'), name, symbols: [] };
    get().lists.push(l);
    get().activeId = l.id;
    commit();
    return l;
}

export function renameList(id: string, name: string): void {
    const l = get().lists.find((x) => x.id === id);
    if (!l) return;
    l.name = name;
    commit();
}

export function deleteList(id: string): void {
    if (get().lists.length <= 1) return;
    get().lists = get().lists.filter((l) => l.id !== id);
    if (get().activeId === id) get().activeId = get().lists[0]!.id;
    commit();
}

/** Backup support. */
export const exportWatchlists = (): State => JSON.parse(JSON.stringify(get())) as State;
export function importWatchlists(raw: unknown): boolean {
    const s = raw as State | null;
    if (!s || !Array.isArray(s.lists) || !s.lists.every((l) => l && typeof l.name === 'string' && Array.isArray(l.symbols))) return false;
    state = { lists: s.lists, activeId: s.activeId, favorites: Array.isArray(s.favorites) ? s.favorites : [], sort: s.sort ?? 'manual' };
    commit();
    return true;
}
