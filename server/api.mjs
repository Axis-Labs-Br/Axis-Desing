import { getObjectSegmentationStatus, segmentReconstruction, initializeObjectSegmentation, shutdownObjectSegmentation } from './ai/objectSegmentation.mjs';
import { reconstructionRequestSchema, reconstructionPlanSchema } from './ai/reconstruction.mjs';
import { reconstructImage } from './ai/reconstruction.mjs';
import { improveText } from './ai/text.mjs';
import { generateDesigns, getAiStatus } from './ai/service.mjs';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import { createProjectCatalog } from './projectCatalog.mjs';
import {
  BACKGROUND_REMOVAL_INPUT_BYTES,
  createBackgroundRemovalService,
} from './backgroundRemoval.mjs';

const dataRoot = path.resolve(process.env.AXIS_DATA_DIR || '.axis-data');
const accountsPath = path.join(dataRoot, 'accounts.json');
const sessionsPath = path.join(dataRoot, 'sessions.json');
const designsPath = path.join(dataRoot, 'designs');
const projectCatalog = createProjectCatalog(designsPath);
const sharesPath = path.join(dataRoot, 'shares');
const videosPath = path.join(dataRoot, 'videos');
const backgroundRemoval = createBackgroundRemovalService(path.join(dataRoot, 'models'));
const maxVideoBytes = 25 * 1024 * 1024;
const sessions = new Map();
const attempts = new Map();
let initialized;
let writes = Promise.resolve();

const safeEqual = (a, b) => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};
const digest = (value) => createHash('sha256').update(value).digest('hex');
const enqueue = (action) => {
  const next = writes.then(action, action);
  writes = next.catch(() => {});
  return next;
};
async function jsonFile(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
}
async function atomicJson(file, value) {
  const temp = `${file}.${randomBytes(6).toString('hex')}.tmp`;
  await writeFile(temp, JSON.stringify(value), { mode: 0o600 });
  await rename(temp, file);
}
function initialize() {
  if (!initialized)
    initialized = (async () => {
      await Promise.all([mkdir(designsPath, { recursive: true }), mkdir(sharesPath, { recursive: true }), mkdir(videosPath, { recursive: true })]);
      const stored = await jsonFile(sessionsPath, []);
      for (const session of stored)
        if (session.expiresAt > Date.now()) sessions.set(session.hash, session);
      await persistSessions();
    })();
  return initialized;
}
async function persistSessions() {
  await atomicJson(sessionsPath, [...sessions.values()]);
}
function respond(res, status, value, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [key, val] of Object.entries(headers)) res.setHeader(key, val);
  res.end(JSON.stringify(value));
}
function cookie(req, token, clear = false) {
  const secure = req.socket?.encrypted || req.headers['x-forwarded-proto'] === 'https';
  return `axis_session=${clear ? '' : token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${clear ? 0 : 60 * 60 * 24 * 30}${secure ? '; Secure' : ''}`;
}
function cookieToken(req) {
  const raw = req.headers.cookie ?? '';
  const pair = raw.split(';').map((part) => part.trim()).find((part) => part.startsWith('axis_session='));
  return pair ? decodeURIComponent(pair.slice('axis_session='.length)) : '';
}
async function body(req, maxBytes = 100 * 1024 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw Object.assign(new Error('O conteúdo excede o limite de 100 MB.'), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Envie um JSON válido.'), { status: 400 });
  }
}
async function binaryBody(req, maxBytes) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw Object.assign(new Error('A imagem excede o limite permitido.'), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}
const userView = ({ id, username, email, createdAt }) => ({ id, username, email, createdAt });
async function currentUser(req) {
  const token = cookieToken(req);
  if (!token) return null;
  const hash = digest(token);
  const session = sessions.get(hash);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(hash);
    await persistSessions();
    return null;
  }
  const users = await jsonFile(accountsPath, []);
  return users.find((user) => user.id === session.userId) ?? null;
}
async function createSession(req, res, user) {
  const token = randomBytes(32).toString('base64url');
  const session = { hash: digest(token), userId: user.id, expiresAt: Date.now() + 30 * 86400_000 };
  sessions.set(session.hash, session);
  await persistSessions();
  res.setHeader('Set-Cookie', cookie(req, token));
}
function checkRateLimit(req, key) {
  const ip = req.socket?.remoteAddress ?? 'unknown';
  const id = `${key}:${ip}`;
  const now = Date.now();
  const entry = attempts.get(id) ?? { count: 0, resetAt: now + 60_000 };
  if (entry.resetAt <= now) {
    entry.count = 0;
    entry.resetAt = now + 60_000;
  }
  entry.count++;
  attempts.set(id, entry);
  return entry.count <= 12;
}
const designFile = (id) => path.join(designsPath, `${id}.json`);
const shareFile = (id) => path.join(sharesPath, `${id}.json`);
const validId = (id) => /^[0-9a-f-]{36}$/i.test(id);
const userVideosPath = (userId) => path.join(videosPath, userId);
const videoMetadataFile = (userId, id) => path.join(userVideosPath(userId), `${id}.json`);
const videoBinaryFile = (userId, id, mime) => path.join(userVideosPath(userId), `${id}.${mime === 'video/webm' ? 'webm' : 'mp4'}`);
const videoPath = (id) => `/api/videos/${id}/file`;
const validVideoAssetId = (id) => validId(id);
async function ownedDesign(id, user) {
  if (!validId(id)) return null;
  const doc = await jsonFile(designFile(id), null);
  return doc?.ownerId === user.id ? doc : null;
}
async function saveDesign(doc) {
  await atomicJson(designFile(doc.id), doc);
  projectCatalog.invalidate(doc.id);
}
async function getShare(token) {
  if (!/^[a-zA-Z0-9_-]{32}$/.test(token)) return null;
  const ref = await jsonFile(shareFile(token), null);
  if (!ref || !validId(ref.designId)) return null;
  const doc = await jsonFile(designFile(ref.designId), null);
  return doc?.visibility === 'link' && doc?.shareId === token ? doc : null;
}
async function removeOldShare(doc) {
  if (!doc.shareId) return;
  await unlink(shareFile(doc.shareId)).catch(() => {});
}

function mediaView(doc, shareId = '') {
  return {
    ...doc,
    pages: doc.pages.map((page) => ({
      ...page,
      elements: page.elements.map((element) => {
        const assetId = element.video?.assetId;
        if (element.kind !== 'video' || !validVideoAssetId(assetId)) return element;
        const query = new URLSearchParams({ design: doc.id });
        if (shareId) query.set('share', shareId);
        return { ...element, src: `${videoPath(assetId)}?${query}` };
      }),
    })),
  };
}

async function designUsesVideo(doc, assetId) {
  return Boolean(doc?.pages?.some((page) => page?.elements?.some((element) =>
    element?.kind === 'video' && element.video?.assetId === assetId)));
}

async function videoUsedByOwner(ownerId, assetId) {
  const names = await readdir(designsPath);
  for (const name of names.filter((item) => item.endsWith('.json'))) {
    const doc = await jsonFile(path.join(designsPath, name), null);
    if (doc?.ownerId === ownerId && await designUsesVideo(doc, assetId)) return true;
  }
  return false;
}

async function pruneUnlistedVideos(ownerId) {
  const folder = userVideosPath(ownerId);
  const names = await readdir(folder).catch(() => []);
  for (const name of names.filter((item) => item.endsWith('.json'))) {
    const file = path.join(folder, name);
    const metadata = await jsonFile(file, null);
    if (!metadata || metadata.inLibrary !== false || await videoUsedByOwner(ownerId, metadata.id)) continue;
    if (metadata.mime) await unlink(videoBinaryFile(ownerId, metadata.id, metadata.mime)).catch(() => {});
    await unlink(file).catch(() => {});
  }
}

async function readVideoForRequest(req, res, url, user, assetId) {
  let ownerId = user?.id ?? '';
  let sharedDocument = null;
  let shareId = '';
  if (!user || url.searchParams.has('design')) {
    const designId = url.searchParams.get('design') ?? '';
    if (!validId(designId)) return respond(res, 404, { error: 'Vídeo não encontrado.' });
    shareId = url.searchParams.get('share') ?? '';
    if (shareId) {
      sharedDocument = await getShare(shareId);
      if (sharedDocument?.id !== designId) sharedDocument = null;
    } else {
      const candidate = await jsonFile(designFile(designId), null);
      if (candidate?.visibility === 'public') sharedDocument = candidate;
    }
    if (sharedDocument) ownerId = sharedDocument.ownerId;
  }
  if (!ownerId || (user && ownerId !== user.id && !sharedDocument))
    return respond(res, 404, { error: 'Vídeo não encontrado.' });

  const metadata = await jsonFile(videoMetadataFile(ownerId, assetId), null);
  if (!metadata?.complete || metadata.ownerId !== ownerId || !metadata.mime)
    return respond(res, 404, { error: 'Vídeo não encontrado.' });
  if (!user || user.id !== ownerId) {
    if (!sharedDocument || !(await designUsesVideo(sharedDocument, assetId)))
      return respond(res, 404, { error: 'Vídeo não encontrado.' });
  }

  const file = videoBinaryFile(ownerId, assetId, metadata.mime);
  const details = await stat(file).catch(() => null);
  if (!details?.isFile()) return respond(res, 404, { error: 'Vídeo não encontrado.' });
  res.setHeader('Content-Type', metadata.mime);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const range = req.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) { res.statusCode = 416; res.setHeader('Content-Range', `bytes */${details.size}`); return res.end(); }
    let start = match[1] ? Number(match[1]) : Math.max(0, details.size - Number(match[2] || 0));
    let end = match[2] && match[1] ? Number(match[2]) : details.size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || start >= details.size) {
      res.statusCode = 416; res.setHeader('Content-Range', `bytes */${details.size}`); return res.end();
    }
    end = Math.min(end, details.size - 1);
    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${start}-${end}/${details.size}`);
    res.setHeader('Content-Length', String(end - start + 1));
    createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.statusCode = 200;
  res.setHeader('Content-Length', String(details.size));
  createReadStream(file).pipe(res);
}
async function handle(req, res, next) {
  if (!req.url?.startsWith('/api/')) return next();
  const url = new URL(req.url, 'http://axis.local');
  const method = req.method ?? 'GET';
  try {
    await initialize();
    if (method === 'GET' && url.pathname === '/api/auth/session') {
      const user = await currentUser(req);
      return respond(res, 200, { user: user ? userView(user) : null });
    }
    if (method === 'POST' && url.pathname === '/api/auth/register') {
      if (!checkRateLimit(req, 'register')) return respond(res, 429, { error: 'Muitas tentativas. Aguarde um minuto e tente novamente.' });
      const input = await body(req, 32_000);
      const username = typeof input.username === 'string' ? input.username.trim() : '';
      const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
      const password = typeof input.password === 'string' ? input.password : '';
      if (!/^[\p{L}\p{N}_-]{3,24}$/u.test(username))
        return respond(res, 400, { error: 'Use um nome de usuário de 3 a 24 caracteres: letras, números, _ ou -.' });
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        return respond(res, 400, { error: 'Informe um e-mail válido.' });
      if (password.length < 10 || password.length > 128)
        return respond(res, 400, { error: 'A senha deve ter entre 10 e 128 caracteres.' });
      const user = await enqueue(async () => {
        const users = await jsonFile(accountsPath, []);
        if (users.some((entry) => entry.email === email))
          throw Object.assign(new Error('Este e-mail já tem uma conta. Entre ou use outro e-mail.'), { status: 409 });
        if (users.some((entry) => entry.username.toLowerCase() === username.toLowerCase()))
          throw Object.assign(new Error('Este nome de usuário já está em uso.'), { status: 409 });
        const salt = randomBytes(16).toString('hex');
        const passwordHash = scryptSync(password, salt, 64).toString('hex');
        const created = { id: randomBytes(16).toString('hex'), username, email, salt, passwordHash, createdAt: Date.now() };
        await atomicJson(accountsPath, [...users, created]);
        return created;
      });
      await createSession(req, res, user);
      return respond(res, 201, { user: userView(user) });
    }
    if (method === 'POST' && url.pathname === '/api/auth/login') {
      if (!checkRateLimit(req, 'login')) return respond(res, 429, { error: 'Muitas tentativas. Aguarde um minuto e tente novamente.' });
      const input = await body(req, 32_000);
      const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
      const password = typeof input.password === 'string' ? input.password : '';
      const users = await jsonFile(accountsPath, []);
      const user = users.find((entry) => entry.email === email);
      const calculated = scryptSync(password.slice(0, 128), user?.salt ?? 'axis-invalid-salt', 64).toString('hex');
      if (!user || !safeEqual(calculated, user.passwordHash))
        return respond(res, 401, { error: 'E-mail ou senha incorretos.' });
      await createSession(req, res, user);
      return respond(res, 200, { user: userView(user) });
    }
    if (method === 'DELETE' && url.pathname === '/api/auth/session') {
      const token = cookieToken(req);
      if (token) sessions.delete(digest(token));
      await persistSessions();
      res.setHeader('Set-Cookie', cookie(req, '', true));
      return respond(res, 200, { ok: true });
    }
    const user = await currentUser(req);
    if (method === 'GET' && url.pathname.startsWith('/api/shared/')) {
      const shareId = url.pathname.slice('/api/shared/'.length);
      const doc = await getShare(shareId);
      return doc ? respond(res, 200, { document: mediaView(doc, shareId) }) : respond(res, 404, { error: 'Este link não está disponível.' });
    }
    if (method === 'GET' && url.pathname.startsWith('/api/public/')) {
      const id = url.pathname.slice('/api/public/'.length);
      const doc = validId(id) ? await jsonFile(designFile(id), null) : null;
      return doc?.visibility === 'public'
        ? respond(res, 200, { document: mediaView(doc) })
        : respond(res, 404, { error: 'Este design público não está disponível.' });
    }
    const mediaMatch = url.pathname.match(/^\/api\/videos\/([0-9a-f-]{36})\/file$/i);
    if (mediaMatch && method === 'GET')
      return await readVideoForRequest(req, res, url, user, mediaMatch[1]);
    if (!user) return respond(res, 401, { error: 'Entre na sua conta para continuar.' });
    if (url.pathname === '/api/ai/status' && method === 'GET') return respond(res, 200, await getAiStatus());
    if (url.pathname === '/api/ai/segmentation/status' && method === 'GET') return respond(res, 200, await getObjectSegmentationStatus());
    if (url.pathname === '/api/ai/segment-image' && method === 'POST') {
      let originAllowed = true;
      try { if (req.headers.origin) originAllowed = new URL(req.headers.origin).host === req.headers.host; }
      catch { originAllowed = false; }
      if (!originAllowed) return respond(res, 403, { error: 'Origem não permitida.' });
      if (!req.headers['content-type']?.startsWith('application/json')) return respond(res, 415, { error: 'Envie JSON.' });
      if (!checkRateLimit(req, 'ai-segment')) return respond(res, 429, { error: 'Aguarde antes de separar outros objetos.' });
      const raw = await body(req, 6_000_000);
      const input = reconstructionRequestSchema.safeParse({image:raw.image,width:raw.width,height:raw.height});
      const plan = reconstructionPlanSchema.safeParse({background:'#ffffff',layers:raw.layers,notes:[]});
      if (!input.success || !plan.success) return respond(res, 400, {error:'Imagem ou regiões de segmentação inválidas.'});
      const controller = new AbortController();
      const cancel = () => { if (!res.writableEnded) controller.abort(); };
      res.on('close', cancel);
      try { return respond(res, 200, await segmentReconstruction(input.data, plan.data.layers, {signal:controller.signal})); }
      finally { res.off('close', cancel); }
    }
    if (url.pathname === '/api/ai/reconstruct' && method === 'POST') {
      let originAllowed = true;
      try { if (req.headers.origin) originAllowed = new URL(req.headers.origin).host === req.headers.host; }
      catch { originAllowed = false; }
      if (!originAllowed) return respond(res, 403, { error: 'Origem não permitida.' });
      if (!req.headers['content-type']?.startsWith('application/json')) return respond(res, 415, { error: 'Envie JSON.' });
      if (!checkRateLimit(req, 'ai-reconstruct')) return respond(res, 429, { error: 'Aguarde um minuto antes de reconstruir outra imagem.' });
      const input = await body(req, 6_000_000);
      const controller = new AbortController();
      const cancel = () => { if (!res.writableEnded) controller.abort(); };
      res.on('close', cancel);
      try { return respond(res, 200, await reconstructImage(input, {signal:controller.signal, owner:user.id})); }
      finally { res.off('close', cancel); }
    }
    if (url.pathname === '/api/ai/text' && method === 'POST') {
      let originAllowed = true;
      try { if (req.headers.origin) originAllowed = new URL(req.headers.origin).host === req.headers.host; }
      catch { originAllowed = false; }
      if (!originAllowed) return respond(res, 403, { error: 'Origem não permitida.' });
      if (!req.headers['content-type']?.startsWith('application/json')) return respond(res, 415, { error: 'Envie JSON.' });
      if (!checkRateLimit(req, 'ai-text')) return respond(res, 429, { error: 'Aguarde um minuto antes de editar novamente.' });
      const input = await body(req, 50000);
      const controller = new AbortController();
      const cancel = () => { if (!res.writableEnded) controller.abort(); };
      res.on('close', cancel);
      try { return respond(res, 200, await improveText(input, { signal: controller.signal, owner: user.id })); }
      finally { res.off('close', cancel); }
    }
    if (url.pathname === '/api/ai/designs' && method === 'POST') {
      if (req.headers.origin && req.headers.origin !== new URL(req.headers.origin).protocol + '//' + req.headers.host)
        return respond(res, 403, { error: 'Origem não permitida.' });
      if (!req.headers['content-type']?.startsWith('application/json')) return respond(res, 415, { error: 'Envie JSON.' });
      if (!checkRateLimit(req, 'ai-designs')) return respond(res, 429, { error: 'Aguarde um minuto antes de criar novamente.' });
      const input = await body(req, 12000);
      const controller = new AbortController();
      const cancel = () => { if (!res.writableEnded) controller.abort(); };
      res.on('close', cancel);
      try { return respond(res, 200, await generateDesigns(input, { signal: controller.signal, owner: user.id })); }
      finally { res.off('close', cancel); }
    }
    if (method === 'GET' && url.pathname === '/api/background-removal/status')
      return respond(res, 200, backgroundRemoval.getStatus());
    if (method === 'POST' && url.pathname === '/api/background-removal') {
      if (!checkRateLimit(req, 'background-removal'))
        return respond(res, 429, { error: 'Muitas imagens em pouco tempo. Aguarde um minuto e tente novamente.' });
      if (req.headers['content-type'] !== 'application/octet-stream')
        return respond(res, 415, { error: 'Envie a imagem em formato binário.' });
      const pixels = await binaryBody(req, BACKGROUND_REMOVAL_INPUT_BYTES);
      if (pixels.byteLength !== BACKGROUND_REMOVAL_INPUT_BYTES)
        return respond(res, 400, { error: 'A imagem enviada tem dimensões inválidas.' });
      const mask = await backgroundRemoval.remove(new Uint8Array(pixels));
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Length', String(mask.byteLength));
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.end(Buffer.from(mask.buffer, mask.byteOffset, mask.byteLength));
    }
    if (method === 'GET' && url.pathname === '/api/videos') {
      const folder = userVideosPath(user.id);
      const names = await readdir(folder).catch(() => []);
      const videos = [];
      for (const name of names.filter((item) => item.endsWith('.json'))) {
        const metadata = await jsonFile(path.join(folder, name), null);
        if (!metadata?.complete || metadata.inLibrary === false || metadata.ownerId !== user.id) continue;
        const { ownerId: _ownerId, complete: _complete, inLibrary: _inLibrary, storedAt: _storedAt, mime: _mime, fileSize: _fileSize, ...asset } = metadata.asset;
        videos.push({ ...asset, storedAt: metadata.storedAt ?? 0 });
      }
      videos.sort((a, b) => b.storedAt - a.storedAt);
      return respond(res, 200, { videos });
    }
    const videoMatch = url.pathname.match(/^\/api\/videos\/([0-9a-f-]{36})(\/file)?$/i);
    if (videoMatch && method === 'PUT' && !videoMatch[2]) {
      const id = videoMatch[1];
      if (!validVideoAssetId(id)) return respond(res, 400, { error: 'Identificador de vídeo inválido.' });
      const target = videoMetadataFile(user.id, id);
      if (await jsonFile(target, null)) return respond(res, 409, { error: 'Este vídeo já está cadastrado.' });
      const input = await body(req, 512_000);
      const provider = input?.provider;
      const name = typeof input?.name === 'string' ? input.name.trim().slice(0, 80) : '';
      const width = Number(input?.width);
      const height = Number(input?.height);
      const poster = input?.poster;
      if (!name || !Number.isFinite(width) || width < 1 || width > 8192 || !Number.isFinite(height) || height < 1 || height > 8192 ||
        (poster != null && (typeof poster !== 'string' || poster.length > 500_000 || !/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i.test(poster))))
        return respond(res, 400, { error: 'Os dados do vídeo são inválidos.' });
      let asset;
      let mime = '';
      let fileSize = 0;
      let complete = true;
      if (provider === 'file') {
        mime = input?.mime;
        fileSize = Number(input?.fileSize);
        const duration = input?.duration == null ? undefined : Number(input.duration);
        if (!['video/mp4', 'video/webm'].includes(mime) || !Number.isSafeInteger(fileSize) || fileSize < 1 || fileSize > maxVideoBytes ||
          (duration != null && (!Number.isFinite(duration) || duration < 0.001 || duration > 86400)) || typeof poster !== 'string')
          return respond(res, 400, { error: 'Use um vídeo MP4 ou WebM de até 25 MB.' });
        complete = false;
        asset = {
          id, kind: 'video', name, x: 0, y: 0, width, height, rotation: 0, fill: 'transparent', opacity: 1, hidden: false, locked: false,
          src: videoPath(id), video: { provider: 'file', assetId: id, poster, duration, autoplay: false, loop: false, muted: false },
        };
      } else if (provider === 'youtube') {
        if (!/^[a-zA-Z0-9_-]{11}$/.test(input?.youtubeId ?? '')) return respond(res, 400, { error: 'Link do YouTube inválido.' });
        const start = Number(input?.start ?? 0);
        if (!Number.isFinite(start) || start < 0 || start > 86400) return respond(res, 400, { error: 'O ponto inicial do vídeo é inválido.' });
        asset = {
          id, kind: 'video', name, x: 0, y: 0, width, height, rotation: 0, fill: 'transparent', opacity: 1, hidden: false, locked: false,
          video: { provider: 'youtube', youtubeId: input.youtubeId, start, autoplay: false, loop: false, muted: false, controls: false },
        };
      } else return respond(res, 400, { error: 'Tipo de vídeo inválido.' });
      await mkdir(userVideosPath(user.id), { recursive: true });
      const metadata = { id, ownerId: user.id, asset, mime, fileSize, complete, inLibrary: true, storedAt: Date.now() };
      await atomicJson(target, metadata);
      return respond(res, 201, { video: asset });
    }
    if (videoMatch && method === 'PUT' && videoMatch[2]) {
      const id = videoMatch[1];
      const target = videoMetadataFile(user.id, id);
      const metadata = await jsonFile(target, null);
      if (!metadata || metadata.ownerId !== user.id || metadata.asset?.video?.provider !== 'file')
        return respond(res, 404, { error: 'Vídeo não encontrado.' });
      if (metadata.complete) return respond(res, 409, { error: 'Este vídeo já foi enviado.' });
      if (req.headers['content-type'] !== metadata.mime || (req.headers['content-length'] && Number(req.headers['content-length']) !== metadata.fileSize))
        return respond(res, 400, { error: 'O arquivo enviado não corresponde aos dados do vídeo.' });
      const targetFile = videoBinaryFile(user.id, id, metadata.mime);
      const tempFile = `${targetFile}.${randomBytes(6).toString('hex')}.tmp`;
      let received = 0;
      const limit = new Transform({ transform(chunk, _encoding, callback) {
        received += chunk.length;
        if (received > maxVideoBytes) callback(Object.assign(new Error('O vídeo excede o limite de 25 MB.'), { status: 413 }));
        else callback(null, chunk);
      } });
      try {
        await pipeline(req, limit, createWriteStream(tempFile, { flags: 'wx', mode: 0o600 }));
        if (received !== metadata.fileSize) throw Object.assign(new Error('O envio do vídeo foi interrompido. Tente novamente.'), { status: 400 });
        await rename(tempFile, targetFile);
        metadata.complete = true;
        await atomicJson(target, metadata);
        return respond(res, 201, { ok: true });
      } catch (error) {
        await unlink(tempFile).catch(() => {});
        throw error;
      }
    }
    if (videoMatch && method === 'DELETE' && !videoMatch[2]) {
      const id = videoMatch[1];
      const target = videoMetadataFile(user.id, id);
      const metadata = await jsonFile(target, null);
      if (!metadata || metadata.ownerId !== user.id) return respond(res, 404, { error: 'Vídeo não encontrado.' });
      const keptForDesigns = metadata.asset?.video?.provider === 'file' && await videoUsedByOwner(user.id, id);
      if (keptForDesigns) {
        metadata.inLibrary = false;
        await atomicJson(target, metadata);
      } else {
        if (metadata.mime) await unlink(videoBinaryFile(user.id, id, metadata.mime)).catch(() => {});
        await unlink(target).catch(() => {});
      }
      return respond(res, 200, { ok: true, keptForDesigns });
    }
    if (method === 'GET' && url.pathname === '/api/projects') {
      return respond(res, 200, { projects: await projectCatalog.list(user.id) });
    }
    const previewMatch = url.pathname.match(/^\/api\/designs\/([0-9a-f-]{36})\/preview\/([0-9a-f-]{36})$/i);
    if (method === 'GET' && previewMatch) {
      const doc = await ownedDesign(previewMatch[1], user);
      const element = doc?.pages[0]?.elements.find(element => element.id === previewMatch[2] && element.kind === 'image');
      const image = element?.src?.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([a-z0-9+/=\s]+)$/i);
      if (!image) return respond(res, 404, { error: 'Prévia não encontrada.' });
      const content = Buffer.from(image[2], 'base64');
      res.writeHead(200, { 'Content-Type': image[1], 'Content-Length': content.length,
        'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      return res.end(content);
    }
    if (method === 'GET' && url.pathname === '/api/designs') {
      const names = await readdir(designsPath);
      const docs = await Promise.all(names.filter((name) => name.endsWith('.json')).map((name) => jsonFile(path.join(designsPath, name), null)));
      return respond(res, 200, { designs: docs.filter((doc) => doc?.ownerId === user.id) });
    }
    const match = url.pathname.match(/^\/api\/designs\/([0-9a-f-]{36})(?:\/(share))?$/i);
    if (match && method === 'GET' && !match[2]) {
      const doc = await ownedDesign(match[1], user);
      if (!doc) return respond(res, 404, { error: 'Design não encontrado.' });
      return respond(res, 200, { document: doc });
    }
    if (match && method === 'PUT' && !match[2]) {
      const previous = await ownedDesign(match[1], user);
      const input = await body(req);
      const doc = input?.document;
      if (!doc || doc.summary === true || doc.id !== match[1] || typeof doc.title !== 'string' || !Array.isArray(doc.pages) || doc.pages.length < 1 || doc.pages.length > 100)
        return respond(res, 400, { error: 'O projeto enviado não é válido.' });
      if (doc.pages.some((page) => !Array.isArray(page?.elements) || page.elements.length > 2000))
        return respond(res, 400, { error: 'Uma página tem mais de 2.000 elementos. Divida o documento e tente novamente.' });
      const stored = {
        ...doc,
        title: doc.title.slice(0, 200),
        ownerId: user.id,
        visibility: previous?.visibility ?? 'private',
        shareId: previous?.shareId,
        createdAt: previous?.createdAt ?? doc.createdAt ?? Date.now(),
        updatedAt: Math.max(Date.now(), Number(doc.updatedAt) || 0),
      };
      await saveDesign(stored);
      void pruneUnlistedVideos(user.id).catch(() => {});
      return respond(res, 200, { document: stored });
    }
    if (match && method === 'PUT' && match[2]) {
      const doc = await ownedDesign(match[1], user);
      if (!doc) return respond(res, 404, { error: 'Design não encontrado.' });
      const input = await body(req, 16_000);
      if (!['private', 'link', 'public'].includes(input.visibility))
        return respond(res, 400, { error: 'Escolha uma opção de acesso válida.' });
      const updated = { ...doc, visibility: input.visibility, updatedAt: Date.now() };
      await removeOldShare(doc);
      if (updated.visibility === 'link') {
        updated.shareId = randomBytes(24).toString('base64url');
        await atomicJson(shareFile(updated.shareId), { designId: updated.id });
      } else delete updated.shareId;
      await saveDesign(updated);
      return respond(res, 200, { document: updated });
    }
    if (match && method === 'DELETE' && !match[2]) {
      const doc = await ownedDesign(match[1], user);
      if (!doc) return respond(res, 404, { error: 'Design não encontrado.' });
      await removeOldShare(doc);
      await unlink(designFile(doc.id)).catch(() => {});
      await projectCatalog.remove(doc.id);
      void pruneUnlistedVideos(user.id).catch(() => {});
      return respond(res, 200, { ok: true });
    }
    return respond(res, 404, { error: 'Rota não encontrada.' });
  } catch (error) {
    return respond(res, error.status ?? 500, { error: error.status ? error.message : 'Não foi possível concluir a solicitação.' });
  }
}

export function axisApi() {
  return {
    name: 'axis-account-api',
    configureServer(server) {
      void initializeObjectSegmentation().catch(() => {});
      server.httpServer?.once('close', () => shutdownObjectSegmentation());
      server.middlewares.use((req, res, next) => void handle(req, res, next));
    },
    configurePreviewServer(server) {
      void initializeObjectSegmentation().catch(() => {});
      server.httpServer?.once('close', () => shutdownObjectSegmentation());
      server.middlewares.use((req, res, next) => void handle(req, res, next));
    },
  };
}
