import type { DesignDocument, DesignElement } from './model';
import type { ProjectSummary } from './projects';

export interface AxisUser {
  id: string;
  username: string;
  email: string;
  createdAt: number;
}

async function request<T>(path: string, init?: RequestInit, options: { timeoutMs?: number; attempts?: number } = {}): Promise<T> {
  const method = (init?.method ?? 'GET').toUpperCase();
  const canRetry = ['GET', 'PUT', 'DELETE'].includes(method);
  const retryableStatuses = new Set([408, 425, 429, 502, 503, 504]);
  const attempts = options.attempts ?? (canRetry ? 3 : 1);
  for (let attempt = 0; attempt < attempts; attempt++) {
    let response: Response;
    let value: T & { error?: string };
    const controller = new AbortController();
    const abort = () => controller.abort(init?.signal?.reason);
    if (init?.signal?.aborted) abort();
    else init?.signal?.addEventListener('abort', abort, { once: true });
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 120_000);
    try {
      response = await fetch(path, {
        ...init,
        headers: { 'Content-Type': 'application/json', ...init?.headers },
        credentials: 'same-origin',
        signal: controller.signal,
      });
      value = (await response.json().catch((error: unknown) => {
        if (controller.signal.aborted) throw error;
        return {};
      })) as T & { error?: string };
    } catch (error) {
      if (init?.signal?.aborted) throw error;
      if (controller.signal.aborted) throw new Error('A conexão demorou para responder. Tente novamente.');
      if (!canRetry || (error instanceof Error && error.name === 'AbortError') || attempt === attempts - 1) {
        if (error instanceof TypeError && canRetry)
          throw new Error('A conexão foi interrompida. Suas alterações continuam abertas; tente novamente em instantes.');
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
      continue;
    } finally {
      clearTimeout(timer);
      init?.signal?.removeEventListener('abort', abort);
    }
    if (canRetry && retryableStatuses.has(response.status) && attempt < attempts - 1) {
      await response.body?.cancel().catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
      continue;
    }
    if (!response.ok) throw new Error(value.error || 'Não foi possível concluir a solicitação.');
    return value;
  }
  throw new Error('Não foi possível concluir a solicitação.');
}

export async function getSession(signal?: AbortSignal) {
  return request<{ user: AxisUser | null }>('/api/auth/session', { signal }, { timeoutMs: 10_000, attempts: 1 });
}
export async function registerAccount(input: { username: string; email: string; password: string }) {
  return request<{ user: AxisUser }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
export async function loginAccount(input: { email: string; password: string }) {
  return request<{ user: AxisUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
export async function logoutAccount() {
  return request<{ ok: true }>('/api/auth/session', { method: 'DELETE' });
}
export async function listDesigns(signal?: AbortSignal) {
  return request<{ designs: DesignDocument[] }>('/api/designs', { signal });
}
export async function listProjects(signal?: AbortSignal) {
  return request<{ projects: ProjectSummary[] }>('/api/projects', { signal }, { timeoutMs: 20_000 });
}
export async function getDesign(id: string, signal?: AbortSignal) {
  return request<{ document: DesignDocument }>(`/api/designs/${encodeURIComponent(id)}`, { signal });
}
export async function saveDesign(document: DesignDocument) {
  return request<{ document: DesignDocument }>(`/api/designs/${document.id}`, {
    method: 'PUT',
    body: JSON.stringify({ document }),
  });
}
export async function deleteDesign(id: string) {
  return request<{ ok: true }>(`/api/designs/${id}`, { method: 'DELETE' });
}
export async function setDesignVisibility(id: string, visibility: 'private' | 'link' | 'public') {
  return request<{ document: DesignDocument }>(`/api/designs/${id}/share`, {
    method: 'PUT',
    body: JSON.stringify({ visibility }),
  });
}
export async function getSharedDesign(shareId: string) {
  return request<{ document: DesignDocument }>(`/api/shared/${encodeURIComponent(shareId)}`);
}
export async function getPublicDesign(id: string) {
  return request<{ document: DesignDocument }>(`/api/public/${encodeURIComponent(id)}`);
}

export interface BackgroundRemovalServerStatus {
  phase: 'idle' | 'download' | 'model' | 'inference' | 'ready' | 'error';
  progress: number;
}

async function binaryError(response: Response) {
  const value = (await response.json().catch(() => ({}))) as { error?: string };
  return new Error(value.error || 'O servidor não conseguiu analisar esta imagem.');
}

export async function getBackgroundRemovalServerStatus(signal?: AbortSignal) {
  const response = await fetch('/api/background-removal/status', {
    credentials: 'same-origin',
    signal,
  });
  if (!response.ok) throw await binaryError(response);
  return (await response.json()) as BackgroundRemovalServerStatus;
}

export async function removeBackgroundOnServer(image: ArrayBuffer, signal?: AbortSignal) {
  const response = await fetch('/api/background-removal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: image,
    credentials: 'same-origin',
    signal,
  });
  if (!response.ok) throw await binaryError(response);
  const mask = await response.arrayBuffer();
  if (mask.byteLength !== 1024 * 1024) throw new Error('O servidor retornou uma máscara inválida.');
  return new Uint8Array(mask);
}

export async function listVideoAssets() {
  return request<{ videos: DesignElement[] }>('/api/videos');
}

export async function createVideoAsset(asset: DesignElement, file?: { mime: string; size: number }) {
  const video = asset.video;
  if (!video) throw new Error('Os dados do vídeo estão incompletos.');
  return request<{ video: DesignElement }>(`/api/videos/${encodeURIComponent(asset.id)}`, {
    method: 'PUT',
    body: JSON.stringify({
      provider: video.provider,
      name: asset.name,
      width: asset.width,
      height: asset.height,
      poster: video.poster,
      duration: video.duration,
      youtubeId: video.youtubeId,
      start: video.start,
      mime: file?.mime,
      fileSize: file?.size,
    }),
  });
}

export async function uploadVideoAsset(id: string, file: File, onProgress: (percent: number) => void) {
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `/api/videos/${encodeURIComponent(id)}/file`);
    xhr.withCredentials = true;
    xhr.timeout = 120_000;
    const mime = file.type || (/\.mp4$/i.test(file.name) ? 'video/mp4' : 'video/webm');
    xhr.setRequestHeader('Content-Type', mime);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.min(100, Math.round(event.loaded / event.total * 100)));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) { onProgress(100); resolve(); return; }
      try { reject(new Error(JSON.parse(xhr.responseText).error || 'Não foi possível enviar o vídeo.')); }
      catch (error) { reject(error instanceof Error ? error : new Error('Não foi possível enviar o vídeo.')); }
    };
    xhr.onerror = () => reject(new Error('A conexão foi interrompida durante o envio do vídeo.'));
    xhr.ontimeout = () => reject(new Error('O envio demorou demais. Verifique sua conexão e tente novamente.'));
    xhr.onabort = () => reject(new Error('O envio do vídeo foi cancelado.'));
    xhr.send(file);
  });
}

export async function deleteVideoAsset(id: string) {
  return request<{ ok: true; keptForDesigns: boolean }>(`/api/videos/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
