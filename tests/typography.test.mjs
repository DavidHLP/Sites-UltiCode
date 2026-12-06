import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { layout } from '../scripts/content/render-content.mjs';
import { localizeHtml } from '../scripts/content/i18n.mjs';

const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
const siteCss = readFileSync(new URL('../public/site.css', import.meta.url), 'utf8');

function localeTokens(language) {
  const body = css.match(new RegExp(`\\[lang\\|="${language}"\\]\\s*\\{([^}]+)\\}`))?.[1];
  assert.ok(body, `Missing ${language} typography tokens`);
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)]
    .map(([, name, value]) => [name, value]));
}

test('original sources use the font stack and spacing of their own language', () => {
  const en = localeTokens('en');
  const zh = localeTokens('zh');
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());
  assert.match(en['--serif'], /Iowan Old Style/);
  assert.match(zh['--serif'], /Noto Serif CJK SC/);
  assert.equal(en['--body-line'], '1.7');
  assert.equal(zh['--body-line'], '1.85');
  assert.equal(en['--paragraph-gap'], '1.1em');
  assert.equal(zh['--paragraph-gap'], '.8em');
  assert.match(css, /\[data-original-source\]\[lang\]\s*\{\s*font-family:\s*var\(--sans\);\s*line-height:\s*var\(--body-line\)/);
  assert.match(siteCss, /\.prose p\s*\{\s*margin:\s*var\(--paragraph-gap\) 0/);
  assert.match(siteCss, /\.prose li p\s*\{\s*margin:\s*calc\(var\(--paragraph-gap\) \/ 2\) 0/);
});

test('headings preserve the bilingual design scale and code keeps neutral tracking', () => {
  assert.match(css, /^h1\s*\{\s*font-size:\s*clamp\(48px, 5\.2vw, 68px\)/m);
  assert.match(css, /^h1:lang\(zh\)\s*\{\s*font-size:\s*clamp\(38px, 4\.6vw, 56px\);\s*line-height:\s*1\.28;\s*letter-spacing:\s*0/m);
  assert.match(css, /@media \(max-width: 359px\)\s*\{\s*\.hero h1\s*\{\s*font-size:\s*44px;\s*\}\s*\.hero h1:lang\(zh\)\s*\{\s*font-size:\s*36px/);
  assert.match(css, /em:lang\(zh\)\s*\{\s*font-style:\s*normal/);
  assert.match(css, /pre, code, kbd, samp\s*\{\s*letter-spacing:\s*normal/);
  assert.match(siteCss, /\.demo-step h2\s*\{[^}]*letter-spacing:\s*0;/);
});

test('both editions load the shared stylesheet and retain original-source language boundaries', () => {
  const page = { path: '/typography/', title: 'Typography', description: 'Typography' };
  const html = layout(page, '<main><section data-original-source lang="en"><p>English source</p></section><section data-original-source lang="zh-CN"><p>中文原文</p></section></main>');
  const zh = localizeHtml(html, { messages: {}, paths: new Set([page.path]) });
  for (const edition of [html, zh]) {
    assert.equal((edition.match(/href="\/styles\.css\?v=\d+"/g) || []).length, 1);
    assert.equal((edition.match(/href="\/site\.css\?v=\d+"/g) || []).length, 1);
    assert.match(edition, /data-original-source lang="en"><p>English source/);
    assert.match(edition, /data-original-source lang="zh-CN"><p>中文原文/);
  }
  assert.match(html, /<html lang="en">/);
  assert.match(zh, /<html lang="zh-CN">/);
});
