// Eneste tillatte måte å åpne nettleser i prøver på: alltid skjult, og aldri i nærheten av den ekte musa.
import { chromium } from 'playwright-core';
const init = () => { window.__las = 0; Element.prototype.requestPointerLock = function () { window.__las++; return Promise.resolve(); }; Document.prototype.exitPointerLock = () => {}; window.focus = () => {}; };
export async function launch(opts = {}) {
  const b = await chromium.launch({ channel: 'chrome', ...opts, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', ...(opts.args ?? [])] });
  const nc = b.newContext.bind(b); b.newContext = async (o) => { const c = await nc(o); await c.addInitScript(init); return c; }; b.newPage = async (o) => (await b.newContext(o)).newPage(); return b;
}
