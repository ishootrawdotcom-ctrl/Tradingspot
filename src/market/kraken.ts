import type { BarRange, DataProvider, OHLCV, ProviderInfo, SymbolDescriptor, SymbolInfo } from '@luxalgo/vela';

interface PairMeta {
  ticker: string;
  description: string;
  type: 'forex' | 'commodity';
  mintick: number;
  currency: string;
}

export const KRAKEN_PAIRS: PairMeta[] = [
  { ticker: 'EURUSD', description: 'EUR / USD (Spot Forex)', type: 'forex', mintick: 0.00001, currency: 'USD' },
  { ticker: 'GBPUSD', description: 'GBP / USD (Spot Forex)', type: 'forex', mintick: 0.00001, currency: 'USD' },
  { ticker: 'USDJPY', description: 'USD / JPY (Spot Forex)', type: 'forex', mintick: 0.001, currency: 'JPY' },
  { ticker: 'USDCHF', description: 'USD / CHF (Spot Forex)', type: 'forex', mintick: 0.00001, currency: 'CHF' },
  { ticker: 'AUDUSD', description: 'AUD / USD (Spot Forex)', type: 'forex', mintick: 0.00001, currency: 'USD' },
  { ticker: 'USDCAD', description: 'USD / CAD (Spot Forex)', type: 'forex', mintick: 0.00001, currency: 'CAD' },
  { ticker: 'EURGBP', description: 'EUR / GBP (Spot Forex)', type: 'forex', mintick: 0.00001, currency: 'GBP' },
  { ticker: 'EURJPY', description: 'EUR / JPY (Spot Forex)', type: 'forex', mintick: 0.001, currency: 'JPY' },
  { ticker: 'AUDJPY', description: 'AUD / JPY (Spot Forex)', type: 'forex', mintick: 0.001, currency: 'JPY' },
  { ticker: 'EURAUD', description: 'EUR / AUD (Spot Forex)', type: 'forex', mintick: 0.00001, currency: 'AUD' },
  { ticker: 'EURCAD', description: 'EUR / CAD (Spot Forex)', type: 'forex', mintick: 0.00001, currency: 'CAD' },
  { ticker: 'EURCHF', description: 'EUR / CHF (Spot Forex)', type: 'forex', mintick: 0.00001, currency: 'CHF' },
  { ticker: 'PAXGUSD', description: 'Gold Spot (PAXG / USD)', type: 'commodity', mintick: 0.1, currency: 'USD' },
];

const BY_PAIR = new Map(KRAKEN_PAIRS.map((p) => [p.ticker, p]));

function mapTimeframe(tf: string): { interval: number; aggMs?: number } {
  switch (tf) {
    case '1': return { interval: 1 };
    case '3': return { interval: 1, aggMs: 3 * 60_000 };
    case '5': return { interval: 5 };
    case '15': return { interval: 15 };
    case '30': return { interval: 30 };
    case '60': return { interval: 60 };
    case '120': return { interval: 60, aggMs: 120 * 60_000 };
    case '240': return { interval: 240 };
    case '360': return { interval: 60, aggMs: 360 * 60_000 };
    case '480': return { interval: 240, aggMs: 480 * 60_000 };
    case '720': return { interval: 240, aggMs: 720 * 60_000 };
    case 'D': return { interval: 1440 };
    case '3D': return { interval: 1440, aggMs: 3 * 86_400_000 };
    case 'W': return { interval: 10080 };
    case 'M': return { interval: 10080, aggMs: 30 * 86_400_000 };
    default: return { interval: 5 };
  }
}

function aggregate(bars: OHLCV[], bucketMs: number): OHLCV[] {
  const out: OHLCV[] = [];
  for (const b of bars) {
    const slot = Math.floor(b.time / bucketMs) * bucketMs;
    const prev = out[out.length - 1];
    if (prev && prev.time === slot) {
      if (b.high > prev.high) prev.high = b.high;
      if (b.low < prev.low) prev.low = b.low;
      prev.close = b.close;
      prev.volume = (prev.volume ?? 0) + (b.volume ?? 0);
    } else {
      out.push({ time: slot, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume ?? 0 });
    }
  }
  return out;
}

export class KrakenProvider implements DataProvider {
  info(): ProviderInfo {
    return {
      name: 'kraken',
      displayName: 'Kraken Forex & Metals',
      capabilities: { enumerate: true, stream: true, symbolInfo: true },
    };
  }

  async listSymbols(): Promise<SymbolDescriptor[]> {
    return KRAKEN_PAIRS.map((p) => ({ ticker: p.ticker, description: p.description, type: p.type }));
  }

  async getSymbolInfo(ticker: string): Promise<SymbolInfo | undefined> {
    const up = ticker.trim().toUpperCase();
    const m = BY_PAIR.get(up);
    const isJpy = up.includes('JPY');
    return {
      ticker: up,
      description: m?.description ?? up,
      type: m?.type ?? 'forex',
      timezone: 'Etc/UTC',
      session: '24x7',
      ohlc: true,
      volume: true,
      mintick: m?.mintick ?? (isJpy ? 0.001 : 0.00001),
      currency_code: m?.currency ?? 'USD',
      timeframes: { finest: '1', default: '5' },
    };
  }

  async getBars(ticker: string, timeframe: string, range: BarRange): Promise<OHLCV[]> {
    const spec = mapTimeframe(timeframe);
    const qp = new URLSearchParams({ pair: ticker.trim().toUpperCase(), interval: String(spec.interval) });
    if (range.from != null) qp.set('since', String(Math.floor(range.from / 1000)));
    let res = await fetch('https://api.kraken.com/0/public/OHLC?' + qp.toString());
    if (!res.ok) {
      const kr = await fetch('https://api.kraken.com/0/public/OHLC?' + qp.toString());
      if (!kr.ok) return [];
      const kj = await kr.json() as { result?: Record<string, unknown> };
      const entry = Object.entries(kj.result ?? {}).find(([k]) => k !== 'last');
      const rows = (Array.isArray(entry?.[1]) ? entry[1] : []) as Array<[number, string, string, string, string, string, string, number]>;
      let bars: OHLCV[] = [];
      for (const row of rows) {
        const time = Number(row[0]) * 1000, open = Number(row[1]), high = Number(row[2]), low = Number(row[3]), close = Number(row[4]), volume = Number(row[6]);
        if (!Number.isFinite(time) || !Number.isFinite(close)) continue;
        bars.push({ time, open, high, low, close, volume: Number.isFinite(volume) ? volume : 0 });
      }
      if (spec.aggMs) bars = aggregate(bars, spec.aggMs);
      if (range.from != null) bars = bars.filter((b) => b.time >= range.from!);
      if (range.to != null) bars = bars.filter((b) => b.time <= range.to!);
      if (range.limit != null && bars.length > range.limit) bars = bars.slice(bars.length - range.limit);
      return bars;
    }
    if (!res.ok) return [];
    const data = await res.json() as { rows?: Array<[number, string, string, string, string, string, string, number]> };
    let bars: OHLCV[] = [];
    for (const row of data.rows ?? []) {
      const time = Number(row[0]) * 1000;
      const open = Number(row[1]);
      const high = Number(row[2]);
      const low = Number(row[3]);
      const close = Number(row[4]);
      const volume = Number(row[6]);
      if (!Number.isFinite(time) || !Number.isFinite(close)) continue;
      bars.push({ time, open, high, low, close, volume: Number.isFinite(volume) ? volume : 0 });
    }
    if (spec.aggMs) bars = aggregate(bars, spec.aggMs);
    if (range.from != null) bars = bars.filter((b) => b.time >= range.from!);
    if (range.to != null) bars = bars.filter((b) => b.time <= range.to!);
    if (range.limit != null && bars.length > range.limit) bars = bars.slice(bars.length - range.limit);
    return bars;
  }

  subscribe(ticker: string, timeframe: string, onBar: (bar: OHLCV) => void): () => void {
    let last: OHLCV | undefined;
    const poll = () => {
      this.getBars(ticker, timeframe, { limit: 2 })
        .then((bars) => {
          const bar = bars[bars.length - 1];
          if (!bar) return;
          if (!last || bar.time !== last.time || bar.close !== last.close || bar.high !== last.high || bar.low !== last.low) {
            last = { ...bar };
            onBar(bar);
          }
        })
        .catch(() => undefined);
    };
    const timer = window.setInterval(poll, 5000);
    return () => window.clearInterval(timer);
  }
}
