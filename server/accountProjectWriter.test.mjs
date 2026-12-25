import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createAccountProjectWriter, projectRevision } from './accountProjectWriter.mjs';

function fixture() {
  const documents = new Map();
  let pending = Promise.resolve();
  const write = createAccountProjectWriter({
    enqueue(action) { const next = pending.then(action, action); pending = next.catch(() => {}); return next; },
    read: async id => documents.has(id) ? structuredClone(documents.get(id)) : null,
    write: async doc => documents.set(doc.id, structuredClone(doc)),
  });
  const doc = { id: randomUUID(), version: 1, title: 'Teste', width: 1080, height: 1080,
    pages: [{ id: randomUUID(), name: 'Página 1', elements: [], background: '#fff' }], createdAt: 1, updatedAt: 1 };
  return { documents, write, doc };
}

test('creates private account projects and blocks takeover through a guessed ID', async () => {
  const { documents, write, doc } = fixture();
  const saved = await write('alice', { ...doc, ownerId: 'bob', visibility: 'public', shareId: 'forged' }, { create: true });
  assert.equal(saved.ownerId, 'alice'); assert.equal(saved.visibility, 'private'); assert.equal(saved.shareId, undefined);
  await assert.rejects(write('bob', { ...doc, title: 'Tomado' }), { status: 404 });
  assert.equal(documents.get(doc.id).title, 'Teste');
});

test('requires the current revision and preserves the sharing configuration', async () => {
  const { documents, write, doc } = fixture();
  const saved = await write('alice', doc, { create: true });
  const revision = projectRevision(saved);
  const newer = await write('alice', { ...saved, title: 'Editor' });
  await assert.rejects(write('alice', { ...saved, title: 'MCP antigo' }, { expectedRevision: revision }), { status: 409 });
  const updated = await write('alice', { ...newer, title: 'MCP atual', visibility: 'public' }, { expectedRevision: projectRevision(newer) });
  assert.equal(updated.visibility, 'private'); assert.equal(documents.get(doc.id).title, 'MCP atual');
});

test('rechecks revocation inside the lock and immediately before writing', async () => {
  const { documents, write, doc } = fixture();
  const authorize = () => { throw Object.assign(new Error('Revogado'), { status: 401 }); };
  await assert.rejects(write('alice', doc, { create: true, authorize }), { status: 401 });
  assert.equal(documents.size, 0);
  let checks = 0;
  await assert.rejects(write('alice', doc, { create: true, authorize() {
    if (++checks === 2) authorize();
  } }), { status: 401 });
  assert.equal(documents.size, 0); assert.equal(checks, 2);
});

test('two writes using the same revision cannot overwrite one another', async () => {
  const { write, doc } = fixture();
  const saved = await write('alice', doc, { create: true });
  const revision = projectRevision(saved);
  const results = await Promise.allSettled([
    write('alice', { ...saved, title: 'Primeiro' }, { expectedRevision: revision }),
    write('alice', { ...saved, title: 'Segundo' }, { expectedRevision: revision }),
  ]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(results.find(result => result.status === 'rejected').reason.status, 409);
});
