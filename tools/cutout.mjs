import { readFile, writeFile } from 'node:fs/promises';
import { removeBackground } from '@imgly/background-removal-node';
import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const img = (...parts) => path.join(root, 'assets', 'img', ...parts);

async function cutout(inputName, outputName) {
  const input = img(inputName);
  const buf = await readFile(input);
  console.log('Removing background:', inputName);
  const source = new Blob([buf], { type: 'image/jpeg' });
  const blob = await removeBackground(source, {
    model: 'medium',
    output: { format: 'image/png', quality: 0.92 },
  });
  const ab = await blob.arrayBuffer();
  const png = Buffer.from(ab);

  // Trim transparent margins, then fit on a soft sage studio backdrop for hero/shop.
  const trimmed = await sharp(png).trim({ threshold: 8 }).png().toBuffer();
  const meta = await sharp(trimmed).metadata();
  const padX = Math.round((meta.width || 800) * 0.12);
  const padY = Math.round((meta.height || 1000) * 0.1);

  await sharp(trimmed)
    .extend({
      top: padY,
      bottom: padY,
      left: padX,
      right: padX,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toFile(img(outputName));

  // Also bake a soft paper backdrop JPG for places that prefer opaque media.
  const opaqueName = outputName.replace(/\.png$/i, '-studio.jpg');
  await sharp(img(outputName))
    .flatten({ background: '#e8f2ec' })
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(img(opaqueName));

  console.log('Wrote', outputName, 'and', opaqueName);
}

await cutout('bottle-single.jpg', 'bottle-single-cut.png');
await cutout('bottle-combo.jpg', 'bottle-combo-cut.png');
console.log('Done');
