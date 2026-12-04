// Fetches the official USD/EGP rate server-side (no CORS here) and writes official.json.
// Run by .github/workflows/official.yml. Independent of record.mjs / history.json.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const FILE = 'official.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const HEADERS = {
  'User-Agent': UA,
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'ar,en;q=0.8',
};

async function page(url) {
  const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const html = await r.text();
  if (/Request Rejected/i.test(html) && html.length < 2000) throw new Error('blocked by WAF (Request Rejected)');
  return html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
}

const ok = (a, b) => a > 20 && a < 200 && Math.abs(b - a) < 3;

async function cbe() {
  const txt = await page('https://www.cbe.org.eg/ar/economic-research/statistics/exchange-rates');
  const m = txt.match(/دولار\s*أمريك[ىي]\s*([\d.]+)\s*([\d.]+)/);
  const buy = m ? parseFloat(m[1]) : NaN, sell = m ? parseFloat(m[2]) : NaN;
  if (!ok(buy, sell)) throw new Error('page read but no clear USD rate');
  const d = txt.match(/متوسط أسعار السوق[^\d]{0,40}(\d{1,2}\s+\S+\s+\d{4})/);
  return { buy, sell, date: d ? d[1] : 'آخر تحديث' };
}

const BRIDGES = [
  { name: 'جولدن سيركل', url: 'https://golden-circle.net/ar/prices', re: /سعر الدولار في الصاغة\s*:?\s*([\d.]+)/ },
  { name: 'جولد بيليون', url: 'https://goldbullioneg.com/%d8%a3%d8%b3%d8%b9%d8%a7%d8%b1-%d8%a7%d9%84%d8%b0%d9%87%d8%a8/', re: /الدولار\s*[\d.]+\s*ج\s*([\d.]+)\s*([\d.]+)/ },
];

async function bridge() {
  for (const s of BRIDGES) {
    try {
      const txt = await page(s.url);
      const m = txt.match(s.re);
      const a = m ? parseFloat(m[1]) : NaN, b = m && m[2] ? parseFloat(m[2]) : a;
      if (!ok(a, b)) throw new Error('no clear USD rate');
      console.log(`bridge ${s.name}: OK ${(a + b) / 2}`);
      return { r: (a + b) / 2, src: s.name };
    } catch (e) { console.log(`bridge ${s.name}: FAILED - ${e.message}`); }
  }
  return null;
}

// Sarrafa (gold-shop) dollar: dahabchart's public JSON. The shop sites above only copy the official CBE rate.
async function sagha(cbeMid) {
  const r = await fetch('https://www.dahabchart.com/api/prices', { headers: { ...HEADERS, Accept: 'application/json' }, signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  const v = Number(j && j.raw && j.raw.saghaUsd);
  if (!(v > 20 && v < 200)) throw new Error('no clear sagha rate in payload');
  // sagha dollar sits a little above the official one; anything far outside that band is suspicious
  if (cbeMid && (v < cbeMid * 0.98 || v > cbeMid * 1.15)) throw new Error(`sagha ${v} is outside the sane band around official ${cbeMid}`);
  return { r: v, src: 'dahabchart' };
}

const prev = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const out = { cbe: prev.cbe || null, bridge: prev.bridge || null, sagha: prev.sagha || null, t: prev.t || 0 };

let fresh = false;
try { out.cbe = await cbe(); fresh = true; console.log('cbe: OK', JSON.stringify(out.cbe)); }
catch (e) { console.log('cbe: FAILED - ' + e.message); }

const b = await bridge();
if (b) { out.bridge = b; fresh = true; }

try {
  const mid = out.cbe ? (out.cbe.buy + out.cbe.sell) / 2 : (out.bridge ? out.bridge.r : null);
  out.sagha = await sagha(mid); fresh = true; console.log('sagha: OK', JSON.stringify(out.sagha));
} catch (e) { console.log('sagha: FAILED - ' + e.message + ' (keeping previous: ' + JSON.stringify(out.sagha) + ')'); }

if (!fresh) { console.log('Nothing fetched; keeping previous official.json.'); process.exit(1); }

out.t = Date.now();
const a = JSON.stringify(out);
const old = existsSync(FILE) ? JSON.stringify({ ...prev, t: out.t }) : '';
if (a === old) { console.log('Values unchanged.'); process.exit(0); }
writeFileSync(FILE, a);
console.log('Wrote ' + FILE);
