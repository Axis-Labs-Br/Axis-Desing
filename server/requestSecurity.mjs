export function isAllowedMutation(req) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method ?? 'GET')) return true;
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  const origin = req.headers.origin;
  if (!origin) return true; // CLI/MCP and same-origin clients may omit Origin.
  try {
    const parsed = new URL(origin);
    return ['http:', 'https:'].includes(parsed.protocol) && parsed.host === req.headers.host;
  } catch { return false; }
}
