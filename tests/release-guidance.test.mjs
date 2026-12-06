import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import ts from 'typescript';
import { origin } from '../content/site-config.mjs';
import { projectPages } from '../content/project.mjs';
import { guides } from '../content/guides.mjs';
import upstream from '../content/upstream.json' with { type: 'json' };

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const attribute = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]+)"`))?.[1];
const screenshotFile = (src) => new URL(`../public${src}`, import.meta.url);

test('generated discovery resources use the confirmed official origin', async () => {
  // CI runs tests before the production build; generate the resources under test.
  execFileSync(process.execPath, ['scripts/content/build-content.mjs'], {
    cwd: new URL('..', import.meta.url), stdio: 'pipe',
  });
  assert.equal(origin, 'https://ulticode.davidhlp.dpdns.org');
  for (const path of ['public/robots.txt', 'public/sitemap.xml', 'public/llms.txt', 'public/resources/institutional-review-checklist.md']) {
    const text = await read(path);
    assert.ok(text.includes(origin), path);
    assert.ok(!text.includes('ulticode.bloomywren4096.chatgpt.site'), path);
  }
});

test('previously cached screenshot failures use versioned image and full-size URLs', async () => {
  const pages = JSON.parse(await read('generated/site-pages.json'));
  const names = ['management-problems.jpg', 'console-problem-list.jpg', 'console-solutions.jpg', 'console-rankings.jpg', 'agent-analysis-accepted.jpg'];
  for (const prefix of ['', '/zh-CN']) {
    const showcase = pages[`${prefix}/showcase/`];
    for (const name of names) {
      const url = `/assets/screenshots/${name}?v=20261029`;
      const preview = `/assets/screenshots/previews/${name.replace('.jpg', '.webp')}?v=20261029`;
      assert.ok(showcase.includes(`src="${preview}"`), `${prefix}: versioned image ${name}`);
      assert.ok(showcase.includes(`href="${url}"`), `${prefix}: versioned full-size link ${name}`);
    }
    assert.ok(pages[`${prefix}/`].includes('src="/assets/screenshots/previews/console-problem-list.webp?v=20261029"'), `${prefix}: homepage practice plate`);
  }
  for (const [path, html] of Object.entries(pages)) {
    for (const name of names) {
      assert.ok(!html.includes(`/assets/screenshots/${name}"`), `${path}: unversioned ${name}`);
    }
  }
});

test('home and showcase render complete evidence plates in both languages', async () => {
  const pages = JSON.parse(await read('generated/site-pages.json'));
  for (const [prefix, originalLabel, localSource] of [
    ['', 'Open full image', 'Local development'],
    ['/zh-CN', '打开原图', '本地开发'],
  ]) {
    for (const [route, count] of [['/', 4], ['/showcase/', upstream.screenshots.length + 11]]) {
      const html = pages[prefix + route];
      const plates = [...html.matchAll(/<figure class="evidence-plate\b[^"]*"[^>]*>([\s\S]*?)<\/figure>/g)];
      assert.equal(plates.length, count, prefix + route);
      for (const [index, [figure, plate]] of plates.entries()) {
        const image = plate.match(/<img\b[^>]*\bsrc="([^"]+)"[^>]*>/);
        assert.ok(image, 'plate image');
        const [img, src] = image;
        assert.match(plate, /class="evidence-plate-frame"/);
        assert.match(plate, /class="evidence-plate-title"/);
        assert.match(plate, new RegExp(`class="evidence-plate-number">${String(index + 1).padStart(2, '0')}<`));
        const metadata = /<span class="evidence-plate-source">[^<]+<\/span>[\s\S]*?<span class="evidence-plate-theme">[^<]+<\/span>/;
        assert.match(plate.slice(0, plate.indexOf('<figcaption')), metadata);
        assert.match(plate.slice(plate.indexOf('<figcaption')), metadata);
        assert.match(plate, /class="evidence-plate-description\b[^"]*"[^>]*>\s*(?:<strong>[^<]+<\/strong>\s*)?[^<]+/);
        const original = plate.match(/<a class="evidence-plate-original" href="([^"]+)"/)?.[1];
        assert.ok(plate.includes(`href="${original}">${originalLabel} ↗<`), src);
        assert.ok(original?.startsWith('/assets/screenshots/') && !original.includes('/previews/'), src);
        assert.match(img, /\bwidth="[1-9]\d*"[^>]*\bheight="[1-9]\d*"/);
        assert.match(img, /\bloading="lazy"/);
        assert.match(figure, /evidence-plate--(reference|workflow)/);
        if (original.endsWith('landing-light.jpg')) {
          assert.match(figure, /evidence-plate--reference/);
          assert.match(plate, /id="local-landing-warning"/);
          assert.match(img, /aria-describedby="local-landing-warning"/);
          assert.ok(plate.includes(`>${localSource}<`));
        }
        if (img.includes('data-public-reference')) assert.match(figure, /evidence-plate--reference/);
        if (route === '/') assert.match(figure, /evidence-plate--workflow/);
      }
      assert.equal([...html.matchAll(/<img\b/g)].length, count, 'all images in the gallery are plates');
    }
  }
});

const showcaseSections = ['practice-gallery', 'contests-gallery', 'submissions-gallery', 'community-contests-gallery', 'management-gallery', 'local-agent'];

test('showcase references survive manifest reordering and identify a missing screenshot by filename', async (t) => {
  const fixture = await mkdtemp(join(tmpdir(), 'sites-showcase-'));
  t.after(() => rm(fixture, {recursive: true, force: true}));
  for (const path of ['content', 'scripts/content']) {
    await cp(new URL(`../${path}`, import.meta.url), join(fixture, path), {recursive: true});
  }
  await symlink(fileURLToPath(new URL('../node_modules', import.meta.url)), join(fixture, 'node_modules'), 'junction');
  await mkdir(join(fixture, 'public/assets/screenshots'), {recursive: true});
  // This fixture exercises the HTML build. The image pipeline has its own budget test.
  const build = () => execFileSync(process.execPath, ['scripts/content/build-content.mjs'], {cwd: fixture, stdio: 'pipe'});
  const manifest = join(fixture, 'content/upstream.json');
  const screenshots = [...upstream.screenshots].reverse();
  await writeFile(manifest, JSON.stringify({...upstream, screenshots}));
  build();
  const expected = JSON.parse(await read('generated/site-pages.json'));
  const reordered = JSON.parse(await readFile(join(fixture, 'generated/site-pages.json'), 'utf8'));
  for (const route of ['/showcase/', '/zh-CN/showcase/']) {
    assert.ok(reordered[route] === expected[route], `${route} preserves plate order and public anchors`);
  }

  const missing = 'problem-set-dark.png';
  await writeFile(manifest, JSON.stringify({...upstream, screenshots: screenshots.filter(shot => shot.filename !== missing)}));
  assert.throws(build, /Missing showcase screenshot: problem-set-dark\.png/);
});

test('the showcase workflow index links to six sections in both languages', async () => {
  const pages = JSON.parse(await read('generated/site-pages.json'));
  for (const [prefix, labels] of [
    ['', ['Find problems', 'Contests', 'Submissions', 'Community', 'Management interfaces', 'Agent workspace']],
    ['/zh-CN', ['找题', '比赛', '提交', '社区', '管理界面', 'Agent 工作区']],
  ]) {
    const html = pages[`${prefix}/showcase/`];
    const index = html.match(/<nav id="showcase-workflows"[^>]*>([\s\S]*?)<\/nav>/);
    assert.ok(index, `${prefix}: workflow index`);
    const links = [...index[1].matchAll(/<a href="#([^"]+)">([^<]+)<\/a>/g)];
    assert.deepEqual(links.map(link => link[1]), showcaseSections);
    assert.deepEqual(links.map(link => link[2]), labels);
    for (const [, target] of links) {
      const section = html.indexOf(`<section id="${target}"`);
      assert.ok(section > index.index, `${prefix}: ${target} resolves to a section below the index`);
    }
  }
});

test('each showcase workflow has one primary plate and management and Agent start collapsed', async () => {
  const pages = JSON.parse(await read('generated/site-pages.json'));
  for (const prefix of ['', '/zh-CN']) {
    const html = pages[`${prefix}/showcase/`];
    for (const id of showcaseSections) {
      const section = html.match(new RegExp(`<section id="${id}"[^>]*>([\\s\\S]*?)</section>`))?.[1];
      assert.ok(section, id);
      assert.equal([...section.matchAll(/<figure class="evidence-plate evidence-plate--workflow"/g)].length, 1, id);
      if (id === 'management-gallery' || id === 'local-agent') {
        const details = section.match(/<details\b([^>]*)>\s*<summary>[^<]+<\/summary>([\s\S]*?)<\/details>/);
        assert.ok(details, `${id}: disclosure has a native summary`);
        assert.doesNotMatch(details[1], /\bopen\b/);
        assert.match(details[2], /evidence-plate--workflow/);
        if (id === 'management-gallery') {
          for (const image of ['management-problems.webp', 'submissions-audit-dark.webp']) {
            assert.ok(details[2].includes(`src="/assets/screenshots/previews/${image}`), image);
          }
        }
      }
    }
  }
});

test('the local Landing screenshot ends the showcase with its warning and original link', async () => {
  const pages = JSON.parse(await read('generated/site-pages.json'));
  for (const [prefix, originalLabel] of [['', 'Open full image'], ['/zh-CN', '打开原图']]) {
    const html = pages[`${prefix}/showcase/`];
    const last = [...html.matchAll(/<figure\b[^>]*>[\s\S]*?<\/figure>/g)].at(-1)?.[0];
    assert.ok(last, prefix);
    assert.match(last, /evidence-plate--reference/);
    assert.match(last, /id="local-landing-warning"/);
    assert.match(last, /src="\/assets\/screenshots\/previews\/landing-light\.webp"[^>]*aria-describedby="local-landing-warning"/);
    assert.ok(last.includes(`href="/assets/screenshots/landing-light.jpg">${originalLabel} ↗<`));
  }
});

test('home plates show practice, the judging workspace, contests and community', async () => {
  const pages = JSON.parse(await read('generated/site-pages.json'));
  for (const prefix of ['', '/zh-CN']) {
    const path = prefix + '/';
    const html = pages[path];
    assert.deepEqual(html.match(/management-problems\.jpg|submissions-audit-dark\.png|landing-light\.jpg/g) ?? [], [], path);
    const screenshots = [...html.matchAll(/<img\b[^>]*\bsrc="\/assets\/screenshots\/([^"?]+)[^"]*"/g)];
    assert.deepEqual(screenshots.map(([, name]) => name), [
      'previews/console-problem-list.webp', 'previews/problem-detail-dark.webp', 'contests-dark.png', 'forum-list-light.png',
    ], path);
    const showcase = pages[prefix + '/showcase/'];
    for (const [, id] of html.matchAll(/href="[^"]*\/showcase\/#([^"]+)"/g)) {
      assert.ok(showcase.includes('id="' + id + '"'), path + ' showcase link #' + id);
    }
  }
});

test('home presents its review pack, evaluation and verification in one evidence section', async () => {
  const pages = JSON.parse(await read('generated/site-pages.json'));
  for (const prefix of ['', '/zh-CN']) {
    const html = pages[prefix + '/'];
    assert.doesNotMatch(html, /\bopportunities-section\b/, prefix + '/');
    const sections = [...html.matchAll(/<section\b[^>]*aria-labelledby="evidence-title"[^>]*>([\s\S]*?)<\/section>/g)];
    assert.equal(sections.length, 1, prefix + '/');
    const [, review] = sections[0];
    assert.match(review, /id="pilot-open"/);
    assert.match(review, /data-track="review_download"/);
    assert.ok(review.includes('href="' + prefix + '/verification/"'));
  }
});

test('home hero leads with product and actions before a single three-step illustration', async () => {
  const pages = JSON.parse(await read('generated/site-pages.json'));
  for (const prefix of ['', '/zh-CN']) {
    const hero = pages[prefix + '/'].match(/<section\b[^>]*aria-labelledby="hero-title"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    assert.ok(hero, prefix + '/');
    assert.doesNotMatch(hero, /\bproduct-figure\b/, prefix + '/');
    assert.match(hero, /class="intro-label"[\s\S]*<h1\b[\s\S]*class="hero-description"[\s\S]*data-track="hero_get_started"[\s\S]*data-track="hero_showcase"[\s\S]*<figure\b/);
    assert.equal((hero.match(/<figure\b/g) || []).length, 1);
    // The HTML/CSS illustration replaces the hero image, so there is no image fetch to prioritize.
    assert.doesNotMatch(hero, /<img\b/);
    const steps = hero.match(/<ol\b[^>]*>([\s\S]*?)<\/ol>/)?.[1];
    assert.ok(steps);
    assert.equal((steps.match(/<li\b/g) || []).length, 3);
    assert.match(steps, /id="run-sample"[\s\S]*id="sample-verdict" role="status"/);
  }
  for (const stylesheet of ['public/styles.css', 'public/site.css']) {
    assert.doesNotMatch(await read(stylesheet), /\.product-figure[^{}]*\{[^}]*\border\s*:\s*-1/);
  }
});

test('plate numbers and metadata use the locked typographic weights', async () => {
  const site = await read('public/site.css');
  assert.match(site, /\.evidence-plate-number\s*\{[^}]*font-weight:\s*600\b/);
  assert.match(site, /\n\.evidence-plate-meta\s*\{[^}]*font-weight:\s*500\b/);
  assert.match(site, /\n\.evidence-plate-meta\s*\{[^}]*line-height:\s*var\(--meta-line\)/);
});

test('document prose and intros use the measure defined for each language', async () => {
  const [styles, site] = await Promise.all([read('public/styles.css'), read('public/site.css')]);
  assert.match(styles, /\[lang\|="en"\]\s*\{[^}]*--measure:\s*68ch/);
  assert.match(styles, /\[lang\|="zh"\]\s*\{[^}]*--measure:\s*34em/);
  assert.match(site, /\n\.prose:not\(\.source-prose\),\s*\.source-prose > \*\s*\{[^}]*max-width:\s*var\(--measure\)/);
  assert.match(site, /\n\.document-intro\s*\{[^}]*max-width:\s*var\(--measure\)/);
  assert.match(site, /\n\.document-heading\s*>\s*p:last-child\s*\{[^}]*max-width:\s*var\(--measure\)/);
});

test('source documents leave room for the original language measure and label the Chinese title', async () => {
  const pages = JSON.parse(await read('generated/site-pages.json'));
  const chineseSource = pages['/docs/source/overview/'];
  assert.match(chineseSource, /<h1 lang="zh-CN">文档入口<\/h1>/);
  assert.match(chineseSource, /<div class="prose source-prose">[\s\S]*?<section data-original-source lang="zh-CN">/);
  const englishSource = pages['/zh-CN/docs/source/readme-en/'];
  assert.match(englishSource, /<h1>UltiCode 仓库概览（英文原文）<\/h1>/);
  assert.match(englishSource, /<div class="prose source-prose">[\s\S]*?<section data-original-source lang="en">/);
});

test('image loading reserves intrinsic space and defers plates below the home illustration', async () => {
  const pages = JSON.parse(await read('generated/site-pages.json'));
  for (const [route, html] of Object.entries(pages)) {
    const images = [...html.matchAll(/<img\b[^>]*>/g)].map(([img]) => img);
    for (const img of images) {
      assert.match(img, /\bwidth="[1-9]\d*"/, route);
      assert.match(img, /\bheight="[1-9]\d*"/, route);
      assert.match(img, /\bloading="lazy"/, route);
      assert.doesNotMatch(img, /fetchpriority="high"/, route);
    }
  }
  const css = await read('public/site.css');
  assert.match(css, /\.evidence-plate--workflow[^{}]*\{[^}]*aspect-ratio:\s*16\s*\/\s*10/);
  assert.match(css, /\.evidence-plate--workflow[^{}]*\{[^}]*object-fit:\s*contain/);
  const styles = css + await read('public/styles.css');
  assert.doesNotMatch(styles, /[^{}]*\.(?:evidence-plate|showcase|local-landing-shot)[^{}]*\{[^}]*object-fit:\s*cover/);
  assert.match(css, /\.evidence-plate-bar\s*\{[^}]*min-height:\s*36px/);
  assert.match(css, /@media\s*\(max-width:\s*480px\)\s*\{\s*\.evidence-plate-bar[^{}]*\{[^}]*display:\s*none/);
  assert.match(css, /\.site-header :is\(\.search-open, \.theme-toggle\)\[hidden\]\s*\{[^}]*display:\s*inline-flex\s*!important[^}]*visibility:\s*hidden/);
});

test('generated screenshot previews stay within their byte and source width budgets', async () => {
  const pages = JSON.parse(await read('generated/site-pages.json'));
  const files = new Map();
  const sizeFailures = new Set();
  const formatFailures = new Set();
  const checkedPairs = new Set();
  for (const [route, html] of Object.entries(pages)) {
    const eager = new Map();
    for (const [block] of html.matchAll(/<figure\b[^>]*>[\s\S]*?<\/figure>|<img\b[^>]*>/g)) {
      for (const [tag] of block.matchAll(/<img\b[^>]*>/g)) {
        const src = attribute(tag, 'src');
        if (!src?.startsWith('/assets/screenshots/')) continue;
        const original = block.match(/<a class="evidence-plate-original" href="([^"]+)"/)?.[1] ?? src;
        for (const url of [src, original]) {
          if (files.has(url)) continue;
          const bytes = await readFile(screenshotFile(url));
          const {width, height, format} = await sharp(bytes).metadata();
          files.set(url, {bytes, width, height, format});
        }
        const preview = files.get(src);
        const source = files.get(original);
        const budget = block.startsWith('<figure class="evidence-plate evidence-plate--workflow') ? 250_000 : 180_000;
        if (preview.bytes.length >= budget) sizeFailures.add(`${src}: ${preview.bytes.length} B (must be <${budget} B)`);
        assert.ok(preview.width <= source.width, `${route}: ${src} exceeds source width`);
        assert.equal(Number(attribute(tag, 'width')), preview.width, `${route}: ${src} intrinsic width`);
        assert.equal(Number(attribute(tag, 'height')), preview.height, `${route}: ${src} intrinsic height`);
        if (!['png', 'webp'].includes(preview.format)) formatFailures.add(`${src}: must be PNG or lossless WebP`);
        const pair = `${src} ${original}`;
        if (preview.format === 'webp' && !checkedPairs.has(pair)) {
          assert.notEqual(src, original, `${src}: missing a distinct original`);
          // VP8L is the first image chunk in the WebP emitted by the content build.
          assert.equal(preview.bytes.toString('ascii', 12, 16), 'VP8L', `${src}: lossless encoding`);
          const expected = sharp(source.bytes).resize({width: preview.width, withoutEnlargement: true});
          const pixels = await sharp(preview.bytes).ensureAlpha().raw().toBuffer();
          assert.ok(pixels.equals(await expected.ensureAlpha().raw().toBuffer()), `${src}: pixel difference`);
          assert.ok(Math.abs(preview.height - source.height * preview.width / source.width) <= 0.5, `${src}: source aspect ratio`);
          checkedPairs.add(pair);
        }
        // Chromium also checks lazy previews that intersect the initial viewport.
        if (attribute(tag, 'loading') !== 'lazy') eager.set(screenshotFile(src).pathname, preview.bytes.length);
      }
    }
    assert.ok([...eager.values()].reduce((total, size) => total + size, 0) < 500_000, `${route}: eager previews`);
  }
  assert.ok(files.size > 0, 'screenshot previews were checked');
  assert.deepEqual([...sizeFailures], []);
  assert.deepEqual([...formatFailures], []);
});

test('public pages load the same theme colors when light-dark() is unavailable', async () => {
  const [styles, site] = await Promise.all([read('public/styles.css'), read('public/site.css')]);
  const themeColors = [...styles.matchAll(/^  (--[\w-]+): light-dark\((.*), (.*)\);$/gm)];
  assert.ok(themeColors.length > 0);
  assert.match(site, /@supports not \(color: light-dark\(white, black\)\)/);
  for (const [, token, light, dark] of themeColors) {
    assert.ok(site.includes(`${token}: var(--legacy-light, ${light}) var(--legacy-dark, ${dark});`), token);
  }
  assert.match(site, /\.demo-run \{[^}]*border-color: var\(--demo-run-border, light-dark\(var\(--plate-ink-2\), var\(--btn-border\)\)\)/);
});

test('HTML routing reuses the favicon and provides fresh strict CSP nonces', async () => {
  const source = (await read('app/[[...slug]]/route.ts')).replace(
    "'../../generated/site-pages.json'",
    `'${new URL('../generated/site-pages.json', import.meta.url).href}' with { type: 'json' }`,
  );
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
  const { GET } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
  for (const path of ['/favicon.ico', '/favicon.ico/', '/favicon.ico?probe=1']) {
    const response = GET(new Request(`${origin}${path}`));
    assert.equal(response.status, 308);
    assert.equal(response.headers.get('location'), `${origin}/favicon.svg`);
    assert.equal(await response.text(), '');
  }
  const nonces = new Set();
  for (const path of ['/showcase/', '/zh-CN/showcase/', '/missing/', '/zh-CN/missing/']) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = GET(new Request(`${origin}${path}`));
      assert.equal(response.status, path.includes('missing') ? 404 : 200);
      assert.equal(response.headers.get('content-language'), path.startsWith('/zh-CN/') ? 'zh-CN' : 'en');
      const csp = response.headers.get('content-security-policy');
      const nonce = csp.match(/script-src 'self' 'nonce-([A-Za-z0-9+/=]+)'/);
      assert.ok(nonce, 'response header must supply a nonce for Cloudflare');
      assert.equal(Buffer.from(nonce[1], 'base64').length, 16);
      assert.ok(!nonces.has(nonce[1]), 'each response needs a new nonce');
      nonces.add(nonce[1]);
      assert.match(csp, /object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'/);
      assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
      assert.equal(response.headers.get('cache-control'), 'public, max-age=0, must-revalidate');
    }
  }
});

test('current guidance describes administrator opt-in without rewriting dated observations', async () => {
  const product = projectPages.find(page => page.path === '/product/').body;
  assert.match(product, /experimental feature, disabled when its setting is absent/);
  assert.match(product, /source consent and persistence permissions/);
  const gettingStarted = guides.map(page => page.body).join('\n');
  assert.match(gettingStarted, /Agent review is experimental and disabled by default/);
  for (const path of ['content/review-pack.md', 'content/review-pack.zh-CN.md']) {
    const pack = await read(path);
    assert.match(pack, /experimental Agent is off by default|实验性 Agent 默认关闭/);
  }
  assert.match(await read('content/upstream/docs/PRODUCT.md'), /缺少设置时默认关闭/);
  assert.match(await read('content/evaluation.mjs'), /enabled=true/);
  assert.match(await read('scripts/content/build-content.mjs'), /source below is preserved as published/);
});

test('public workflows, reference images and downloads are available in both languages', async () => {
  const pages = JSON.parse(await read('generated/site-pages.json'));
  for (const prefix of ['', '/zh-CN']) {
    for (const guide of ['practice-and-community', 'contests', 'administration']) {
      assert.ok(pages[`${prefix}/docs/${guide}/`], `${prefix}/${guide}`);
      assert.ok(pages[`${prefix}/docs/`].includes(`${prefix}/docs/${guide}/`));
    }
    const showcase = pages[`${prefix}/showcase/`];
    assert.equal((showcase.match(/<img data-public-reference /g) || []).length, upstream.screenshots.length);
    assert.equal((showcase.match(/<img /g) || []).length, upstream.screenshots.length + 11);
    for (const name of ['judge-cpp-accepted.jpg', 'agent-analysis-accepted.jpg', 'agent-analysis-ready.jpg', 'agent-analysis-result.jpg']) {
      assert.ok(showcase.includes(`/assets/screenshots/${name}`), `${prefix}: ${name}`);
    }
    assert.match(showcase, /earlier Sandbox Error and a later Accepted result|修复前的 Sandbox Error 和修复后的 Accepted/);
    assert.match(showcase, /earlier error analysis and a later Accepted result analysis|此前错误的分析和之后 Accepted 结果的分析/);
    assert.match(showcase, /earlier attempt that did not complete|此前未完成的分析/);
    assert.match(showcase, /submission source was not sent|提交源码未发送/);
    assert.match(showcase, /not a verified diagnosis|并非经验证的诊断/);
    assert.match(showcase, /src="\/assets\/screenshots\/previews\/landing-light\.webp" width="880" height="501"/);
    assert.match(showcase, /src="\/assets\/screenshots\/previews\/management-problems\.webp\?v=20261029" width="1280" height="720"/);
    assert.match(showcase, /src="\/assets\/screenshots\/previews\/console-problem-list\.webp\?v=20261029" width="1264" height="720"/);
    for (const name of ['console-forum-detail.jpg', 'console-solutions.jpg', 'console-appearance.jpg', 'console-rankings.jpg']) {
      assert.ok(showcase.includes(`/assets/screenshots/${name}`), `${prefix}: ${name}`);
    }
    assert.match(showcase, /local development interfaces and example data|本地开发界面和示例数据/);
    assert.match(showcase, /unverified UI wording, not product guarantees|未经验证的界面文案，不构成产品保证/);
    for (let number = 1; number <= upstream.screenshots.length; number++) {
      assert.ok(showcase.includes(`id="interface-${number}"`));
    }
    assert.ok(pages[`${prefix}/updates/`].includes(upstream.releases[0].url));
  }
  for (const screenshot of upstream.screenshots) {
    const bytes = await readFile(new URL(`../public/assets/screenshots/${screenshot.filename}`, import.meta.url));
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16), screenshot.width);
    assert.equal(bytes.readUInt32BE(20), screenshot.height);
  }
  for (const suffix of ['', '.zh-CN']) {
    const pack = await read(`public/resources/institutional-review-pack${suffix}.md`);
    assert.ok(pack.includes(upstream.sourceCommit));
    assert.doesNotMatch(pack, /\{\{SOURCE_/);
  }
});
