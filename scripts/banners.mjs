// Render the GitHub README headers from the same art, typography and theme as the homepage.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = process.argv[2] || 'banners';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const template = join(out, 'banner-' + process.pid + '.html');
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 430 }, deviceScaleFactor: 1.75 });
  // Use a local file origin for the font, styles and artwork. No development server needed.
  writeFileSync(template, `<!doctype html>
    <base href="${pathToFileURL(process.cwd() + '/').href}">
    <link rel="stylesheet" href="src/styles/base.css">
    <link rel="stylesheet" href="src/styles/home.css">
    <style>
      @font-face { font-family:"Geist Variable"; font-weight:100 900;
        src:url("node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2") }
      :root { background:transparent }
      main { background:var(--paper); border:1.5px solid var(--line); border-radius:26px;
        display:flex; align-items:center; justify-content:space-between; height:100vh; padding:0 32px 0 55px }
      header { display:flex; align-items:center; gap:10px; font-weight:740; font-size:35px; letter-spacing:-.054em }
      header img { width:50px }
      .intro h1 { margin:24px 0 0 -.045em; font-size:71px; line-height:1.04 }
      .art { width:502px; margin:0 }
      .art img { display:block }
    </style>
    <main class="hero">
      <div class="intro">
        <header><img src="public/mark.svg">bento-rs</header>
        <h1>Rust APIs,<br><em>out of the box.</em></h1>
      </div>
      <div class="art"><img src="src/assets/bento.png"></div>
    </main>`);
  await page.goto(pathToFileURL(template).href);
  await page.evaluate(async () => {
    await Promise.all([...document.images].map(img => img.decode()));
    const fonts = await document.fonts.load('725 71px "Geist Variable"');
    if (!fonts.length) throw new Error('Geist failed to load');
  });
  for (const theme of ['light', 'dark']) {
    await page.evaluate(theme => document.documentElement.dataset.theme = theme, theme);
    await page.screenshot({ path: join(out, 'hero-' + theme + '.png'), omitBackground: true });
  }
} finally {
  await browser.close();
  unlinkSync(template);
}
