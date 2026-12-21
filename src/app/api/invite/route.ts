import { timingSafeEqual } from 'node:crypto';

export async function GET() {
  return Response.json({ required: Boolean(process.env.INVITE_CODE) });
}

export async function POST(req: Request) {
  const expected = process.env.INVITE_CODE;
  if (!expected) return Response.json({ ok: true });

  const body = await req.json().catch(() => null);
  const given = typeof body?.code === 'string' ? body.code.trim() : '';
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  const valid = a.length === b.length && timingSafeEqual(a, b);
  return valid ? Response.json({ ok: true }) : Response.json({ error: 'Invalid invite code.' }, { status: 403 });
}
