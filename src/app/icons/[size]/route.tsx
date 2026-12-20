import { ImageResponse } from 'next/og';

// PWA icons rendered at request time (no binary assets in the repo).
export async function GET(_req: Request, { params }: RouteContext<'/icons/[size]'>) {
  const size = (await params).size === '512' ? 512 : 192;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#000' }}>
        <svg width={size * 0.5} height={size * 0.56} viewBox="0 0 18 20">
          <path d="M2 0h14a2 2 0 0 1 2 2v18l-9-5-9 5V2a2 2 0 0 1 2-2z" fill="#fff" />
          <path d="M5 5h8" stroke="#000" strokeWidth="2" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
