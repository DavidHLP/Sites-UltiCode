import test from 'node:test';
import assert from 'node:assert/strict';
import {layout, renderMarkdown, tableOfContents} from '../scripts/content/render-content.mjs';
import {repository, sourceCommit, sourceDate} from '../content/site-config.mjs';
import homeTranslations from '../content/locales/zh-home-guides.mjs';
import extraTranslations from '../content/locales/zh-extra.mjs';
import {localizeHtml, localizedUrl} from '../scripts/content/i18n.mjs';

test('source Markdown cannot create executable HTML or unsafe links', () => {
  const output = renderMarkdown('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[unsafe](javascript:alert(1))\n\n![unsafe](data:image/svg+xml,test)', 'docs/PRODUCT.md');
  assert.doesNotMatch(output, /<script|<img\s[^>]*onerror|href="javascript:|src="data:/i);
  assert.match(output, /&lt;script&gt;/);
});

test('Markdown table alignment uses external CSS classes without inline styles', () => {
  const output = renderMarkdown('| Left | Center | Right | Default |\n| :--- | :---: | ---: | --- |\n| L | C | R | D |', 'README.md');
  for (const [alignment, heading, value] of [['left', 'Left', 'L'], ['center', 'Center', 'C'], ['right', 'Right', 'R']]) {
    assert.ok(output.includes(`<th class="align-${alignment}">${heading}</th>`));
    assert.ok(output.includes(`<td class="align-${alignment}">${value}</td>`));
  }
  assert.match(output, /<th>Default<\/th>/);
  assert.match(output, /<td>D<\/td>/);
  assert.doesNotMatch(output, /\bstyle\s*=|<style\b/i);
});

test('source links remain tied to the rendered library or pinned public revision', () => {
  const output = renderMarkdown('[Operations](OPERATIONS.md#备份与恢复)\n\n[Source](../services/README.md)', 'docs/PRODUCT.md');
  assert.match(output, /href="\/docs\/source\/operations\/#/);
  assert.match(output, new RegExp(`github.com/DavidHLP/UltiCode/blob/${sourceCommit}/services/README.md`));
});

test('Unicode and repeated headings have distinct anchors, while fenced comments remain code', () => {
  const output = renderMarkdown('## 备份与恢复\n\n## 备份与恢复\n\n```sh\n# This is a shell comment\n```', 'docs/OPERATIONS.md');
  const headings = tableOfContents(output);
  assert.deepEqual(headings.map(item=>item.id), ['备份与恢复','备份与恢复-2']);
  assert.equal(headings.length,2);
  assert.match(output, /<code class="language-sh"># This is a shell comment/);
});

test('localization keeps query/hash state and sign-in return paths without rewriting APIs or external links', () => {
  const paths = new Set(['/','/contact/']);
  assert.equal(localizedUrl('/contact/?topic=pilot#saved',paths),'/zh-CN/contact/?topic=pilot#saved');
  assert.equal(localizedUrl('/signin-with-chatgpt?return_to=%2Fcontact%2F',paths),'/signin-with-chatgpt?return_to=%2Fzh-CN%2Fcontact%2F');
  assert.equal(localizedUrl('/api/contact/',paths),'/api/contact/');
  assert.equal(localizedUrl('//example.com/contact/',paths),'//example.com/contact/');
  assert.equal(localizedUrl('https://example.com/contact/',paths),'https://example.com/contact/');
  assert.equal(localizedUrl('/resources/institutional-review-pack.md',paths),'/resources/institutional-review-pack.zh-CN.md');
});

test('translation escapes text and attributes while preserving source, code and form contracts', () => {
  const input = '<html lang="en"><body><a href="/contact/" title="Send enquiry">Send enquiry</a><a href="https://example.com/?a=1&amp;b=2">External</a><select name="topic"><option value="pilot">Pilot</option></select><pre><code>Send enquiry</code></pre><section data-original-source lang="en"><p>Send enquiry</p></section></body></html>';
  const output = localizeHtml(input,{messages:{'Send enquiry':'<img src=x onerror="alert(1)">','Pilot':'评估','External':'外部'},paths:new Set(['/contact/'])});
  assert.match(output,/<html lang="zh-CN">/);
  assert.match(output,/href="\/zh-CN\/contact\/" title="&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;"/);
  assert.doesNotMatch(output,/<img/);
  assert.match(output,/<option value="pilot">评估<\/option>/);
  assert.match(output,/<pre><code>Send enquiry<\/code><\/pre>/);
  assert.match(output,/<section data-original-source lang="en"><p>Send enquiry<\/p><\/section>/);
  assert.match(output,/href="https:\/\/example.com\/\?a=1&amp;b=2"/);
});

test('the bilingual site menu provides native navigation and controls beside desktop language switching', () => {
  const paths = new Set(['/docs/']);
  const en = layout({path:'/docs/', title:'Docs', description:'Documentation'}, '<main id="main"></main>');
  const zh = localizeHtml(en, {messages:{...homeTranslations, ...extraTranslations}, paths});

  for (const [html, menuLabel, prefix, currentLanguage] of [[en, 'Menu', '', 'en'], [zh, '菜单', '/zh-CN', 'zh-CN']]) {
    const header = html.match(/<header class="site-header\b[\s\S]*?<\/header>/)?.[0];
    assert.ok(header);
    assert.match(header, /class="brand"[\s\S]*data-search-open/);
    const menu = header.match(/<details class="mobile-menu">([\s\S]*?)<\/details>/)?.[1];
    assert.ok(menu);
    assert.ok(menu.trimStart().startsWith(`<summary>${menuLabel}</summary>`));
    assert.doesNotMatch(menu, /<details\b/);
    assert.ok(menu.includes(`href="${prefix}/docs/" aria-current="page"`));
    assert.match(menu, /data-language="en"[^>]*href="\/docs\/"[^>]*>EN<\/a>/);
    assert.match(menu, /data-language="zh-CN"[^>]*href="\/zh-CN\/docs\/"[^>]*>中文<\/a>/);
    assert.match(menu, new RegExp(`data-language="${currentLanguage}"[^>]*aria-current="page"`));
    assert.match(menu, /<button[^>]*id="theme-toggle"/);
    assert.match(menu, /<a[^>]*data-track="github"/);
    assert.equal((header.match(/id="theme-toggle"/g) || []).length, 1);
    assert.match(header, /<details class="language-switch">/);
  }
});

test('footer link groups and colophon preserve source, license and analytics in both languages', () => {
  const paths = new Set(['/docs/', '/licensing/', '/privacy/']);
  const en = layout({path:'/docs/', title:'Docs', description:'Documentation'}, '<main id="main"></main>');
  const zh = localizeHtml(en, {messages:{...homeTranslations, ...extraTranslations}, paths});

  for (const [html, groups, snapshot, date, prefix] of [
    [en, ['Project resources', 'Institutional resources', 'Policy resources'], 'Public source snapshot', sourceDate, ''],
    [zh, ['项目资料', '机构资料', '政策资料'], '公开源码快照', extraTranslations[sourceDate], '/zh-CN'],
  ]) {
    const footer = html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer);
    const [links, colophon] = footer.split('<div class="footer-colophon">');
    assert.equal((links.match(/<nav\b/g) || []).length, 3);
    for (const label of groups) assert.ok(links.includes(`>${label}</`), label);
    assert.ok(links.includes(`href="${prefix}/privacy/"`));
    assert.ok(colophon.includes(`href="${prefix}/licensing/"`));
    assert.ok(colophon.includes(`href="${repository}/tree/${sourceCommit}"`));
    const text = colophon.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
    assert.ok(text.includes(`${snapshot} · ${date} · ${sourceCommit.slice(0,7)}`));
    assert.match(colophon, /<button[^>]*data-privacy-open/);
  }
});
