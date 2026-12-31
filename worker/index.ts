/**
 * Runs on Cloudflare at /api/record; every other address is a file from dist. It stores one line for each game started, game ended and error on the page.
 * Nothing about the visitor is stored: no address, no browser, no cookie. The address only serves to count the records of the last minute.
 * Test versions of branches have no RECORDS and no LIMIT, and store nothing.
 */
interface Point { indexes: string[]; blobs: string[]; doubles: number[] }
interface Env { RECORDS?: { writeDataPoint(p: Point): void }; LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> } }

const KINDS = ['start', 'end', 'crash'], MOST = 32_000;
const answer = (status: number) => new Response(null, { status });

/** Cut to a number of bytes. Cloudflare takes 16 KB of text in one line. */
function clip(v: unknown, bytes: number): string {
  if (typeof v !== 'string') return '';
  const { read } = new TextEncoder().encodeInto(v, new Uint8Array(bytes));
  return v.slice(0, read);
}
const number = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

async function record(request: Request, env: Env): Promise<Response> {
  if (new URL(request.url).pathname !== '/api/record') return answer(404);
  if (request.method !== 'POST') return answer(405);
  if (request.headers.get('origin') !== new URL(request.url).origin) return answer(403);
  if (env.LIMIT && !(await env.LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? '' })).success) return answer(429);
  if (Number(request.headers.get('content-length')) > MOST) return answer(400);
  const text = await request.text();
  if (text.length > MOST) return answer(400);
  let r: Record<string, unknown> | null;
  try { r = JSON.parse(text); } catch { return answer(400); }
  if (!r || typeof r !== 'object' || !KINDS.includes(r.kind as string)) return answer(400);
  const kind = r.kind as string;
  env.RECORDS?.writeDataPoint({
    indexes: [kind],
    blobs: [kind, clip(r.version, 20), clip(r.reason, 500), clip(r.where, 100), clip(r.by, 100), clip(r.stack, 3000), clip(r.choices, 10_000)],
    doubles: [number(r.seed), number(r.day), r.won === true ? 1 : 0, number(r.gold)],
  });
  return answer(204);
}

export default { fetch: record };
