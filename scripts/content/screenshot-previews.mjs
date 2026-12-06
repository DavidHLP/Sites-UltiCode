import {mkdir, readdir, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const screenshots = '/assets/screenshots/';
const compressedPngs = new Set(['problem-detail-dark.png', 'submissions-audit-dark.png']);

export function screenshotPreview(original) {
  if (!original.startsWith(screenshots)) return null;
  const [filename, query] = original.slice(screenshots.length).split('?');
  if (!filename.endsWith('.jpg') && !compressedPngs.has(filename)) return null;
  const name = filename.replace(/\.[^.]+$/, '.webp');
  const src = `${screenshots}previews/${name}${query ? `?${query}` : ''}`;
  // The Landing plate is at most 720 CSS pixels wide. Its full-size JPEG stays linked.
  return filename === 'landing-light.jpg' ? {src, width: 880, height: 501} : {src};
}

export async function buildScreenshotPreviews(root) {
  const directory = new URL(`public${screenshots}`, root);
  await mkdir(new URL('previews/', directory), {recursive: true});
  for (const filename of await readdir(directory)) {
    const preview = screenshotPreview(screenshots + filename);
    if (!preview) continue;
    const source = sharp(fileURLToPath(new URL(filename, directory)));
    if (preview.width) source.resize({width: preview.width, withoutEnlargement: true});
    const bytes = await source.webp({lossless: true, effort: 6}).toBuffer();
    await writeFile(new URL(`public${preview.src}`, root), bytes);
  }
}
