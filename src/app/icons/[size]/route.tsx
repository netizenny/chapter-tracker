import { ImageResponse } from 'next/og';

// PWA icons rendered at request time (no binary assets in the repo).
export async function GET(_req: Request, { params }: RouteContext<'/icons/[size]'>) {
  const size = (await params).size === '512' ? 512 : 192;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#101114', color: '#7c9cff', fontSize: size * 0.55, fontWeight: 800, borderRadius: size * 0.2 }}>
        C
      </div>
    ),
    { width: size, height: size },
  );
}
