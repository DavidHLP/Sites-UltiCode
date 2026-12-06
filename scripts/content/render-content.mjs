import MarkdownIt from 'markdown-it';
import path from 'node:path';
import {costAndAvailabilityLabel, screenshotProvenance} from '../../content/project.mjs';
import {origin, repository, sourceCommit, sourceDate, sourceRoutes} from '../../content/site-config.mjs';
import {guideIntros} from '../../content/locales/zh-home-guides.mjs';
import {projectIntros} from '../../content/locales/zh-project.mjs';
import {sourceIntroductions, sourceIntroScopeLimit} from '../../content/locales/zh-extra.mjs';
import {screenshotPreview} from './screenshot-previews.mjs';

export const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const slug = value => value.normalize('NFKC').toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/[\s_]+/g, '-').replace(/^-+|-+$/g, '') || 'section';

const markdown = new MarkdownIt({html: false, linkify: false, typographer: false});

function sourceLink(href, file) {
  if (href.startsWith('#') || /^(https?:|mailto:)/i.test(href)) return href;
  const [relative, fragment] = href.split('#');
  const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file), relative));
  if (sourceRoutes[resolved]) return sourceRoutes[resolved] + (fragment ? `#${fragment}` : '');
  return `${repository}/blob/${sourceCommit}/${resolved}${fragment ? `#${fragment}` : ''}`;
}

export function renderMarkdown(input, file) {
  const text = file.startsWith('README') ? input.replace(/^<\/?div[^>]*>\s*$/gm, '').replace(/^<\/?details>\s*$/gm, '').replace(/^<summary>(.*?)<\/summary>\s*$/gm, '**$1**') : input;
  const tokens = markdown.parse(text, {});
  const seen = new Map();
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    if (token.type === 'th_open' || token.type === 'td_open') {
      const alignment = /^text-align:(left|center|right)$/.exec(token.attrGet('style') || '')?.[1];
      if (alignment) {
        token.attrs = token.attrs.filter(([name]) => name !== 'style');
        token.attrJoin('class', `align-${alignment}`);
      }
    }
    if (token.type === 'heading_open') {
      const title = tokens[index + 1].content;
      const base = slug(title);
      const count = (seen.get(base) || 0) + 1;
      seen.set(base, count);
      token.attrSet('id', count === 1 ? base : `${base}-${count}`);
      if (token.tag === 'h1') { token.tag = 'h2'; tokens[index + 2].tag = 'h2'; }
    }
    for (const child of token.children || []) {
      if (child.type === 'link_open') child.attrSet('href', sourceLink(child.attrGet('href') || '', file));
      if (child.type === 'image') {
        const original = child.attrGet('src') || '';
        const filename = path.posix.basename(original);
        // Only locally reviewed reference screenshots are embedded in source pages.
        const allowed = ['problem-detail-dark.png','problem-set-dark.png','contests-dark.png','submissions-list-dark.png','admin-dashboard-dark.png','user-management-dark.png','contest-management-dark.png','forum-list-light.png'];
        child.attrSet('src', allowed.includes(filename) ? `/assets/screenshots/${filename}` : '');
        child.attrSet('loading', 'lazy');
        child.attrSet('width', '1496');
        child.attrSet('height', '933');
      }
    }
  }
  return markdown.renderer.render(tokens, markdown.options, {});
}

export function plainText(html) {
  return markdown.utils.unescapeAll(html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
}

export function tableOfContents(html) {
  return [...html.matchAll(/<h2\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)].map(match => ({id: match[1], title: plainText(match[2])}));
}

function renderEvidencePlates(html) {
  // Match the authored home and showcase figures before localization.
  const figures = /(?:<h3([^>]*)>([^<]*)<\/h3>\s*)?<figure (?:data-workflow-plate|data-showcase-plate="(workflow|reference)")>(<a\b[^>]*>)(<img\b[^>]*>)<\/a><figcaption([^>]*)>([\s\S]*?)<\/figcaption><\/figure>/g;
  let number = 0;
  return html.replace(figures, (_, headingAttrs, heading, showcaseType, link, image, captionAttrs, caption) => {
    const original = image.match(/\bsrc="([^"]+)"/)[1];
    const filename = path.posix.basename(original.split('?')[0]);
    const {source, theme, date, commit} = screenshotProvenance(filename);
    const type = showcaseType ?? 'workflow';
    const metadata = `<span class="evidence-plate-source">${source}</span><span class="evidence-plate-theme">${theme}</span>`;
    const provenance = date ? `<time datetime="${date}">${date}</time>` : commit ? `<span>${commit}</span>` : '';
    const homeCaption = showcaseType ? null : caption.match(/^<strong>([^<]+)<\/strong><span>([^<]+)<\/span>$/);
    const title = heading === undefined
      ? `<span class="evidence-plate-title">${homeCaption?.[1] || 'Landing'}</span>`
      : `<h3 class="evidence-plate-title"${headingAttrs}>${heading}</h3>`;
    const description = homeCaption?.[2] || caption;
    const warningId = captionAttrs.match(/\bid="([^"]+)"/)?.[1];
    const descriptionAttributes = warningId ? `class="evidence-plate-description callout" id="${warningId}"` : 'class="evidence-plate-description"';
    const preview = screenshotPreview(original);
    const previewImage = preview ? image.replace(`src="${original}"`, `src="${preview.src}"`) : image;
    const sizedImage = preview?.width
      ? previewImage.replace(/\bwidth="\d+" height="\d+"/, `width="${preview.width}" height="${preview.height}"`)
      : previewImage;
    const lazyImage = sizedImage.includes(' loading=') ? sizedImage : sizedImage.replace(/>$/, ' loading="lazy">');
    return `<figure class="evidence-plate evidence-plate--${type}${warningId ? ' local-landing-shot' : ''}">
      <div class="evidence-plate-frame">
        <div class="evidence-plate-bar"><span class="evidence-plate-number">${String(++number).padStart(2, '0')}</span>${title}<span class="evidence-plate-meta">${metadata}</span></div>
        <div class="evidence-plate-media">${link}${lazyImage}</a></div>
      </div>
      <figcaption class="evidence-plate-caption">
        <span class="evidence-plate-meta">${metadata}</span>
        <span ${descriptionAttributes}>${description}</span>
        ${provenance}<a class="evidence-plate-original" href="${original}">Open full image ↗</a>
      </figcaption>
    </figure>`;
  });
}

const mainNavigation = [['/product/','Product'],['/get-started/','Get started'],['/docs/','Docs'],['/updates/','Updates'],['/community/','Community'],['/institutions/','For institutions']];
const brand = `<a class="brand" href="/" aria-label="UltiCode home"><span class="brand-mark" aria-hidden="true">u<span>c</span></span>UltiCode<span class="brand-period">.</span></a>`;
const themeToggle = `<button class="theme-toggle" id="theme-toggle" type="button" aria-label="Switch color theme" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.5A8.8 8.8 0 0 1 9.5 3.5 9 9 0 1 0 20.5 14.5Z"/></svg><span id="theme-label">Dark mode</span></button>`;
const githubLink = `<a class="github-link" data-track="github" href="${repository}">GitHub <span aria-hidden="true">↗</span></a>`;

function languageLinks(current, english, chinese) {
  return `<a data-language="en" lang="en" hreflang="en" href="${current}" aria-current="page">${english}</a><a data-language="zh-CN" lang="zh-CN" hreflang="zh-CN" href="/zh-CN${current}">${chinese}</a>`;
}

export function header(current) {
  const navigation = `<nav aria-label="Main navigation">${mainNavigation.map(([href,title]) => `<a href="${href}"${current === href ? ' aria-current="page"' : ''}>${title}</a>`).join('')}</nav>`;
  return `<a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header wrap">
    ${brand}
    ${navigation}
    <div class="header-actions">
      <button class="search-open" type="button" data-search-open hidden aria-label="Search documentation">
        <span class="search-text">Search</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/></svg>
      </button>
      <details class="language-switch">
        <summary aria-label="Language" title="Language"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg></summary>
        <nav class="language-menu" aria-label="Language">${languageLinks(current, 'English', '简体中文')}</nav>
      </details>
      <details class="mobile-menu">
        <summary>Menu</summary>
        <div class="mobile-menu-panel">
          ${navigation}
          <nav class="mobile-languages" aria-label="Language">${languageLinks(current, 'EN', '中文')}</nav>
          ${themeToggle}
          ${githubLink}
        </div>
      </details>
    </div>
  </header>`;
}

export function footer() {
  return `<footer class="site-footer wrap">
    <div class="footer-links">
      <nav aria-labelledby="footer-project">
        <p id="footer-project">Project resources</p>
        <a href="/get-started/">Get started</a>
        <a href="/docs/">Documentation</a>
        <a href="/showcase/">Interface showcase</a>
        <a href="/verification/">Local verification</a>
        <a href="/updates/">Versions and updates</a>
        <a href="/community/">Community and contribution</a>
      </nav>
      <nav aria-labelledby="footer-institutions">
        <p id="footer-institutions">Institutional resources</p>
        <a href="/institutions/">Institutional evaluation</a>
        <a href="/deployment/">Deployment</a>
        <a href="/pricing/">${costAndAvailabilityLabel}</a>
        <a href="/contact/">Contact the project</a>
      </nav>
      <nav aria-labelledby="footer-policy">
        <p id="footer-policy">Policy resources</p>
        <a href="/security/">Security</a>
        <a href="/privacy/">Website privacy</a>
      </nav>
    </div>
    <div class="footer-colophon">
      <a href="/licensing/">MIT license and content rights</a>
      <a href="${repository}/tree/${sourceCommit}"><span>Public source snapshot <span aria-hidden="true">·</span> <span>${sourceDate}</span> <span aria-hidden="true">·</span> <span>${sourceCommit.slice(0,7)}</span> <span aria-hidden="true">↗</span></span></a>
      <button class="text-link" type="button" data-privacy-open hidden>Analytics preferences</button>
    </div>
  </footer>`;
}

const sidebar = `<aside class="docs-sidebar"><nav aria-label="Documentation navigation"><p>Start here</p><a href="/get-started/">Getting started</a><a href="/docs/first-submission/">First submission</a><a href="/docs/practice-and-community/">Practice and community</a><a href="/docs/contests/">Contests</a><a href="/docs/administration/">Administration</a><a href="/docs/troubleshooting/">Troubleshooting</a><p>Evaluate and operate</p><a href="/product/">Product and boundaries</a><a href="/institutions/">For institutions</a><a href="/deployment/">Deployment</a><a href="/security/">Security</a><a href="/pricing/">${costAndAvailabilityLabel}</a><p>Source library · 中文</p><a href="/docs/source/product/">Product and domain</a><a href="/docs/source/architecture/">Architecture</a><a href="/docs/source/development/">Development</a><a href="/docs/source/operations/">Operations</a><a href="/docs/source/reference/">API and authentication</a><p>Open source</p><a href="/updates/">Updates</a><a href="/community/">Contribute</a><a href="/licensing/">License</a></nav></aside>`;

const documentIntros = {...guideIntros, ...projectIntros};
const sourceFiles = new Map(Object.entries(sourceRoutes).map(([file, route]) => [route, file]));

function wrapTables(body, title) {
  let section = title;
  return body.replace(/<div class="table-scroll">\s*(<table\b[\s\S]*?<\/table>)\s*<\/div>/g, '$1')
    .replace(/<(h[2-6])\b[^>]*>([\s\S]*?)<\/\1>|(<table\b[^>]*>)([\s\S]*?)<\/table>/g, (html, heading, text, table, contents) => {
      if (heading) {
        section = plainText(text);
        return html;
      }
      const caption = contents.match(/^\s*<caption>([\s\S]*?)<\/caption>/)?.[1];
      const label = escapeHtml(caption ? plainText(caption) : section);
      return `<div class="table-frame"><div class="table-scroll" tabindex="0" role="region" aria-label="${label}">${table}${contents}</table></div></div>`;
    });
}

export function contentPage(page) {
  let body = page.body;
  let intro = `<p>${escapeHtml(page.description)}</p>`;
  const sourceFile = sourceFiles.get(page.path);
  const details = sourceFile ? {
    establishes: sourceIntroductions[sourceFile],
    scopeLimit: sourceIntroScopeLimit,
    next: [`${repository}/blob/${sourceCommit}/${sourceFile}`, 'Read or download the original ↗'],
  } : documentIntros[page.path];
  if (details) {
    let next;
    if (details.next) {
      const [href, label] = details.next;
      next = `<a class="button primary" href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
    } else {
      body = body.replace(/<p>(<a class="button primary"[^>]*>[^<]*<\/a>)(<\/p>| · )/, (_, link, trailing) => {
        next = link;
        return trailing === '</p>' ? '' : '<p>';
      });
      if (!next) throw new Error(`Missing primary action for ${page.path}`);
    }
    intro = `<dl class="document-intro">
      <div><dt>What this page establishes</dt><dd>${escapeHtml(details.establishes?.[0] ?? page.description)}</dd></div>
      <div><dt>What this page does not establish</dt><dd>${escapeHtml(details.scopeLimit[0])}</dd></div>
      <div><dt>Next step</dt><dd>${next}</dd></div>
    </dl>`;
  }
  const decisionSummary = page.decisionSummary
    ? `<ul class="decision-summary" role="list" aria-label="Decision summary">${page.decisionSummary.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
    : '';
  const outline = page.path === '/showcase/' ? [] : tableOfContents(body);
  const links = outline.map(item => `<a${page.lang ? ' data-original-label' : ''} href="#${escapeHtml(item.id)}">${escapeHtml(item.title)}</a>`).join('');
  const mobileOutline = links ? `<details class="page-outline-mobile"><summary>On this page</summary><nav aria-label="On this page">${links}</nav></details>` : '';
  const desktopOutline = links ? `<aside class="page-outline"><nav aria-label="On this page"><p>On this page</p>${links}</nav></aside>` : '';
  return `<main id="main" class="wrap document-main"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/docs/">Resources</a><span aria-hidden="true">/</span><span>${escapeHtml(page.label || page.title)}</span></nav><div class="docs-layout">${sidebar}<article class="document-article"><header class="document-heading"><p class="section-label">${escapeHtml(page.label || 'Project resource')}</p><h1${page.lang === 'zh-CN' ? ' lang="zh-CN"' : ''}>${escapeHtml(page.title)}</h1>${decisionSummary}${intro}</header>${mobileOutline}<div class="prose${page.lang ? ' source-prose' : ''}">${wrapTables(body, page.title)}</div><p class="document-end">Source-based guidance, not a production acceptance report. <a href="${repository}/issues">Suggest a correction ↗</a></p></article>${desktopOutline}</div></main>`;
}

const dialogs = `<dialog id="search-dialog" aria-labelledby="search-title"><div class="dialog-heading"><h2 id="search-title">Find your next step.</h2><button class="dialog-close" type="button" aria-label="Close search">×</button></div><label class="search-label" for="site-search">Search guides, product information and source documentation</label><input id="site-search" type="search" placeholder="Try deployment, authentication or 备份" autocomplete="off"><p class="search-count" id="search-count" role="status">Search runs in your browser. Queries are not sent to an analytics service.</p><ul class="search-results" id="search-results"></ul></dialog><dialog id="privacy-dialog" aria-labelledby="privacy-title"><div class="dialog-heading"><h2 id="privacy-title">A small choice.</h2><button class="dialog-close" type="button" aria-label="Close analytics preferences">×</button></div><p>Optional analytics count promotional button clicks by day. We do not store your search terms, account, email, IP address, referrer or browsing history in these counters.</p><p>Your choice stays in this browser. Declining does not change access to the website. <a href="/privacy/">Read website privacy</a>.</p><div class="privacy-actions"><button class="button primary" id="analytics-allow" type="button">Allow aggregate click counts</button><button class="button secondary" id="analytics-decline" type="button">Keep analytics off</button></div><p id="analytics-choice" role="status"></p></dialog>`;

export function layout(page, main, extra = '') {
  const title = page.path === '/' ? 'UltiCode — Programming education. In your hands.' : `${page.title} | UltiCode`;
  const siteHeader = header(page.path);
  if (page.home || page.path === '/showcase/') main = renderEvidencePlates(main);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="theme-color" content="#f5f3ec"><meta name="description" content="${escapeHtml(page.description)}"><link rel="canonical" href="${origin}${page.path}"><link rel="alternate" hreflang="en" href="${origin}${page.path}"><link rel="alternate" hreflang="zh-CN" href="${origin}/zh-CN${page.path}"><link rel="alternate" hreflang="x-default" href="${origin}${page.path}"><meta property="og:title" content="${escapeHtml(title)}"><meta property="og:description" content="${escapeHtml(page.description)}"><meta property="og:type" content="website"><meta property="og:url" content="${origin}${page.path}"><meta property="og:image" content="${origin}/social-preview.jpg?v=20261024"><meta property="og:image:width" content="1585"><meta property="og:image:height" content="832"><meta name="twitter:card" content="summary_large_image"><title>${escapeHtml(title)}</title><link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="stylesheet" href="/styles.css?v=20261205"><link rel="stylesheet" href="/site.css?v=20261205"><script type="module" src="/app.js?v=20261130"></script></head><body>${siteHeader}${main}${footer()}${extra}${dialogs}</body></html>`;
}
