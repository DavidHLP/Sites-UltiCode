import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {guides} from '../../content/guides.mjs';
import {projectPages} from '../../content/project.mjs';
import {evaluationPages} from '../../content/evaluation.mjs';
import homeTranslations from '../../content/locales/zh-home-guides.mjs';
import projectTranslations from '../../content/locales/zh-project.mjs';
import uiTranslations from '../../content/locales/zh-ui.mjs';
import extraTranslations from '../../content/locales/zh-extra.mjs';
import {origin, repository, sourceCommit, sourceDate, sourceRoutes} from '../../content/site-config.mjs';
import {chinesePath, localizeHtml} from './i18n.mjs';
import {contentPage, escapeHtml, layout, plainText, renderMarkdown} from './render-content.mjs';
import {buildScreenshotPreviews} from './screenshot-previews.mjs';

const upstream = JSON.parse(await readFile(new URL('../../content/upstream.json', import.meta.url), 'utf8'));
const root = new URL('../../', import.meta.url);
const snapshotLink = `${repository}/tree/${sourceCommit}`;
const sourceTitles = {'docs/index.md':'文档入口','docs/PRODUCT.md':'产品与领域','docs/ARCHITECTURE.md':'架构与系统边界','docs/DEVELOPMENT.md':'开发、测试与规则','docs/OPERATIONS.md':'运维、部署与恢复','docs/REFERENCE.md':'API、认证与内部契约','README.md':'UltiCode repository overview','README.zh-CN.md':'UltiCode 项目介绍'};
const pages = [...guides, ...projectPages, ...evaluationPages];
for (const [file, path] of Object.entries(sourceRoutes)) {
  const text = await readFile(new URL(`content/upstream/${file}`, root), 'utf8');
  const agentNote = file === 'docs/PRODUCT.md' ? '<aside class="callout" lang="en"><p><strong>Product boundaries:</strong> the experimental Agent is off by default and requires administrator opt-in, a configured service and separate runtime authorization. Landing has its own presentation and styling; shared appearance controls should be evaluated in Console and Management. The source below is preserved as published.</p></aside>' : '';
  pages.push({path, title:sourceTitles[file], label:'Source documentation', description:`Public repository documentation from ${sourceDate}. ${file === 'README.md' ? 'English source.' : 'Original Chinese source; English orientation is available in the getting-started guide.'}`, lang:file === 'README.md' ? 'en' : 'zh-CN', body:`<div class="callout"><p lang="en">This is the public documentation snapshot at <a href="${snapshotLink}">${sourceCommit.slice(0,7)}</a>. Source files and runbooks determine behavior. <a href="${repository}/blob/${sourceCommit}/${file}">Read or download the original ↗</a> · <a href="/get-started/">English getting started</a></p></div>${agentNote}<section data-original-source lang="${file === 'README.md' ? 'en' : 'zh-CN'}">${renderMarkdown(text,file)}</section>`});
}

function showcaseReference(filename, anchorNumber) {
  const shot = upstream.screenshots.find(reference => reference.filename === filename);
  if (!shot) throw new Error(`Missing showcase screenshot: ${filename}`);
  return {
    ...shot,
    id: `interface-${anchorNumber}`,
    src: `/assets/screenshots/${shot.filename}?v=${upstream.screenshotSourceCommit.slice(0, 7)}`,
    imageLabel: `Open ${shot.title} reference image at full size`,
    caption: `Repository design and regression reference · sample data · ${shot.width} × ${shot.height}.`,
    publicReference: true,
  };
}

function showcaseFigure(shot, type) {
  const {id, title, width = 1280, height = 720, alt, imageLabel, publicReference} = shot;
  const src = escapeHtml(shot.src ?? `/assets/screenshots/${shot.filename}`);
  const caption = shot.caption ?? 'Local development screenshot · example data.';
  return `<h3${id ? ` id="${id}"` : ''}>${escapeHtml(title)}</h3><figure data-showcase-plate="${type}"><a href="${src}" aria-label="${escapeHtml(imageLabel)}"><img${publicReference ? ' data-public-reference' : ''} src="${src}" width="${width}" height="${height}" alt="${escapeHtml(alt)}"></a><figcaption>${escapeHtml(caption)}</figcaption></figure>`;
}

const showcaseWorkflows = [
  {
    id: 'practice-gallery', title: 'Find problems', disclosure: 'More practice screenshots',
    primary: {
      id: 'local-management', src: '/assets/screenshots/console-problem-list.jpg?v=20261029', width: 1264,
      title: 'Browse problem lists', imageLabel: 'Open the learner problem list screenshot at full size',
      alt: 'Learner problem list interface with sample progress',
    },
    references: [
      showcaseReference('problem-set-dark.png', 2),
      showcaseReference('problem-list-dark.png', 9),
      showcaseReference('problem-detail-dark.png', 1),
      showcaseReference('personal-dashboard-dark.png', 11),
      showcaseReference('achievements-dark.png', 12),
      {
        src: '/assets/screenshots/console-solutions.jpg?v=20261029', title: 'Browse solutions',
        imageLabel: 'Open the solutions screenshot at full size', alt: 'Sample solutions beside a code editor and test cases',
      },
      {
        id: 'local-learning', filename: 'console-appearance.jpg', title: 'Adjust appearance',
        imageLabel: 'Open the appearance settings screenshot at full size', alt: 'Appearance settings with an example interface preview',
      },
    ],
    guide: '<p>Follow the learner journey, then read the <a href="/docs/practice-and-community/">practice and community guide</a>.</p>',
  },
  {
    id: 'contests-gallery', title: 'Contests', disclosure: 'More contest screenshots',
    primary: {
      src: '/assets/screenshots/console-rankings.jpg?v=20261029', width: 1264, title: 'View contest rankings',
      imageLabel: 'Open the contest rankings screenshot at full size', alt: 'Contest rankings with example users and scores',
      caption: 'Local development screenshot · example data, not real users or results.',
    },
    references: [showcaseReference('contests-dark.png', 3), showcaseReference('contest-detail-dark.png', 10)],
    guide: '<p>Check the contest state, rules and virtual participation entry alongside the <a href="/docs/contests/">contest guide</a>.</p>',
  },
  {
    id: 'submissions-gallery', title: 'Submissions', disclosure: 'More submission screenshots',
    primary: {
      filename: 'judge-cpp-accepted.jpg', title: 'Review the judging result',
      imageLabel: 'Open the judging result screenshot at full size',
      alt: 'C++ submission history showing an Accepted result and earlier Sandbox Error records',
      caption: 'Local development screenshot · an earlier Sandbox Error and a later Accepted result after the local sandbox configuration was corrected.',
    },
    references: [showcaseReference('submissions-list-dark.png', 4)],
  },
  {
    id: 'community-contests-gallery', title: 'Community', disclosure: 'More community screenshots',
    primary: {
      filename: 'console-forum-detail.jpg', width: 1264, title: 'Read a discussion',
      imageLabel: 'Open the discussion screenshot at full size', alt: 'Example forum discussion with a table of contents',
    },
    references: [showcaseReference('forum-list-light.png', 8)],
  },
  {
    id: 'management-gallery', title: 'Management interfaces', disclosure: 'View management screenshots', collapsed: true,
    primary: {
      src: '/assets/screenshots/management-problems.jpg?v=20261029', title: 'Manage problems',
      imageLabel: 'Open the problem management screenshot at full size', alt: 'Problem management interface with a sample problem list',
    },
    references: [
      showcaseReference('submissions-audit-dark.png', 15),
      showcaseReference('admin-dashboard-dark.png', 5),
      showcaseReference('user-management-dark.png', 6),
      showcaseReference('contest-management-dark.png', 7),
      showcaseReference('analytics-dashboard-dark.png', 13),
      showcaseReference('moderation-dark.png', 14),
    ],
    guide: '<p>Use the <a href="/docs/administration/">administration guide</a> for permissions, hidden tests, moderation and operating responsibilities.</p>',
  },
  {
    id: 'local-agent', title: 'Agent workspace', disclosure: 'View Agent screenshots', collapsed: true,
    primary: {
      src: '/assets/screenshots/agent-analysis-accepted.jpg?v=20261029', title: 'Review an Accepted result',
      imageLabel: 'Open the Accepted result analysis screenshot at full size',
      alt: 'Agent analysis of an Accepted C++ submission with an earlier incomplete attempt collapsed',
      caption: 'Local development screenshot · analysis based on submission metadata; an earlier incomplete attempt is collapsed.',
    },
    references: [
      {
        filename: 'agent-analysis-ready.jpg', title: 'Ask about a submission',
        imageLabel: 'Open the Agent question screenshot at full size', alt: 'Agent workspace with a question about an example submission',
        caption: 'Local development screenshot · example submission.',
      },
      {
        filename: 'agent-analysis-result.jpg', title: 'Review an analysis',
        imageLabel: 'Open the Agent analysis screenshot at full size', alt: 'Example Agent analysis of a Sandbox Error submission',
        caption: 'Local development screenshot · model-generated example, not a verified diagnosis.',
      },
    ],
    guide: '<p>This experimental workspace requires administrator enablement and model configuration. The Agent screenshots include an earlier error analysis and a later Accepted result analysis, both based on submission metadata; the submission source was not sent. The Accepted analysis screenshot also shows a collapsed earlier attempt that did not complete. Model responses can be wrong, and the suggested checks have not been verified.</p>',
  },
];

pages.push({
  path: '/showcase/',
  title: 'See the work, from both sides.',
  label: 'Interface showcase',
  description: 'Explore the public repository’s learner and administration interface references.',
  body: `
    <nav id="showcase-workflows" class="showcase-index" aria-label="Choose the workflow you want to inspect">
      <ul>${showcaseWorkflows.map(({id, title}) => `<li><a href="#${id}">${title}</a></li>`).join('')}</ul>
    </nav>
    <section id="what-you-see">
      <h2>Repository interfaces, with context</h2>
      <p>The 15 pinned references below are the public project’s UI 2.0 design and regression reference screenshots. All accounts, names, activity totals, rates, dates and results shown are development or sample data. They are not customer records, usage statistics or proof of production operation.</p>
      <p>These additional captures show local development interfaces and example data. They are separate from the pinned repository screenshots and do not demonstrate production operation.</p>
      <p><a class="text-link" href="${repository}/blob/${upstream.screenshotSourceCommit}/assets/screenshots/README.md">Read the screenshot index ↗</a> · <a class="text-link" href="/get-started/">Prepare your own evaluation</a></p>
    </section>
    ${showcaseWorkflows.map(({id, title, disclosure, primary, references, guide = '', collapsed}) => {
      const main = showcaseFigure(primary, 'workflow');
      const gallery = `<div class="showcase-grid">${references.map(shot => showcaseFigure(shot, 'reference')).join('')}</div>`;
      const details = `<details class="showcase-disclosure"><summary>${disclosure}</summary>${guide}${collapsed ? main : ''}${gallery}</details>`;
      return `<section id="${id}" class="showcase-workflow" aria-labelledby="${id}-title"><h2 id="${id}-title">${title}</h2>${collapsed ? '' : main}${details}</section>`;
    }).join('')}
    <section id="local-landing">
      <h2>Landing · local development capture</h2>
      <figure data-showcase-plate="reference"><a href="/assets/screenshots/landing-light.jpg" aria-label="Open the local development Landing screenshot at full size"><img src="/assets/screenshots/landing-light.jpg" width="1264" height="720" alt="Local development Landing page in light appearance, with Chinese promotional wording and a sample code window" aria-describedby="local-landing-warning"></a><figcaption id="local-landing-warning"><strong>Unverified UI wording:</strong> the image’s “physical container isolation” and “every submission yields a reproducible conclusion” statements are unverified UI wording, not product guarantees.</figcaption></figure>
    </section>`,
});

pages.push({path:'/updates/',title:'Follow the source. Understand the release.',label:'Project updates',description:'Trace the source snapshot, public release status and recent default-branch changes.',body:`<section id="release-status"><h2>Release status</h2>${upstream.releases.length ? `<ul class="link-list">${upstream.releases.map(release=>`<li><a data-original-label href="${escapeHtml(release.url)}">${escapeHtml(release.name || release.tag)}</a><p>${escapeHtml(release.date)}${release.prerelease ? ' · Prerelease' : ''}</p></li>`).join('')}</ul>` : `<p>No published GitHub Releases were returned when this website’s source snapshot was checked on ${escapeHtml(upstream.checkedAt.slice(0,10))}. This website does not assign the project a stable release number, release stage or long-term support promise.</p>`}<p><a class="text-link" href="${repository}/releases">Check current GitHub Releases ↗</a></p></section><section id="source-snapshot"><h2>A traceable documentation snapshot</h2><p>The documentation on this site comes from the public default branch at <a href="${snapshotLink}"><code>${sourceCommit.slice(0,7)}</code></a>, committed on ${escapeHtml(upstream.sourceDate.slice(0,10))}. A snapshot is a reference point, not a production acceptance result.</p><p>Interface screenshots are pinned separately at <a href="${repository}/tree/${upstream.screenshotSourceCommit}"><code>${upstream.screenshotSourceCommit.slice(0,7)}</code></a>.</p><p>Repository status was checked on ${escapeHtml(upstream.checkedAt.slice(0,10))}. The repository was not archived. This page is a dated snapshot; the latest source, Issues and pull requests can change independently.</p></section><section id="recent-work"><h2>Recent source changes</h2><ul class="update-list">${upstream.commits.map(commit=>`<li><time datetime="${escapeHtml(commit.date)}">${escapeHtml(commit.date.slice(0,10))}</time><div><a href="${escapeHtml(commit.url)}">${escapeHtml(commit.title)}</a><p>Source change · <code>${commit.sha.slice(0,7)}</code></p></div></li>`).join('')}</ul><p>Commit titles describe source history. They are not feature acceptance, a release announcement or a promise that an optional service is enabled in your deployment.</p></section><section id="upgrade"><h2>Before you upgrade</h2><p>Read the changes between your deployed revision and the intended target. Review configuration, data migrations, compatibility and rollback evidence in the operations guide. An activity date or a green check on another revision does not verify your installation.</p><p><a href="/docs/source/operations/">Read release and recovery guidance</a> · <a href="${repository}/commits/main/">View the latest source history ↗</a></p></section>`});

pages.push({path:'/privacy/',title:'Know what this website keeps.',label:'Website privacy',description:'How this website handles enquiries, sign-in, local preferences and optional aggregate click counts.',body:`<section id="scope"><h2>This website and your own deployment</h2><p>This page describes the UltiCode project website. An institution operating UltiCode needs its own privacy and student-data policies. The website does not receive code submissions, judge results or classroom records from self-hosted installations.</p></section><section id="browsing"><h2>Browsing and preferences</h2><p>Public pages and documentation can be read without signing in. Documentation search runs in your browser against this website’s index; search terms are not sent to an analytics endpoint. Theme and analytics choices are stored in this browser’s local storage. Clearing site data removes those preferences.</p><p>The hosting and identity providers process requests needed to serve the website and sign you in under their own policies. This page does not claim that infrastructure providers keep no access or security logs.</p></section><section id="enquiries"><h2>Enquiries you choose to send</h2><p>Sending an enquiry requires ChatGPT sign-in and explicit acknowledgement. The application stores your site-specific user identifier, the name, reply email, organization, topic and message you provide, and a creation time in the Site’s database. The site owner can review these records through Sites. No automatic email forwarding or response-time guarantee is configured.</p><p>Only your signed-in account can list or delete its enquiries through the website. You can remove a record using “Delete enquiry” on the contact page. The site owner can also delete records. There is no agreed automatic retention period; records remain until you or the owner delete them. Provider backups, authentication records and legal retention are outside that application deletion.</p><p>Use this form only for ordinary project questions. Do not submit student records, private code, passwords, unpublished vulnerabilities, confidential procurement attachments or sensitive logs. No file upload is offered.</p><p><a class="text-link" href="/contact/">View or delete your enquiries</a></p></section><section id="analytics"><h2>Optional aggregate click counts</h2><p>Analytics stay off unless you choose to allow them in this browser. If allowed, the application increments a daily total for a small set of promotional actions: getting started, viewing the showcase, opening pilot planning, downloading the review checklist, following GitHub and saving an enquiry.</p><p>The counters contain a date, an allowed event name and a count. They do not store account identifiers, names, email, IP addresses, user agents, search terms, referrers, enquiry contents or a visitor history. These coarse activity counts can include repeat clicks and are not measures of unique users or institutional adoption.</p><p>Declining or revoking consent stops future analytics requests. Aggregate records do not contain an identifier that could isolate a prior visitor’s contribution. No third-party analytics SDK is included.</p><button class="button secondary" type="button" data-privacy-open hidden>Choose analytics preferences</button></section><section id="external-links"><h2>When you follow an external link</h2><p>GitHub Issues are public. A prefilled Issue link opens an editable draft and sends nothing until you publish it on GitHub. GitHub and the repository’s participants handle information submitted there. Review the destination before sharing.</p><p>ChatGPT sign-in is provided by the hosting platform. It establishes an account for this website; it does not grant access to an institution’s UltiCode installation.</p></section><section id="privacy-questions"><h2>Questions and deletion</h2><p>Use the contact page for an ordinary privacy question without including sensitive information. For a potential vulnerability, use the <a href="/security/#security-report">private GitHub vulnerability-reporting channel</a>. Keep vulnerability details out of public Issues and this website’s ordinary enquiry form; <a href="/security/#security-report">read the reporting guidance</a> before sharing details.</p><p>Last updated: 22 October 2026.</p></section>`});

const contactForm = `<div class="contact-panel"><h3>Send an enquiry to the site owner</h3><p>Sign in to send a project question and manage your saved enquiries. Records are stored in this Site’s database for the owner to review. Automatic email forwarding and a response deadline are not configured.</p><div id="contact-auth"><a class="button secondary" href="/signin-with-chatgpt?return_to=%2Fcontact%2F" target="_top">Sign in with ChatGPT to send an enquiry</a></div><form id="contact-form" hidden><label for="contact-topic">Topic</label><select id="contact-topic" name="topic"><option value="pilot">Institutional pilot</option><option value="deployment">Deployment question</option><option value="support">Project help</option><option value="contribution">Contribution</option></select><label for="contact-name">Your name</label><input id="contact-name" name="name" autocomplete="name" maxlength="100" required><label for="contact-email">Reply email</label><input id="contact-email" name="email" type="email" autocomplete="email" maxlength="254" required><label for="contact-organization">Institution or organization (optional)</label><input id="contact-organization" name="organization" autocomplete="organization" maxlength="160"><label for="contact-message">Your question</label><textarea id="contact-message" name="message" rows="6" minlength="20" maxlength="4000" required aria-describedby="contact-scope"></textarea><p id="contact-scope">20–4,000 characters. Keep student data, credentials, private code, vulnerabilities and confidential material out of this form.</p><div class="honeypot" aria-hidden="true"><label for="contact-website">Leave this field empty</label><input id="contact-website" name="website" autocomplete="off" tabindex="-1"></div><label class="consent-label"><input type="checkbox" name="consent" required><span>I have read the <a href="/privacy/">website privacy information</a> and agree to store this enquiry for the site owner to review.</span></label><button class="button primary" type="submit">Save and send enquiry</button></form><p id="contact-status" role="status" aria-live="polite"></p><section id="your-enquiries" hidden><h3>Your saved enquiries</h3><p>These records are visible to you and the site owner. Delete a record to remove it from the application database.</p><div id="enquiry-list"></div></section><noscript><p>The enquiry form needs JavaScript. You can still use the public GitHub channel, taking care not to post private information.</p></noscript></div>`;
const contact = pages.find(page=>page.path==='/contact/');
pages.find(page=>page.path==='/updates/').body = pages.find(page=>page.path==='/updates/').body.replace(/<a href="(https:\/\/github\.com\/DavidHLP\/UltiCode\/commit\/[^" ]+)"/g, '<a data-original-label href="$1"');
contact.body = contact.body.replace('<div id="contact-form-slot"></div>', contactForm);
contact.body = contact.body.replace('<p id="contact-status"', '<button class="text-link" id="contact-retry" type="button" hidden>Refresh saved enquiries</button><p id="contact-status"');
contact.title = 'Bring your project questions.';
contact.description = 'Send an enquiry to the site owner, manage your saved requests or use the public GitHub project channel.';
const privacy = pages.find(page=>page.path==='/privacy/');
privacy.body = privacy.body.replace('<p>Only your signed-in account', '<p>A separate anti-abuse record stores your site-specific user identifier, the current hourly window and an enquiry counter. It contains no enquiry text, email or IP address. Deleting an enquiry does not remove or reset this counter. The counter is updated on a later request and remains until the site owner removes it; no automatic retention period is configured.</p><p>Only your signed-in account');
privacy.body = privacy.body.replace('<p>The hosting and identity providers', '<p>Theme, language and analytics choices are stored in this browser.</p><p>Changing language keeps an unsent enquiry draft in this tab’s session storage until it is restored for the same signed-in account. It is not sent to the server by switching languages.</p><p>The hosting and identity providers');
pages.find(page=>page.path==='/institutions/').body = pages.find(page=>page.path==='/institutions/').body.replace('A pilot conversation uses the public project channel.', 'Choose a signed-in website enquiry or a public GitHub draft.');

const worksheet = `# UltiCode institutional review checklist\n\nEvaluation worksheet · prepared 22 October 2026\n\nThis is a planning aid, not an offer, contract, certification or completed audit. Pilot availability and commercial terms remain unconfirmed.\n\n## Scope and decision\n- Course/cohort and permitted evaluation data:\n- Institution sponsor and operating owner:\n- Questions the pilot must answer:\n- Success criteria and exit decision:\n\n## Identity and access\n- Required identity provider and provisioning/offboarding:\n- Roles, least privilege and administrative review:\n- Documented integration vs requirements needing verification:\n\n## Data and privacy\n- Hosting location and data classification:\n- Access, retention, export and deletion policy:\n- Object storage, backups and recovery owner:\n- Optional model provider, per-run consent and budget if enabled:\n\n## Operations and code execution\n- Supported repository revision and prerequisite toolchain:\n- Completed migration/backfill/verification gate:\n- Judge sandbox, network isolation, runtime limits and patching:\n- Health checks, monitoring and incident contacts:\n- Restore rehearsal, measured recovery targets and rollback inputs:\n\n## Licensing and support\n- MIT notice and dependency/content permissions:\n- Internal support owner and maintenance arrangements:\n- Known limitations and unresolved questions:\n\n## Sources\n- Getting started: ${origin}/get-started/\n- Institutional review: ${origin}/institutions/\n- Security: ${origin}/security/\n- Deployment: ${origin}/deployment/\n- Public source snapshot: ${snapshotLink}\n`;
await mkdir(new URL('public/resources/',root),{recursive:true});
await writeFile(new URL('public/resources/institutional-review-checklist.md',root),worksheet);
const reviewPack = (await readFile(new URL('content/review-pack.md',root),'utf8'))
  .replaceAll('{{SOURCE_COMMIT}}',sourceCommit).replaceAll('{{SOURCE_URL}}',snapshotLink).replaceAll('{{ORIGIN}}',origin);
await writeFile(new URL('public/resources/institutional-review-pack.md',root),reviewPack);
const chinesePack = (await readFile(new URL('content/review-pack.zh-CN.md',root),'utf8'))
  .replaceAll('{{SOURCE_COMMIT}}',sourceCommit).replaceAll('{{SOURCE_URL}}',snapshotLink).replaceAll('{{ORIGIN}}',`${origin}/zh-CN`);
await writeFile(new URL('public/resources/institutional-review-pack.zh-CN.md',root),chinesePack.replace('/zh-CN/resources/institutional-review-checklist.md','/resources/institutional-review-checklist.zh-CN.md'));
const chineseWorksheet = `# UltiCode 机构评审决策工作表\n\n配合技术评审包使用，由评估团队填写。它不是报价、合同、认证或已完成的审计。当前采用方式为自托管与社区支持。\n\n## 范围与决策\n- 课程、群体与允许使用的评估数据：\n- 机构发起人、运维与最终决策负责人：\n- 评估要回答的问题、周期、验收标准与退出决定：\n\n## 身份与访问\n- 身份提供方、开户和离职停用要求：\n- 角色、最小权限与管理权限核验：\n- 已验证的集成与尚待验证项：\n\n## 数据与隐私\n- 托管位置、数据分类、访问权限：\n- 保留、导出与删除规则：\n- 对象存储、备份与恢复责任人：\n- 可选模型提供方、源码同意、持久化和实际费用上限：\n\n## 运维与代码执行\n- 仓库版本、工具链与已完成的迁移门禁：\n- Judge 沙箱、网络隔离、运行限制与补丁管理：\n- 正确与错误解答的最终判定记录：\n- 健康检查、监控与事件联系人：\n- 恢复演练、实测恢复目标与兼容回滚输入：\n\n## 许可与支持\n- MIT 声明、依赖与内容使用权：\n- 内部支持负责人及维护安排：\n- 未解决的问题、限制、结论和数据清理记录：\n\n## 资料\n- 评估协议：${origin}/zh-CN/evaluation/\n- 技术评审包：${origin}/resources/institutional-review-pack.zh-CN.md\n- 安全：${origin}/zh-CN/security/\n- 部署：${origin}/zh-CN/deployment/\n- 公开源码快照：${snapshotLink}\n`;
await writeFile(new URL('public/resources/institutional-review-checklist.zh-CN.md',root),chineseWorksheet);

const originalHome = await readFile(new URL('content/home.html',root),'utf8');
let homeMain = originalHome.match(/<main id="main">[\s\S]*?<\/main>/)[0];
let homeDialogs = originalHome.match(/<dialog id="pilot-dialog"[\s\S]*?<\/body>/)[0].replace('</body>','');
homeMain = homeMain.replace('href="#rollout">Plan your pilot', 'href="/get-started/" data-track="hero_get_started">Get started').replace('href="#institutions">Start with the right questions', 'href="/showcase/" data-track="hero_showcase">See the actual interfaces');
homeMain = homeMain.replace('Built in the open. Released under the MIT license.','Self-hosted · MIT licensed · Public source available.');
homeMain = homeMain.replace('<div class="foundation wrap">', `<div class="project-status wrap"><span>Source-based, openly documented.</span><a href="/updates/">View the current release status <span aria-hidden="true">↗</span></a></div><div class="foundation wrap">`);
homeMain = homeMain.replace('<section class="institution-section', `<section class="project-paths wrap" aria-labelledby="paths-title"><div><p class="section-label">A practical next step</p><h2 id="paths-title">From a first look<br><em>to a working evaluation.</em></h2></div><ul class="path-list"><li><a href="/get-started/">Prepare your environment <span aria-hidden="true">↗</span></a><p>Understand the requirements and required data preparation before startup.</p></li><li><a href="/docs/">Find your guide <span aria-hidden="true">↗</span></a><p>Read English walkthroughs and the original Chinese source documentation.</p></li><li><a href="/community/">Help shape the project <span aria-hidden="true">↗</span></a><p>Report a reproducible issue or make a focused contribution.</p></li></ul></section><section class="institution-section`);
homeMain = homeMain.replace(`${repository}/blob/main/docs/REFERENCE.md`, '/docs/source/reference/').replace(`${repository}/blob/main/docs/OPERATIONS.md`, '/docs/source/operations/').replace(`${repository}#screenshots`, '/showcase/').replace('See the product in the repository','Explore the interface showcase');
homeDialogs = homeDialogs.replace('<p class="copy-status"', '<a class="text-link pilot-contact" href="/contact/?topic=pilot">Send a pilot enquiry ↗</a><p class="copy-status"');
homeMain = homeMain.replace('href="#rollout">Explore the pilot process','href="/institutions/">Explore the pilot process');
pages.unshift({path:'/',title:'UltiCode',description:'An open-source, self-hosted online judge for programming practice, contests and administration. Explore the product, read the docs and plan an institutional evaluation.',body:homeMain,home:true,dialogs:homeDialogs});
pages.push({path:'/404/',title:'Let’s find the right page.',label:'Page not found',description:'This address does not match a page on the UltiCode project website.',body:'<section id="find-your-way"><h2>A useful place to continue</h2><p>The page may have moved, or the address may be incomplete. Search the documentation or choose a starting point.</p><p><a class="button primary" href="/docs/">Browse documentation</a> · <a href="/get-started/">Get started</a> · <a href="/">Return home</a></p></section>'});

const output = {};
const search = {en:[], 'zh-CN':[]};
const paths = new Set(pages.map(page=>page.path));
const messages = {...homeTranslations,...projectTranslations,...uiTranslations,...extraTranslations};
const missing = new Set();
const localize = html => localizeHtml(html,{messages,paths,missing});
for (const page of pages) {
  if (!page.home) page.body = page.body.replace(/<section id="([^"]+)"([^>]*)>\s*<h2>/g, '<section$2 aria-labelledby="$1"><h2 id="$1">');
  if (output[page.path]) throw new Error(`Duplicate route ${page.path}`);
  output[page.path] = layout(page, page.home ? page.body : contentPage(page), page.dialogs || '');
  output[chinesePath(page.path)] = localize(output[page.path]);
  if (page.path === '/404/') continue;
  for (const locale of ['en','zh-CN']) {
    const body = locale === 'en' ? page.body : localize(page.body);
    const path = locale === 'en' ? page.path : chinesePath(page.path);
    const title = locale === 'en' ? page.title : messages[page.title] || page.title;
    const label = page.label || 'Home';
    search[locale].push({title,path,section:locale === 'en' ? label : messages[label] || label,text:plainText(body).slice(0,1600)});
    const matches = [...body.matchAll(/<h([23])\b[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g)];
    matches.forEach((match,index)=>{const end=index+1<matches.length?matches[index+1].index:body.length;search[locale].push({title:plainText(match[3]),path:`${path}#${match[2]}`,section:title,text:plainText(body.slice(match.index,end))});});
  }
}
const untranslated = [...missing].filter(text=>!/^([\da-f]{7,40}|solution\.py|[\d ×.,]+|\d{4}-\d{2}-\d{2})$/.test(text));
if (untranslated.length) throw new Error(`Missing Chinese translations (${untranslated.length}):\n${untranslated.join('\n')}`);
await buildScreenshotPreviews(root);
await mkdir(new URL('generated/',root),{recursive:true});
await writeFile(new URL('generated/site-pages.json',root),JSON.stringify(output));
await writeFile(new URL('public/search-index.json',root),JSON.stringify(search.en));
await writeFile(new URL('public/search-index.zh-CN.json',root),JSON.stringify(search['zh-CN']));
await writeFile(new URL('public/i18n.js',root),`export const locale = document.documentElement.lang === 'zh-CN' ? 'zh-CN' : 'en';\nconst messages = ${JSON.stringify(uiTranslations)};\nexport function t(value, parameters = {}) { const template = locale === 'zh-CN' && Object.hasOwn(messages,value) ? messages[value] : value; return template.replace(/\\{(\\w+)\\}/g, (match,key) => Object.hasOwn(parameters,key) ? String(parameters[key]) : match); }\n`);
await writeFile(new URL('public/sitemap.xml',root),`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(output).filter(path=>!path.endsWith('/404/')).map(path=>`<url><loc>${origin}${escapeHtml(path)}</loc></url>`).join('')}</urlset>`);
await writeFile(new URL('public/robots.txt',root),`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile(new URL('public/llms.txt',root),`# UltiCode\n\nOpen-source, self-hosted online judge for programming practice, contests and administration.\n\nLanguages: [English](${origin}/) · [简体中文](${origin}/zh-CN/)\nOriginal source documents retain their published language; authored guides, interface and review downloads have Chinese and English editions.\n\n${pages.filter(p=>!p.home&&p.path!=='/404/').map(p=>`- [${p.title}](${origin}${p.path}): ${p.description}\n- [${messages[p.title] || p.title}](${origin}${chinesePath(p.path)})`).join('\n')}\n\nPublic source snapshot: ${snapshotLink}\nClaims are source-based, not production acceptance.\n`);
console.log(`Prepared ${Object.keys(output).length} bilingual routes, ${search.en.length} English and ${search['zh-CN'].length} Chinese search entries from public snapshot ${sourceCommit.slice(0,7)}.`);
