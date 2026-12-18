// The current price, large, right under the symbol name in each chart's legend (the status
// line), so it can be read without looking for the label on the price axis.
//
// The legend's OHLC values follow the crosshair; the price shown here does not. While the
// pointer is off the chart, the legend shows the latest bar, so its close (already formatted
// with the chart's precision) is taken from there. Live ticks (`bar` events) keep it current
// in between and while the pointer is on the chart, with the same number of decimals; they
// win over the legend while they keep coming (the legend repaints less often).
import type { Vela } from '@luxalgo/vela';
import { whenWorkspace } from './app';

interface Quote {
    text: string;
    up: boolean;
    decimals: number;
    /** When a live tick set it (0 = read from the legend). */
    tickAt: number;
}

/** Live ticks win over the legend (which repaints less often) for this long. */
const TICK_FRESH_MS = 5000;

const quotes = new WeakMap<Vela, Quote | null>();
const bound = new WeakSet<Vela>();
const formats = new Map<number, Intl.NumberFormat>();

function format(value: number, decimals: number): string {
    let nf = formats.get(decimals);
    if (!nf) {
        nf = new Intl.NumberFormat('es', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
        formats.set(decimals, nf);
    }
    return nf.format(value);
}

/** "45.890,09" → 45890.09 (the legend's Spanish formatting). */
function parse(text: string): number {
    return Number(text.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, ''));
}

function bind(chart: Vela): void {
    if (bound.has(chart)) return;
    bound.add(chart);
    chart.on('bar', (b) => {
        // The chart's precision comes from the legend: until it has been read, wait for it.
        const decimals = quotes.get(chart)?.decimals;
        if (decimals === undefined) return;
        // The color follows the legend's change (read while the pointer is off the chart).
        quotes.set(chart, { text: format(b.close, decimals), up: quotes.get(chart)?.up ?? b.close >= b.open, decimals, tickAt: Date.now() });
    });
    const reset = (): void => void quotes.set(chart, null);
    chart.on('market:changed', reset);
    chart.on('load:start', reset);
}

function update(host: HTMLElement, chart: Vela): void {
    const line = host.querySelector<HTMLElement>('.vela-statusline');
    const identity = line?.querySelector<HTMLElement>('.vela-sl-identity');
    if (!line || !identity) return;
    let el = line.querySelector<HTMLElement>('.oc-sl-price');
    if (!el || el.previousElementSibling !== identity) {
        el?.remove();
        el = document.createElement('span');
        el.className = 'oc-sl-price num';
        el.setAttribute('aria-label', 'Precio actual');
        identity.after(el);
    }
    if (!host.matches(':hover')) {
        // Off the chart, the legend shows the latest bar.
        // All four values, or only the close on a narrow chart (the status line's compact form).
        const values = [...line.querySelectorAll('.vela-sl-ohlc b')].map((b) => b.textContent ?? '');
        const close = values[values.length - 1];
        if (close) {
            const decimals = close.includes(',') ? close.length - close.indexOf(',') - 1 : 0;
            const change = line.querySelector('.vela-sl-change')?.textContent?.trim();
            const up = change ? !change.startsWith('-') : values.length === 4 ? parse(close) >= parse(values[0]!) : true;
            const q = quotes.get(chart);
            if (q && Date.now() - q.tickAt < TICK_FRESH_MS) {
                q.decimals = decimals;
                q.up = up;
            }
            else quotes.set(chart, { text: close, up, decimals, tickAt: 0 });
        }
    }
    const q = quotes.get(chart);
    el.textContent = q?.text ?? '';
    el.hidden = !q;
    // Vela shifts the indicator legend down by the status line's height; one row more here.
    host.classList.toggle('oc-has-price', !!q);
    el.dataset.dir = q?.up ? 'up' : 'down';
}

export function registerLegendPrice(): void {
    void whenWorkspace().then((ws) => {
        const tick = (): void => {
            for (const cell of ws.cells()) {
                const chart = cell.chart;
                bind(chart);
                update(cell.host, chart);
            }
        };
        window.setInterval(tick, 400);
        tick();
    });
}
