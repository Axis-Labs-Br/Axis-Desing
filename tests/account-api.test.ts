import { afterEach, expect, it, vi } from 'vitest';
import { getSession, listDesigns, listProjects } from '../src/accountApi';

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

it('retries a safe request after a brief connection drop without reloading the app', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch')
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockResolvedValueOnce(new Response(JSON.stringify({ designs: [] }), { status: 200 }));

  await expect(listDesigns()).resolves.toEqual({ designs: [] });
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('does not retry an expired-session response as if it were a network interruption', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify({ error: 'Entre na sua conta.' }), { status: 401 }));

  await expect(listDesigns()).rejects.toThrow('Entre na sua conta.');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('bounds session initialization when the server never responds', async () => {
  vi.useFakeTimers();
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((_input, init) => new Promise((_, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  }));
  const result = expect(getSession()).rejects.toThrow('A conexão demorou para responder');
  await vi.advanceTimersByTimeAsync(10_000);
  await result;
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('cancels an obsolete session request without retrying it', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((_input, init) => new Promise((_, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  }));
  const controller = new AbortController();
  const result = expect(getSession(controller.signal)).rejects.toThrow('Aborted');
  controller.abort();
  await result;
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('bounds the project catalog request so a stalled library can be retried', async () => {
  vi.useFakeTimers();
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((_input, init) => new Promise((_, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  }));
  const result = expect(listProjects()).rejects.toThrow('A conexão demorou para responder');
  await vi.advanceTimersByTimeAsync(20_000);
  await result;
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
