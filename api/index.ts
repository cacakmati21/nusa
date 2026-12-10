import type {IncomingMessage, ServerResponse} from 'http';
import {createApiApp} from '../server/app';

const app = createApiApp();

type VercelRequest = IncomingMessage & {
  url?: string;
  body?: unknown;
  _body?: boolean;
};

export default function handler(req: VercelRequest, res: ServerResponse) {
  if (req.body !== undefined) {
    req._body = true;
  }

  const rawUrl = req.url || '/api';
  const qIndex = rawUrl.indexOf('?');
  const pathname = qIndex >= 0 ? rawUrl.slice(0, qIndex) : rawUrl;
  const rawQuery = qIndex >= 0 ? rawUrl.slice(qIndex + 1) : '';
  const params = new URLSearchParams(rawQuery);
  const rewrittenPath = params.get('__path');

  if (rewrittenPath !== null) {
    params.delete('__path');
    const cleanSubpath = rewrittenPath.replace(/^\/+/, '');
    const nextQuery = params.toString();
    req.url = `/api${cleanSubpath ? `/${cleanSubpath}` : ''}${nextQuery ? `?${nextQuery}` : ''}`;
  } else if (pathname === '/api/index' || pathname === '/api/index/') {
    const nextQuery = params.toString();
    req.url = `/api${nextQuery ? `?${nextQuery}` : ''}`;
  }

  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
