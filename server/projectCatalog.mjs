import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

/** Only the first page is needed for a card; media stays behind authenticated URLs. */
export function projectSummary(doc) {
  const sourcePage = doc.pages[0];
  const page = { ...sourcePage, elements: sourcePage.elements.map(element => {
    const preview = { ...element };
    if (element.kind === 'image' && element.src?.startsWith('data:image/'))
      preview.src = `/api/designs/${doc.id}/preview/${element.id}?v=${doc.updatedAt}`;
    if (element.kind === 'video') {
      delete preview.src;
      if (preview.video) preview.video = { ...preview.video, poster: undefined };
    }
    return preview;
  }) };
  const { id, title, width, height, mode, createdAt, updatedAt, favorite, deletedAt, ownerId, visibility, shareId } = doc;
  const metadata = { id, title, width, height, mode, createdAt, updatedAt, favorite, deletedAt, ownerId, visibility, shareId };
  const preview = { ...metadata, version: 1, pages: [page] };
  if (doc.documentContent) preview.documentContent = { version: 1, html: doc.documentContent.html.slice(0, 8000) };
  if (doc.spreadsheet) {
    const sheet = doc.spreadsheet.sheets.find(sheet => sheet.id === doc.spreadsheet.activeSheetId) ?? doc.spreadsheet.sheets[0];
    if (sheet) preview.spreadsheet = { version: 1, activeSheetId: sheet.id, sheets: [{ id: sheet.id, name: sheet.name,
      cells: Object.fromEntries(Object.entries(sheet.cells).filter(([address]) => /^[A-D][1-5]$/.test(address))
        .map(([address, cell]) => [address, { ...cell, value: cell.value.startsWith('=') ? '' : cell.value }])), charts: [],
    }] };
  }
  return { ...metadata, summary: true, pageCount: doc.pages.length, sheetCount: doc.spreadsheet?.sheets.length ?? 0, preview };
}

/** Cache lightweight cards, never complete documents or their embedded media. */
export function createProjectCatalog(directory) {
  const cache = new Map();
  const cards = path.join(directory, '.project-cards-v1');
  const cardPath = name => path.join(cards, name);
  const matchesFile = (entry, info) => entry?.mtime === info.mtimeMs &&
    entry.ctime === info.ctimeMs && entry.size === info.size;

  async function cacheCard(name, entry) {
    const file = cardPath(name);
    const temp = `${file}.${randomUUID()}.tmp`;
    try {
      await mkdir(cards, { recursive: true });
      await writeFile(temp, JSON.stringify(entry));
      await rename(temp, file);
    } catch {
      await unlink(temp).catch(() => {});
    }
  }

  return {
    invalidate(id) { cache.delete(`${id}.json`); },
    async remove(id) {
      const name = `${id}.json`;
      cache.delete(name);
      await unlink(cardPath(name)).catch(() => {});
    },
    async list(ownerId) {
      const names = (await readdir(directory)).filter(name => /^[0-9a-f-]{36}\.json$/i.test(name));
      const present = new Set(names);
      for (const name of cache.keys()) if (!present.has(name)) cache.delete(name);
      const projects = [];
      let next = 0;
      await Promise.all(Array.from({ length: Math.min(8, names.length) }, async () => {
        while (next < names.length) {
          const name = names[next++], file = path.join(directory, name);
          try {
            const info = await stat(file);
            let entry = cache.get(name);
            if (!matchesFile(entry, info)) {
              entry = await readFile(cardPath(name), 'utf8').then(JSON.parse).catch(() => null);
            }
            if (!matchesFile(entry, info)) {
              const summary = projectSummary(JSON.parse(await readFile(file, 'utf8')));
              entry = { mtime: info.mtimeMs, ctime: info.ctimeMs, size: info.size, summary };
              await cacheCard(name, entry);
            }
            cache.set(name, entry);
            if (entry.summary.ownerId === ownerId) projects.push(entry.summary);
          } catch (error) {
            if (error.code !== 'ENOENT') throw error;
            cache.delete(name);
          }
        }
      }));
      return projects.sort((a, b) => b.updatedAt - a.updatedAt);
    },
  };
}
