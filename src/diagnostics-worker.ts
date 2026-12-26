import { failures } from './lib/diagnostics.ts';

// Cloudflare serves matching static assets before this handler.
export default {
  fetch(request: Request) {
    const url = new URL(request.url);
    if (url.pathname !== '/_diagnostics') return new Response(null, { status: 404 });
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    if (request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 });

    // Never log request bodies, arbitrary error messages, URLs or chess positions.
    const event = request.headers.get('X-Event');
    const timing = request.headers.get('X-Ready-Ms');
    if (event === 'ready' && timing && /^\d{1,5}$/.test(timing) && Number(timing) <= 60000) {
      console.info({ event, readyMs: Number(timing), sampleRate: 0.01 });
    } else if (failures.some((name) => name === event)) {
      console.warn({ event });
    } else {
      return new Response(null, { status: 400 });
    }
    return new Response(null, { status: 204 });
  }
};
