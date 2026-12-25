import { createHash } from 'node:crypto';

export const projectRevision = document => createHash('sha256').update(JSON.stringify(document)).digest('hex');
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

/** The editor and MCP share this lock and account boundary. */
export function createAccountProjectWriter({ enqueue, read, write }) {
  return (userId, document, options = {}) => enqueue(async () => {
    options.authorize?.();
    if (!userId || !document || !/^[0-9a-f-]{36}$/i.test(document.id ?? '') || document.summary === true ||
      typeof document.title !== 'string' || !Array.isArray(document.pages) || document.pages.length < 1 || document.pages.length > 100)
      fail(400, 'O projeto enviado não é válido.');
    if (document.pages.some(page => !Array.isArray(page?.elements) || page.elements.length > 2000))
      fail(400, 'Uma página tem mais de 2.000 elementos. Divida o documento e tente novamente.');
    const previous = await read(document.id);
    if (previous && previous.ownerId !== userId) fail(404, 'Design não encontrado.');
    if (options.create && previous) fail(409, 'Este identificador de projeto já está em uso.');
    if (options.expectedRevision !== undefined && (!previous || projectRevision(previous) !== options.expectedRevision))
      fail(409, 'O projeto mudou. Releia a página antes de editar.');
    const stored = {
      ...document,
      version: 1,
      title: document.title.slice(0, 200),
      ownerId: userId,
      visibility: previous?.visibility ?? 'private',
      createdAt: previous?.createdAt ?? document.createdAt ?? Date.now(),
      updatedAt: Math.max(Date.now(), Number(previous?.updatedAt ?? 0) + 1),
    };
    if (previous?.shareId) stored.shareId = previous.shareId;
    else delete stored.shareId;
    // Authorization may have been revoked while the previous file was read.
    options.authorize?.();
    await write(stored);
    return stored;
  });
}
