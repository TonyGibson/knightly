export const failures = [
  'engine-error',
  'engine-timeout',
  'openings-error',
  'puzzles-error',
  'storage-error',
  'browser-error',
  'unhandled-rejection'
] as const;

type Failure = (typeof failures)[number];
const reported = new Set<Failure>();

function send(event: Failure | 'ready', ms?: number) {
  if (import.meta.env.DEV) return;
  void fetch('/_diagnostics', {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    keepalive: true,
    headers: { 'X-Event': event, ...(ms === undefined ? {} : { 'X-Ready-Ms': String(ms) }) }
  }).catch(() => {}); // Reporting must never interrupt play or report its own failure.
}

export function reportFailure(event: Failure) {
  if (reported.has(event)) return;
  reported.add(event);
  send(event);
}

export function monitorPage() {
  const onError = () => reportFailure('browser-error');
  const onRejection = () => reportFailure('unhandled-rejection');
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  if (Math.random() < 0.01) send('ready', Math.min(60000, Math.round(performance.now())));
  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
