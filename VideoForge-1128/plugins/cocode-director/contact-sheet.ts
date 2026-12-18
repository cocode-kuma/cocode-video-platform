import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import sharp, { type OverlayOptions } from 'sharp';
import { AppError } from '../../shared/contracts.js';
import { reviewTime } from '../../shared/review-timeline.js';
import type { CreativeRuntime, RenderSpec } from './creative-runtime.js';

export async function renderContactSheet(runtime: CreativeRuntime, spec: RenderSpec, times: number[], output: string) {
  if (times.some(at => at >= spec.duration)) throw new AppError(400, '关键画面时间必须小于影片时长');
  const workspace = runtime.workspace;
  const folder = '.cache/contact-' + randomUUID().slice(0, 8);
  const directory = await workspace.path(folder, true);
  await mkdir(directory);
  try {
    const columns = times.length < 5 ? 2 : 3;
    const tileWidth = 312;
    const tileHeight = Math.min(260, Math.max(100, Math.round(tileWidth * spec.height / spec.width)));
    const rowHeight = tileHeight + 28;
    const stills = times.map((at, i) => ({ at, path: `${folder}/${i}.png` }));
    await runtime.renderStills(spec, stills, Math.min(1, 480 / Math.max(spec.width, spec.height)));
    const layers: OverlayOptions[] = [];
    for (const [i, { at, path }] of stills.entries()) {
      runtime.signal.throwIfAborted();
      const left = (i % columns) * tileWidth;
      const top = Math.floor(i / columns) * rowHeight;
      const frame = await sharp(await readFile(await workspace.path(path)))
        .resize(tileWidth, tileHeight, { fit: 'contain', background: '#101827' }).png().toBuffer();
      const label = `<svg width="${tileWidth}" height="28"><text x="10" y="19" fill="#e7eef9" font-family="monospace" font-size="14">${reviewTime(at)}</text></svg>`;
      layers.push({ input: frame, left, top }, { input: Buffer.from(label), left, top: top + tileHeight });
    }
    const temporary = await workspace.path(folder + '/sheet.png', true);
    const sheet = await sharp({ create: {
      width: columns * tileWidth, height: Math.ceil(stills.length / columns) * rowHeight,
      channels: 3, background: '#101827',
    } }).composite(layers).png().toBuffer();
    await writeFile(temporary, sheet);
    runtime.signal.throwIfAborted();
    await rename(temporary, await workspace.path(output, true));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
