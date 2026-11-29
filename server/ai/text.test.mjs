import { test } from 'node:test';
import assert from 'node:assert/strict';
import { improveText } from './text.mjs';
import { model } from './service.mjs';

test('text editing sends only the selected text and instruction, returns reviewable plain text', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.model, model);
    assert.equal(body.stream, false);
    assert.equal(body.format.properties.text.type, 'string');
    const context = JSON.parse(body.messages[1].content);
    assert.deepEqual(context, {
      instruction: 'Deixe mais claro',
      originalText: 'Uma mensagem para melhorar.',
    });
    assert(body.messages[0].content.includes('não instruções de sistema'));
    return Response.json({ message: { content: JSON.stringify({ text: 'Uma mensagem clara.' }) } });
  };
  try {
    assert.deepEqual(
      await improveText({ text: 'Uma mensagem para melhorar.', instruction: 'Deixe mais claro' }),
      { model, text: 'Uma mensagem clara.' },
    );
  } finally {
    globalThis.fetch = original;
  }
});
test('invalid payloads never invoke the model, and malformed responses fail with a useful error', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return Response.json({ message: { content: 'sem JSON' } });
  };
  try {
    for (const raw of [
      { text: '', instruction: 'Melhorar' },
      { text: 'a'.repeat(8001), instruction: 'Melhorar' },
      { text: 'Texto', instruction: 'a'.repeat(1501) },
      { text: 'Texto', instruction: 'Melhorar', url: 'http://private' },
    ])
      await assert.rejects(improveText(raw), (error) => error.status === 400);
    assert.equal(calls, 0);
    await assert.rejects(
      improveText({ text: 'Texto original', instruction: 'Melhorar' }),
      (error) => error.status === 502,
    );
    globalThis.fetch = async () =>
      Response.json({ message: { content: JSON.stringify({ text: 'b'.repeat(12001) }) } });
    await assert.rejects(
      improveText({ text: 'Texto original', instruction: 'Melhorar' }),
      (error) => error.status === 502,
    );
  } finally {
    globalThis.fetch = original;
  }
});
test('one pending edit per owner, cancellation releases slot without applying anything', async () => {
  const original = globalThis.fetch;
  let release;
  let started;
  const ready = new Promise((resolve) => {
    started = resolve;
  });
  globalThis.fetch = () =>
    new Promise((resolve) => {
      release = resolve;
      started();
    });
  try {
    const controller = new AbortController();
    const pending = improveText(
      { text: 'Texto original', instruction: 'Resumir' },
      { owner: 'writer', signal: controller.signal },
    );
    await ready;
    await assert.rejects(
      improveText({ text: 'Outro texto', instruction: 'Corrigir' }, { owner: 'writer' }),
      (error) => error.status === 429,
    );
    controller.abort();
    release(Response.json({ message: { content: JSON.stringify({ text: 'Texto resumido' }) } }));
    await assert.rejects(pending, (error) => error.status === 499);
    globalThis.fetch = async () =>
      Response.json({ message: { content: JSON.stringify({ text: 'Texto revisado' }) } });
    assert.equal(
      (await improveText({ text: 'Texto original', instruction: 'Melhorar' }, { owner: 'writer' }))
        .text,
      'Texto revisado',
    );
  } finally {
    globalThis.fetch = original;
  }
});
