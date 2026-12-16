import type { IncomingMessage, ServerResponse } from 'node:http';

let cachedApp: ((req: IncomingMessage, res: ServerResponse) => void) | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const hasDb = Boolean(
    process.env['DATABASE_URL']?.trim() ||
      process.env['POSTGRES_URL']?.trim() ||
      process.env['SQL_HOST']?.trim(),
  );

  if (!hasDb) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: 'Database is not configured on this deployment.',
        code: 'DB_UNAVAILABLE',
      }),
    );
    return;
  }

  try {
    if (!cachedApp) {
      const mod = await import('../server.ts');
      cachedApp = mod.default;
    }
    return cachedApp(req, res);
  } catch (error) {
    console.error('Serverless handler initialization error:', error);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: 'Backend service is unavailable on this deployment.',
        code: 'DB_UNAVAILABLE',
      }),
    );
  }
}
