/** Bundle the signature choices and their original license notices. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = async (file) => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const save = (file, value) => writeFile(path.join(root, file), `${JSON.stringify(value, null, 2)}\n`);
const choices = await read('src/data/signature-fonts.json');
const catalog = await read('src/data/fonts.json');
const manifest = await read('public/fonts/manifest.json');
const provenance = await read('public/fonts/provenance.json');
async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new Error(`${response.status}: ${url}`);
  return response;
}
await mkdir(path.join(root, 'public/licenses/fonts'), { recursive: true });
for (const choice of choices) {
  if (manifest.some(f => f.family === choice.family && f.weight === choice.weight && f.style === choice.style)) continue;
  const entry = catalog.find(f => f.family === choice.family);
  if (!entry) throw new Error(`Unknown font: ${choice.family}`);
  const detail = await (await get(`https://api.fontsource.org/v1/fonts/${entry.id}`)).json();
  const source = detail.variants?.[choice.weight]?.[choice.style]?.latin?.url?.woff2?.replace('@latest/', `@${detail.npmVersion}/`);
  if (!source) throw new Error(`Missing Latin variant: ${choice.family}`);
  const bytes = Buffer.from(await (await get(source)).arrayBuffer());
  if (bytes.subarray(0, 4).toString() !== 'wOF2') throw new Error(`Invalid font: ${choice.family}`);
  const filename = `${entry.id}-latin-${choice.weight}-${choice.style}.woff2`;
  const licenseUrl = `https://cdn.jsdelivr.net/npm/@fontsource/${entry.id}@${detail.npmVersion}/LICENSE`;
  const license = await (await get(licenseUrl)).text();
  await writeFile(path.join(root, 'public/fonts', filename), bytes);
  await writeFile(path.join(root, 'public/licenses/fonts', `${entry.id}-LICENSE.txt`), license);
  manifest.push({ ...choice, url: `/fonts/${filename}`, source, license: `/licenses/fonts/${entry.id}-LICENSE.txt` });
  if (!provenance.packages.some(p => p.id === entry.id)) provenance.packages.push({ id: entry.id, family: choice.family, npmVersion: detail.npmVersion, license: detail.license, licenseUrl });
  console.log(`Included ${choice.family}`);
}
provenance.offlineFamilies = new Set(manifest.map(f => f.family)).size;
provenance.offlineFaces = manifest.length;
provenance.signaturesUpdatedAt = new Date().toISOString();
await save('public/fonts/manifest.json', manifest);
await save('public/fonts/provenance.json', provenance);
console.log(`${choices.length} signature styles; ${manifest.length} bundled font files across ${provenance.offlineFamilies} families.`);
