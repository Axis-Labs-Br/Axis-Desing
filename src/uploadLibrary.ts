import { useCallback, useEffect, useRef, useState } from 'react';
import { uid } from './model';

export interface ImageUpload {
  id: string;
  name: string;
  src: string;
  width: number;
  height: number;
  createdAt?: number;
}

let databasePromise: Promise<IDBDatabase> | null = null;
function database() {
  return databasePromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('axis-upload-library', 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('images', { keyPath: ['account', 'id'] });
      store.createIndex('account', 'account');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { databasePromise = null; reject(request.error); };
  });
}

function validUpload(value: unknown): value is ImageUpload {
  if (!value || typeof value !== 'object') return false;
  const upload = value as ImageUpload;
  return typeof upload.id === 'string' && typeof upload.name === 'string' &&
    typeof upload.src === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,/.test(upload.src) &&
    Number.isFinite(upload.width) && upload.width > 0 && Number.isFinite(upload.height) && upload.height > 0;
}

async function loadUploads(account: string): Promise<ImageUpload[]> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const request = db.transaction('images').objectStore('images').index('account').getAll(account);
    request.onsuccess = () => resolve(request.result.filter(validUpload).sort((a: ImageUpload, b: ImageUpload) => (b.createdAt ?? 0) - (a.createdAt ?? 0)));
    request.onerror = () => reject(request.error);
  });
}

async function storeUploads(account: string, uploads: ImageUpload[], removeId?: string) {
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('images', 'readwrite');
    const store = transaction.objectStore('images');
    uploads.forEach((upload, i) => store.put({ ...upload, account, createdAt: Date.now() - i }));
    if (removeId) store.delete([account, removeId]);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

export function mergeUploads(existing: ImageUpload[], incoming: ImageUpload[]): ImageUpload[] {
  const bySource = new Map(existing.map(upload => [upload.src, upload]));
  const seen = new Set<string>();
  return [...incoming.map(upload => bySource.get(upload.src) ?? upload), ...existing].filter(upload => {
    if (seen.has(upload.src)) return false;
    seen.add(upload.src);
    return true;
  });
}

export function useUploadLibrary(account: string, toast: (message: string) => void) {
  const [uploads, setUploads] = useState<ImageUpload[]>([]);
  const [loading, setLoading] = useState(true);
  const current = useRef<ImageUpload[]>([]);
  const ready = useRef<Promise<void>>(Promise.resolve());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const notify = useRef(toast);
  notify.current = toast;
  useEffect(() => {
    let active = true;
    current.current = [];
    setUploads([]);
    setLoading(true);
    ready.current = loadUploads(account).then(saved => {
      if (active) { current.current = saved; setUploads(saved); }
    }).catch(() => {
      if (active) notify.current('Não foi possível abrir os uploads salvos neste navegador. Novas imagens ainda podem ser usadas.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [account]);

  const saveUploads = useCallback((incoming: ImageUpload[]) => {
    const save = async () => {
      await ready.current;
      const merged = mergeUploads(current.current, incoming);
      current.current = merged;
      setUploads(merged);
      try { await storeUploads(account, merged); }
      catch { notify.current('Imagem disponível nesta sessão. Não houve espaço no navegador para guardar os uploads.'); }
    };
    queue.current = queue.current.then(save, save);
    return queue.current;
  }, [account]);

  const removeUpload = useCallback((id: string) => {
    const remove = async () => {
      await ready.current;
      try {
        await storeUploads(account, [], id);
        current.current = current.current.filter(upload => upload.id !== id);
        setUploads(current.current);
      } catch { notify.current('Não foi possível remover esta imagem dos uploads. Tente novamente.'); }
    };
    queue.current = queue.current.then(remove, remove);
    return queue.current;
  }, [account]);
  return { uploads, loading, saveUploads, removeUpload };
}

export async function prepareImageUpload(file: File): Promise<ImageUpload> {
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) || file.size > 15 * 1024 * 1024)
    throw new Error('Use PNG, JPG, WebP ou GIF de até 15 MB.');
  let src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível abrir esta imagem.'));
    img.src = src;
  });
  if (!image.naturalWidth || !image.naturalHeight) throw new Error('Imagem inválida.');
  const scale = Math.min(1, 3000 / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  if (scale < 1) {
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Não foi possível preparar a imagem.');
    context.drawImage(image, 0, 0, width, height);
    src = canvas.toDataURL('image/png');
  }
  return { id: uid(), name: (file.name || 'Imagem colada').slice(0, 80), src, width, height };
}
