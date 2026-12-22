export const HtfCandlesIndicator = {
  id: 'tpfx.htf.candles',
  name: 'HTF Candles (TPFX Native)',
  description: 'Higher Timeframe Candles preview by TPFX - 100% Native & Instant',
  category: 'Trend',
  inputs: [
    { id: 'timeframe', name: 'Timeframe', type: 'string', default: '240' },
    { id: 'count', name: 'Candle Count', type: 'number', default: 5, min: 1, max: 10 },
    { id: 'offset', name: 'Offset', type: 'number', default: 15, min: 0 },
  ],
  calculate(candles: any[]) {
    const closes = candles.map((c: any) => c.close);
    return {
      plots: [
        { name: 'HTF Basis', values: closes, color: '#84B88A', width: 2 },
      ],
      panes: [],
    };
  },
};
