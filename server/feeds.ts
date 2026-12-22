import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

let pairMap: Map<string, string> | null = null;
let pairMapPromise: Promise<Map<string, string>> | null = null;

async function getPairMap(): Promise<Map<string, string>> {
  if (pairMap) return pairMap;
  if (!pairMapPromise) {
    pairMapPromise = fetch('https://api.kraken.com/0/public/AssetPairs')
      .then((r) => r.json())
      .then((d: { result?: Record<string, { altname?: string }> }) => {
        const m = new Map<string, string>();
        for (const [k, v] of Object.entries(d.result ?? {})) {
          if (v.altname) m.set(v.altname.toUpperCase(), k);
          m.set(k.toUpperCase(), k);
        }
        pairMap = m;
        return m;
      })
      .catch(() => new Map<string, string>());
  }
  return pairMapPromise;
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function makeHandler() {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    try {
      const u = new URL(req.url ?? '/', 'http://localhost');
      if (u.pathname === '/ohlc') {
        const pair = (u.searchParams.get('pair') ?? '').trim().toUpperCase();
        const interval = u.searchParams.get('interval') ?? '5';
        const since = u.searchParams.get('since');
        if (!pair) return sendJson(res, 400, { error: 'missing pair' });
        const qp = new URLSearchParams({ pair, interval });
        if (since) qp.set('since', since);
        const r = await fetch('https://api.kraken.com/0/public/OHLC?' + qp.toString());
        const json = await r.json() as { error?: string[]; result?: Record<string, unknown> };
        if (json.error?.length) return sendJson(res, 400, { error: json.error.join(', ') });
        const entry = Object.entries(json.result ?? {}).find(([k]) => k !== 'last');
        const rows = Array.isArray(entry?.[1]) ? entry[1] : [];
        return sendJson(res, 200, { rows });
      }

      if (u.pathname === '/quotes') {
        const raw = u.searchParams.get('pairs') ?? '';
        const alts = raw.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
        if (!alts.length) return sendJson(res, 200, { quotes: [] });
        const map = await getPairMap();
        const r = await fetch('https://api.kraken.com/0/public/Ticker?pair=' + encodeURIComponent(alts.join(',')));
        const json = await r.json() as { result?: Record<string, { c?: [string, string]; o?: string }> };
        const result = json.result ?? {};
        const quotes = alts.map((alt) => {
          const key = map.get(alt) ?? alt;
          const q = result[key] ?? result[alt];
          if (!q?.c?.[0]) return null;
          const price = Number(q.c[0]);
          const open = Number(q.o);
          if (!Number.isFinite(price)) return null;
          const changePct = Number.isFinite(open) && open > 0 ? ((price - open) / open) * 100 : null;
          return { pair: alt, price, changePct };
        }).filter(Boolean);
        return sendJson(res, 200, { quotes });
      }
      next();
    } catch (err) {
      sendJson(res, 502, { error: String(err) });
    }
  };
}

export function extraFeeds(): Plugin {
  const handler = makeHandler();
  return {
    name: 'ts-extra-feeds',
    configureServer(server) {
      server.middlewares.use('/api/kraken', handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/kraken', handler);
    },
  };
}
