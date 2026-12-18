// Favorite drawing tools, together on a floating bar over the chart (like TradingView's): the
// tools starred in the drawings toolbar flyouts show up here, in the order they were starred.
// A click arms the tool (again: back to the pointer). The bar is dragged by its grip, and the
// spot is remembered (`oc.favTools`). With no favorites, it is not shown.
import { getDrawingType } from '@luxalgo/vela/plugin';
import type { Vela } from '@luxalgo/vela';
import type { VelaWorkspace } from '@luxalgo/vela/workspace';
import { whenWorkspace } from './app';
import { load, save } from './storage';
import { h } from './ui';

interface Pos {
    x: number;
    y: number;
}

const POS_KEY = 'favTools';
const GRIP = '<svg viewBox="0 0 8 16" width="8" height="16" aria-hidden="true"><g fill="currentColor"><circle cx="2" cy="3" r="1.1"/><circle cx="6" cy="3" r="1.1"/><circle cx="2" cy="8" r="1.1"/><circle cx="6" cy="8" r="1.1"/><circle cx="2" cy="13" r="1.1"/><circle cx="6" cy="13" r="1.1"/></g></svg>';

export function registerFavTools(): void {
    void whenWorkspace().then(mount);
}

function mount(ws: VelaWorkspace): void {
    const root = ws.root;
    const bar = h('div.oc-favbar', { role: 'toolbar', 'aria-label': 'Herramientas de dibujo favoritas', hidden: true });
    const grip = h('span.oc-favbar-grip', { title: 'Arrastra para mover', html: GRIP });
    const tools = h('div.oc-favbar-tools');
    bar.append(grip, tools);
    root.append(bar);

    let pos = load<Pos | null>(POS_KEY, null);
    let shown = '';

    /** Default spot: top right of the charts area, clear of the legend and the price axis. */
    const defaultPos = (): Pos => {
        const grid = root.querySelector<HTMLElement>('.vela-ws-grid')?.getBoundingClientRect();
        const r = root.getBoundingClientRect();
        if (!grid) return { x: 80, y: 60 };
        // A narrow chart stacks its legend in more lines: start lower there.
        return { x: grid.right - r.left - bar.offsetWidth - 110, y: grid.top - r.top + (grid.width < 700 ? 120 : 44) };
    };
    const place = (): void => {
        if (bar.hidden) return;
        const p = pos ?? defaultPos();
        const maxX = Math.max(0, root.clientWidth - bar.offsetWidth);
        const maxY = Math.max(0, root.clientHeight - bar.offsetHeight);
        bar.style.left = `${Math.round(Math.min(Math.max(0, p.x), maxX))}px`;
        bar.style.top = `${Math.round(Math.min(Math.max(0, p.y), maxY))}px`;
    };

    const render = (): void => {
        const chart = ws.chart;
        const favs = chart.drawings.favorites();
        const armed = chart.drawings.getTool();
        const key = favs.join('|');
        if (key !== shown) {
            shown = key;
            tools.replaceChildren(
                ...favs.flatMap((type) => {
                    const meta = getDrawingType(type, ws.i18n);
                    if (!meta) return [];
                    const b = h('button.oc-favbar-tool', { type: 'button', title: meta.label, 'aria-label': meta.label, 'data-tool': type, html: meta.icon });
                    b.addEventListener('click', () => {
                        const d = ws.chart.drawings;
                        d.setTool(d.getTool() === type ? null : type);
                        ws.active.focus();
                    });
                    return [b];
                }),
            );
            const wasHidden = bar.hidden;
            bar.hidden = !tools.childElementCount;
            if (wasHidden && !bar.hidden) requestAnimationFrame(place);
            else place();
        }
        for (const b of tools.querySelectorAll<HTMLElement>('.oc-favbar-tool')) b.setAttribute('aria-pressed', b.dataset.tool === armed ? 'true' : 'false');
    };

    // Follow every chart of the grid: the favorites are shared, the armed tool is the active cell's.
    const bound = new WeakSet<Vela>();
    const bindAll = (): void => {
        for (const cell of ws.cells()) {
            const chart = cell.chart;
            if (bound.has(chart)) continue;
            bound.add(chart);
            chart.on('drawing:favorites', render);
            chart.on('drawing:tool', render);
            chart.on('drawing:types', () => {
                shown = '';
                render();
            });
        }
    };
    ws.on('cell:active', render);
    ws.on('layout:changed', () => {
        bindAll();
        render();
    });
    window.setInterval(() => {
        bindAll();
        render();
    }, 1000);

    // Drag by the grip (mouse or touch).
    grip.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        grip.setPointerCapture(e.pointerId);
        const start = { x: e.clientX, y: e.clientY, left: bar.offsetLeft, top: bar.offsetTop };
        bar.classList.add('dragging');
        const move = (ev: PointerEvent): void => {
            pos = { x: start.left + ev.clientX - start.x, y: start.top + ev.clientY - start.y };
            place();
        };
        const up = (): void => {
            grip.removeEventListener('pointermove', move);
            bar.classList.remove('dragging');
            pos = { x: bar.offsetLeft, y: bar.offsetTop };
            save(POS_KEY, pos);
        };
        grip.addEventListener('pointermove', move);
        grip.addEventListener('pointerup', up, { once: true });
        grip.addEventListener('pointercancel', up, { once: true });
    });

    new ResizeObserver(place).observe(root);
    bindAll();
    render();
}
