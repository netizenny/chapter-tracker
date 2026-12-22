import { createAdminClient } from '@/lib/supabase/admin';

// GET shows a confirm button (mail scanners prefetch links; a GET must not unsubscribe).
// POST unsubscribes: the button, or a mail client's one-click List-Unsubscribe.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const page = (body: string, status = 200) =>
  new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>Unsubscribe</title>
<body style="font-family:system-ui;background:#000;color:#fff;display:grid;place-content:center;min-height:90vh;text-align:center">${body}</body>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8' } });

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get('token') ?? '';
  if (!UUID.test(token)) return page('<p>This unsubscribe link is not valid.</p>');
  return page(`<p>Stop the chapter digest emails?</p><form method="post"><input type="hidden" name="token" value="${token}"><button style="font:inherit;padding:.5rem 1rem">Unsubscribe</button></form>`);
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  const form = await req.formData().catch(() => null);
  const token = String(form?.get('token') ?? url.searchParams.get('token') ?? '');
  // Same answer for unknown tokens: nothing to learn by guessing.
  if (UUID.test(token)) {
    const { error } = await createAdminClient().from('user_settings').update({ email_enabled: false }).eq('unsubscribe_token', token);
    if (error) {
      console.error('unsubscribe error:', error);
      return page('<p>That did not work, so you are still subscribed. Go back and try again.</p>', 500);
    }
  }
  return page('<p>You are unsubscribed. You can turn emails back on in Settings.</p>');
}
