// Bruk: node tools/shot.mjs <url> <ut.png> [ms ventetid] [js å kjøre først] [bredde] [høyde]
import { chromium } from 'playwright-core';
const [, , url, out, wait = '2500', js = '', w = '1440', h = '810'] = process.argv;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text()); });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto(url); if (js) { await p.waitForTimeout(800); console.log(JSON.stringify(await p.evaluate(js))); }
await p.waitForTimeout(+wait); await p.screenshot({ path: out }); await b.close();
