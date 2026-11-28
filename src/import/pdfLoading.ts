// Keep the reader and worker on the same compatibility build: workers have
// their own globals, so a browser-side polyfill alone cannot fix toHex errors.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function errorInfo(error: unknown) {
  const info = error && typeof error === 'object' ? error as { name?: string; message?: string; code?: number } : {};
  return { name: info.name ?? '', message: info.message ?? String(error), code: info.code };
}

export function isPdfReaderFailure(error: unknown) {
  const { message } = errorInfo(error);
  return /worker|fetch|network|load.*module|module.*load|api version|mime type/i.test(message);
}

export function pdfImportError(error: unknown): Error {
  const { name, message, code } = errorInfo(error);
  if (name === 'PasswordException') {
    return new Error(code === pdfjs.PasswordResponses.INCORRECT_PASSWORD
      ? 'A senha informada não abriu este PDF. Confira a senha e tente novamente.'
      : 'Este PDF exige uma senha para abrir. Informe a senha do arquivo.');
  }
  if (name === 'InvalidPDFException') {
    return new Error(/empty/i.test(message)
      ? 'Este PDF está vazio. Escolha um arquivo que contenha páginas.'
      : 'A estrutura deste PDF não pôde ser lida. Tente salvar uma nova cópia em PDF e importar novamente.');
  }
  if (isPdfReaderFailure(error)) {
    return new Error('Não foi possível carregar o leitor de PDF. Verifique a conexão e tente novamente; seu arquivo não foi alterado.');
  }
  return new Error(`Não foi possível abrir este PDF.${message ? ` Detalhe: ${message.slice(0, 400)}` : ''}`);
}

export async function openPdf(file: File, password?: string, signal?: AbortSignal) {
  for (let attempt = 0; attempt < 2; attempt++) {
    signal?.throwIfAborted();
    let port: Worker | undefined;
    let worker: pdfjs.PDFWorker | undefined;
    let task: ReturnType<typeof pdfjs.getDocument> | undefined;
    let workerError: ((event: ErrorEvent) => void) | undefined;
    let cancelLoading: (() => void) | undefined;
    const close = async () => {
      if (cancelLoading) signal?.removeEventListener('abort', cancelLoading);
      try { await task?.destroy(); }
      catch { /* Cleanup must not replace the original import error. */ }
      finally {
        worker?.destroy();
        if (port && workerError) port.removeEventListener('error', workerError);
        port?.terminate();
      }
    };
    try {
      // PDF.js transfers the input buffer to its worker. Read fresh bytes for a retry.
      const data = new Uint8Array(await file.arrayBuffer());
      signal?.throwIfAborted();
      const cancellation = new Promise<never>((_, reject) => {
        cancelLoading = () => reject(signal?.reason ?? new DOMException('Importação cancelada.', 'AbortError'));
        signal?.addEventListener('abort', cancelLoading, { once: true });
      });
      let workerFailure: Promise<never> | undefined;
      if (attempt) {
        const url = new URL(pdfWorkerUrl, window.location.href);
        url.searchParams.set('axis-retry', `${Date.now()}`);
        port = new Worker(url, { type: 'module' });
        workerFailure = new Promise<never>((_, reject) => {
          workerError = (event) => {
            event.preventDefault();
            reject(new Error('Não foi possível carregar o worker do leitor de PDF.'));
          };
          port!.addEventListener('error', workerError);
        });
        worker = pdfjs.PDFWorker.create({ port });
      }
      task = pdfjs.getDocument({
        data,
        password: password || undefined,
        worker,
        fontExtraProperties: true,
        standardFontDataUrl: '/pdfjs/standard_fonts/',
        cMapUrl: '/pdfjs/cmaps/',
        cMapPacked: true,
        wasmUrl: '/pdfjs/wasm/',
        useSystemFonts: true,
      });
      const pending = [task.promise, cancellation];
      if (workerFailure) pending.push(workerFailure);
      const document = await Promise.race(pending);
      if (cancelLoading) signal?.removeEventListener('abort', cancelLoading);
      return { document, close };
    } catch (error) {
      await close();
      signal?.throwIfAborted();
      if (!attempt && isPdfReaderFailure(error)) continue;
      throw pdfImportError(error);
    }
  }
  throw new Error('Não foi possível iniciar o leitor de PDF. Tente novamente.');
}
