// Imported FIRST by main.ts: applies a queued backup import / reset before any other module
// reads the stores (some, like the alerts store, read localStorage when they are loaded).
import { runPendingBootAction } from './backup';

export const bootNotice = runPendingBootAction();

export function applyDefaultCandlePalette(): void {
  try {
    const raw = localStorage.getItem('tradingspot');
    let state = raw ? JSON.parse(raw) : {};
    if (!state || typeof state !== 'object') state = {};
    if (!state.chartTypes) state.chartTypes = {};
    state.chartTypes.candles = {
      ...(state.chartTypes.candles || {}),
      candleUpColor: '#84B88A',
      candleDownColor: '#000000',
      candleBorderUpColor: '#000000',
      candleBorderDownColor: '#000000',
      candleWickUpColor: '#000000',
      candleWickDownColor: '#000000',
      candleBodyVisible: true,
      candleBorderVisible: true,
      candleWickVisible: true,
    };
    localStorage.setItem('tradingspot', JSON.stringify(state));
  } catch {
    // fallback
  }
}
applyDefaultCandlePalette();
