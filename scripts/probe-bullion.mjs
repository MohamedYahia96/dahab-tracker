// Temporary diagnostic: prints the dollar-related text of goldbullioneg.com (read-only, writes nothing).
const url = 'https://goldbullioneg.com/%d8%a3%d8%b3%d8%b9%d8%a7%d8%b1-%d8%a7%d9%84%d8%b0%d9%87%d8%a8/';
const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36', 'Accept-Language': 'ar' }, signal: AbortSignal.timeout(30000) });
console.log('HTTP', r.status);
const html = await r.text();
console.log('raw html length', html.length);
const txt = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
console.log('text length', txt.length);
for (const word of ['الصاغة', 'الدولار']) {
  let i = -1, n = 0;
  while ((i = txt.indexOf(word, i + 1)) !== -1 && n < 6) { console.log(`--- "${word}" #${++n}:`, txt.slice(Math.max(0, i - 60), i + 120)); }
}
console.log('has 54.9 in raw html:', /54\.9/.test(html), '| in text:', /54\.9/.test(txt));
