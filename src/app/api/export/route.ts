import { getUser, unauthorized } from '@/lib/auth';

type ExportRow = {
  status: string;
  muted: boolean;
  notes: string;
  series: { site_id: string; slug: string; title: string; type: 'manhwa' | 'novel' } | null;
};

export async function GET() {
  const auth = await getUser();
  if (!auth) return unauthorized();
  const { data, error } = await auth.supabase
    .from('follows')
    .select('status, muted, notes, series(site_id, slug, title, type)')
    .eq('user_id', auth.user.id);
  if (error) {
    console.error('export follows error:', error);
    return Response.json({ error: 'internal error' }, { status: 500 });
  }

  const follows = ((data ?? []) as unknown as ExportRow[])
    .filter((f) => f.series !== null)
    .map((f) => ({
      site_id: f.series!.site_id,
      slug: f.series!.slug,
      title: f.series!.title,
      type: f.series!.type,
      status: f.status ?? 'reading',
      muted: Boolean(f.muted),
      notes: f.notes ?? '',
    }));

  return new Response(JSON.stringify({ version: 1, exported_at: new Date().toISOString(), follows }, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': 'attachment; filename="chapter-tracker-backup.json"',
    },
  });
}
