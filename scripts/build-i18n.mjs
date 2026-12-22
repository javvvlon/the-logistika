#!/usr/bin/env node
// Generates the /en/ and /uz/ versions of the Russian source pages (index.html, privacy.html)
// using i18n/translations.json, plus sitemap.xml and robots.txt. No dependencies. Run: node scripts/build-i18n.mjs
// Fails (exit 1) if any Cyrillic text is left in a generated page, so nothing ships half-translated.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Cache busting: append a content hash to CSS/JS URLs so browsers fetch new files after every deploy
const hashOf = (file) => createHash('sha1').update(readFileSync(join(root, file))).digest('hex').slice(0, 10);
const ASSETS = ['/assets/css/styles.css', '/assets/js/main.js'];
const bust = (html) => ASSETS.reduce((h, a) => h.replace(new RegExp(a.replace(/[.]/g, '\\.') + '(\\?v=[a-f0-9]+)?', 'g'), `${a}?v=${hashOf(a.slice(1))}`), html);

// The live address. If the domain changes, change it here and in the <head> of index.html and privacy.html.
const SITE = 'https://www.thelogistika.uz';
// path: public URL without a trailing slash (vercel.json: cleanUrls); lastmod: update after noticeable content changes
const PAGES = [
  { file: 'index.html', path: '', lastmod: '2026-12-22' },
  { file: 'privacy.html', path: '/privacy', lastmod: '2026-12-22' }
];

for (const file of ['404.html', ...PAGES.map((p) => p.file)]) writeFileSync(join(root, file), bust(readFileSync(join(root, file), 'utf8')));
const { pairs } = JSON.parse(readFileSync(join(root, 'i18n/translations.json'), 'utf8'));

const LANGS = {
  en: { col: 1, locale: 'en_US' },
  uz: { col: 2, locale: 'uz_UZ' }
};

const CYR = 'А-Яа-яЁё';
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// longest strings first, so phrases win over the single words they contain
const sorted = [...pairs].sort((a, b) => b[0].length - a[0].length);

let failed = false;

for (const page of PAGES) for (const [lang, cfg] of Object.entries(LANGS)) {
  let html = readFileSync(join(root, page.file), 'utf8');
  const ruUrl = SITE + (page.path || '/');
  const url = `${SITE}/${lang}${page.path}`;

  for (const row of sorted) {
    const ru = row[0];
    const target = row[cfg.col];
    if (!target) continue;
    const re = new RegExp(`(?<![${CYR}])${escapeRe(ru)}(?![${CYR}])`, 'g');
    html = html.replace(re, () => target);
  }

  // language-specific meta
  html = html
    .replace('<html lang="ru"', `<html lang="${lang}"`)
    .replace('<meta property="og:locale" content="ru_RU">', `<meta property="og:locale" content="${cfg.locale}">`)
    .replace(`<link rel="canonical" href="${ruUrl}">`, `<link rel="canonical" href="${url}">`)
    .replace(`<meta property="og:url" content="${ruUrl}">`, `<meta property="og:url" content="${url}">`)
    .replace('"inLanguage": "ru"', `"inLanguage": "${lang}"`)
    // links marked data-local stay inside the current language
    .replace(/data-local href="\/([^"]*)"/g, (m, p) => `data-local href="/${lang}${p ? '/' + p : ''}"`);
  if (!html.includes(`<link rel="canonical" href="${url}">`)) { failed = true; console.error(`[${lang}] ${page.file}: canonical URL was not set`); }

  // language switcher: move the active state
  html = html
    .replace('class="lang__item is-active"', 'class="lang__item"')
    .replace('data-lang="ru" aria-current="page"', 'data-lang="ru"')
    .replace(new RegExp(`class="lang__item"( href="[^"]*" hreflang="${lang}" lang="${lang}" data-lang="${lang}")`), 'class="lang__item is-active"$1 aria-current="page"');

  // anything Russian left? (ignore the "RU" switcher label and lang attributes — they are Latin)
  const leftovers = [...new Set(html.match(new RegExp(`[^<>"]*[${CYR}][^<>"]*`, 'g')) || [])];
  if (leftovers.length) {
    failed = true;
    console.error(`\n[${lang}] ${page.file}: untranslated text — add rows to i18n/translations.json:`);
    leftovers.forEach((t) => console.error('  • ' + t.trim()));
  }

  const out = join(root, lang, page.file);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  console.log(`✓ ${lang}/${page.file}`);
}

// sitemap.xml + robots.txt
const alternates = (path) => [['ru', path || '/'], ['uz', '/uz' + path], ['en', '/en' + path], ['x-default', path || '/']];
const urls = PAGES.flatMap(({ path, lastmod }) => alternates(path).slice(0, 3).map(([, loc]) => `  <url>
    <loc>${SITE}${loc}</loc>
    <lastmod>${lastmod}</lastmod>
${alternates(path).map(([l, p]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${SITE}${p}"/>`).join('\n')}
  </url>`));
writeFileSync(join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`);
writeFileSync(join(root, 'robots.txt'), `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${SITE}/sitemap.xml
`);
console.log('✓ sitemap.xml, robots.txt');

process.exit(failed ? 1 : 0);
