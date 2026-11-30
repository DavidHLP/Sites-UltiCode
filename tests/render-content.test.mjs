import test from 'node:test';
import assert from 'node:assert/strict';
import {contentPage, layout, renderMarkdown, tableOfContents} from '../scripts/content/render-content.mjs';
import {repository, sourceCommit, sourceDate, sourceRoutes} from '../content/site-config.mjs';
import {guides} from '../content/guides.mjs';
import {projectPages} from '../content/project.mjs';
import {evaluationPages} from '../content/evaluation.mjs';
import homeTranslations from '../content/locales/zh-home-guides.mjs';
import projectTranslations from '../content/locales/zh-project.mjs';
import uiTranslations from '../content/locales/zh-ui.mjs';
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

test('authored and Markdown tables have caption-named, keyboard-focusable regions', () => {
  const docs = guides.find(page => page.path === '/docs/');
  const authored = contentPage(docs);
  const chinese = localizeHtml(authored, {messages:{...homeTranslations, ...uiTranslations}, paths:new Set(['/docs/'])});
  const source = contentPage({
    ...docs,
    body: renderMarkdown('## Inputs & outputs\n\n| Input | Output |\n| --- | --- |\n| 1 | 2 |', 'docs/REFERENCE.md'),
  });

  for (const [html, caption] of [[authored, 'Learning paths'], [chinese, '阅读路径'], [source, 'Inputs &amp; outputs']]) {
    const region = [...html.matchAll(/<div class="table-scroll"([^>]*)>\s*<table\b[^>]*>\s*<caption>([^<]+)<\/caption>/g)]
      .find(([, , title]) => title === caption);
    assert.ok(region, caption);
    assert.ok(region[1].includes(`aria-label="${caption}"`));
    assert.match(region[1], /tabindex="0"/);
    assert.match(region[1], /role="region"/);
    assert.match(html, /<thead>\s*<tr>\s*<th\b/);
  }
  assert.match(source, /<tbody>\s*<tr>\s*<td>1<\/td>\s*<td>2<\/td>/);
});

test('desktop and collapsed mobile outlines link to real headings in static HTML', () => {
  const docs = guides.find(page => page.path === '/docs/');
  const output = contentPage({...docs, body: renderMarkdown('## 备份与恢复\n\n## 备份与恢复', 'docs/OPERATIONS.md')});
  const desktop = output.match(/<aside class="page-outline">([\s\S]*?)<\/aside>/)?.[1];
  const mobile = output.match(/<details class="page-outline-mobile">\s*<summary>On this page<\/summary>([\s\S]*?)<\/details>/)?.[1];
  for (const outline of [desktop, mobile]) {
    assert.ok(outline);
    for (const id of ['备份与恢复', '备份与恢复-2']) {
      assert.ok(outline.includes(`href="#${id}"`));
      assert.ok(output.includes(`<h2 id="${id}">`));
    }
    assert.doesNotMatch(outline, /aria-current="location"/);
  }
});

test('only the institutional matrix has explicit stacked column labels and retains table header associations', () => {
  const pages = [...guides, ...projectPages, ...evaluationPages];
  const [institutions] = pages.filter(page => page.path === '/institutions/');
  const matrix = contentPage(institutions).match(/<table\b[^>]*\bclass="institution-matrix"[\s\S]*?<\/table>/)?.[0];
  assert.ok(matrix);
  const rows = matrix.match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/)[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g);
  for (const [, row] of rows) {
    assert.deepEqual([...row.matchAll(/data-label="([^"]+)"/g)].map(([, label]) => label), ['问题', '公开依据', '待验证']);
    assert.match(row, /<th\b[^>]*scope="row"/);
  }
  assert.equal((matrix.match(/scope="col"/g) || []).length, 3);
  for (const page of pages.filter(page => page !== institutions)) {
    assert.doesNotMatch(contentPage(page), /institution-matrix|data-label=/, page.path);
  }
});

test('product and documentation pages introduce their scope and next step in both languages', () => {
  const pages = [...guides, ...projectPages.filter(page => page.path !== '/contact/'), ...evaluationPages,
    ...Object.values(sourceRoutes).map(path => ({path, title:'Documentation', description:'Getting started', body:'<h2 id="source">Source</h2>', lang:'en'}))];
  const messages = {...homeTranslations, ...projectTranslations, ...uiTranslations, ...extraTranslations};
  const paths = new Set(pages.map(page => page.path));
  for (const page of pages) {
    const html = contentPage(page);
    for (const [output, labels] of [
      [html, ['What this page establishes', 'What this page does not establish', 'Next step']],
      [localizeHtml(html, {messages, paths}), ['本页确立', '本页不确立', '下一步']],
    ]) {
      const heading = output.match(/<header class="document-heading">([\s\S]*?)<\/header>/)?.[1];
      assert.ok(heading?.includes('<dl class="document-intro">'), page.path);
      for (const label of labels) assert.ok(heading.includes(`<dt>${label}</dt>`), `${page.path}: ${label}`);
      assert.equal((output.match(/class="button primary"/g) || []).length, 1, page.path);
    }
    const intro = html.match(/<dl class="document-intro">([\s\S]*?)<\/dl>/)[1];
    const missing = new Set();
    localizeHtml(intro, {messages, paths, missing});
    assert.deepEqual([...missing], [], page.path);
  }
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
