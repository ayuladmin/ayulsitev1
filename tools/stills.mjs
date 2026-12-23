/**
 * Photographs the running site: the stills shown to visitors without WebGL or
 * who prefer less motion, and the share image. Run it after changing any artwork.
 *
 *   npm run dev                                              in one terminal
 *   npm i --no-save playwright && npx playwright install chromium     once
 *   npm run stills                                           in another
 *   npm run stills -- og                                     only files with "og" in the name
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const site = process.env.SITE ?? 'http://localhost:5173';
const root = fileURLToPath(new URL('..', import.meta.url));
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright').then((m) => m.default ?? m);

// the frames are wider than the screens they serve; the page crops their sides
const shots = [
  { file: 'src/assets/still-landscape', w: 2400, h: 1000, dpr: 1.25, awake: '&reach=0.72' },
  { file: 'src/assets/still-square', w: 1040, h: 1000, dpr: 2 },
  { file: 'src/assets/still-portrait', w: 680, h: 1000, dpr: 2 },
].flatMap(({ file, awake = '', ...s }) => [
  { ...s, file: `${file}-rest.webp`, query: 'p=0', hide: '.interface' },
  { ...s, file: `${file}-awake.webp`, query: `p=1${awake}`, hide: '.interface' },
]);
shots.push({ file: 'public/og.jpg', w: 1200, h: 630, dpr: 1, query: 'p=0', hide: '.hold, .sound', type: 'image/jpeg', quality: 0.88 });

const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
const shoot = async ({ file, w, h, dpr, query, hide, type = 'image/webp', quality = 0.8 }) => {
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  const page = await context.newPage();
  await page.goto(`${site}/?skip&quality=high&${query}`);
  await page.addStyleTag({ content: `${hide} { display: none !important }` });
  await page.waitForSelector('.has-land');
  await page.waitForTimeout(2600);
  if (await page.$('.still')) throw new Error('this browser has no usable GPU, so there is nothing to photograph');
  const png = (await page.screenshot()).toString('base64');
  const out = await page.evaluate(
    async ([data, type, quality]) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
      canvas.getContext('2d').drawImage(image, 0, 0);
      return canvas.toDataURL(type, quality).split(',')[1];
    },
    [png, type, quality],
  );
  await writeFile(root + file, Buffer.from(out, 'base64'));
  console.log(file.padEnd(42), `${w * dpr} × ${h * dpr}`, `${Math.round((out.length * 0.75) / 1024)} KB`);
  await context.close();
};
// two at a time: quick, without starving the GPU
const queue = shots.filter(({ file }) => file.includes(process.argv[2] ?? ''));
await Promise.all([0, 1].map(async () => { while (queue.length) await shoot(queue.shift()); }));
await browser.close();
