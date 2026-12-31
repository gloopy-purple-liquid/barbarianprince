// Makes the picture shown when someone shares a link (public/share.jpg) and the icon in the browser tab (public/icon.png). Run: node tools/share.mjs
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const file = name => new URL('../public/' + name, import.meta.url), data = name => `data:image/${name.endsWith('jpg') ? 'jpeg' : 'webp'};base64,${readFileSync(file(name), 'base64')}`;
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const shot = async (html, options) => { await page.setContent(`<style>* { box-sizing: border-box; } body { margin: 0; overflow: hidden; } img { position: absolute; }</style>${html}`); await page.evaluate(() => Promise.all([...document.images].map(i => i.decode()))); await page.waitForTimeout(200); await page.screenshot(options); };
await shot(`<body style="background: url(${data('table.webp')}) center / cover">
  <div style="position: absolute; left: 520px; top: -40px; width: 800px; height: 760px; perspective: 1400px"><img src="${data('map.webp')}" style="width: 800px; top: -190px; transform: rotateX(38deg) rotateZ(-7deg); box-shadow: 0 20px 50px #000"></div>
  <img src="${data('cover.jpg')}" style="left: 90px; top: 36px; height: 558px; transform: rotate(-3deg); box-shadow: 14px 16px 34px #000c">
  <img src="${data('minis/wizard-tower.webp')}" style="left: 965px; top: 60px; width: 210px"><img src="${data('minis/elf-town.webp')}" style="left: 690px; top: 40px; width: 200px">
  <img src="${data('minis/chest.webp')}" style="left: 900px; top: 400px; width: 230px"><img src="${data('minis/prince.webp')}" style="left: 430px; top: 150px; width: 490px">`, { path: file('share.jpg').pathname, type: 'jpeg', quality: 84 });
await page.setViewportSize({ width: 180, height: 180 });
await shot(`<body style="background: transparent"><div style="position: absolute; inset: 0; border-radius: 34px; overflow: hidden; background: radial-gradient(circle at 50% 35%, #a06bd0, #3a1555)"><img src="${data('minis/prince.webp')}" style="width: 560px; left: -188px; top: -14px"></div>`, { path: file('icon.png').pathname, omitBackground: true });
await browser.close();
