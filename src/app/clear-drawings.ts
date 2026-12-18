// "Borrar todos los dibujos": a trash button on the drawings toolbar, like TradingView's.
// Vela already offers the same thing in the chart's right-click menu and in the object tree,
// but nobody finds it there. The removal is one undo step (Ctrl+Z brings everything back).
import { registerDrawingGroup, registerWidgetAction } from '@luxalgo/vela/plugin';
import { svg16 } from '@luxalgo/vela/ui';
import { workspace } from './app';
import { confirmDialog } from './ui';

const TRASH = '<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 9h5.8l.6-9"/><path d="M6.8 7v4M9.2 7v4"/>';

export function registerClearDrawings(): void {
    registerDrawingGroup({ id: 'oc.remove', label: 'Eliminar dibujos', icon: svg16(TRASH), showEmpty: true });
    registerWidgetAction({
        id: 'oc.clearDrawings',
        target: 'drawings',
        group: 'oc.remove',
        icon: 'oc-trash',
        label: 'Borrar todos los dibujos',
        run: (ctx) => {
            const chart = ctx.chart;
            const n = chart.drawings.all().length;
            if (!n) {
                ctx.toast('Este gráfico no tiene dibujos.', 'info');
                return;
            }
            const what = n === 1 ? 'el dibujo' : `los ${n} dibujos`;
            void confirmDialog(ctx.host, 'Borrar todos los dibujos', `Se borrarán ${what} de este gráfico. Puedes deshacerlo con Ctrl+Z.`, 'Borrar', true).then((ok) => {
                if (!ok) return;
                chart.drawings.clear();
                // Back to the chart once the dialog has given the focus back to the toolbar, so
                // Ctrl+Z undoes it right away.
                window.setTimeout(() => workspace()?.active.focus(), 400);
                ctx.toast(n === 1 ? 'Se borró 1 dibujo.' : `Se borraron ${n} dibujos.`, 'success');
            });
        },
    });
}
