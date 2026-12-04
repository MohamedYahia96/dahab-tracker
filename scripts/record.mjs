// Appends the current XAU/USD price to history.json as [timestamp_ms, price].
// Run by .github/workflows/record.yml every few minutes.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const FILE = 'history.json';
const KEEP_MS = 7 * 864e5;

// Same rule as the page: global market closed Fri 22:00 UTC -> Sun 23:00 UTC
const d = new Date(), day = d.getUTCDay(), h = d.getUTCHours();
if ((day === 5 && h >= 22) || day === 6 || (day === 0 && h < 23)) {
  console.log('Market closed, nothing to record.');
  process.exit(0);
}

const res = await fetch('https://api.gold-api.com/price/XAU');
if (!res.ok) throw new Error('gold-api HTTP ' + res.status);
const j = await res.json();
const price = Number(j.price), t = Date.parse(j.updatedAt);
if (!(price > 0) || isNaN(t)) throw new Error('Unexpected payload: ' + JSON.stringify(j));

let hist = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : [];
const last = hist[hist.length - 1];
if (last && t <= last[0]) {
  console.log('No newer price than the last record, skipping.');
  process.exit(0);
}
hist.push([t, price]);
hist = hist.filter(q => t - q[0] <= KEEP_MS);
writeFileSync(FILE, JSON.stringify(hist));
console.log(`Recorded ${price} @ ${new Date(t).toISOString()} (${hist.length} points)`);
