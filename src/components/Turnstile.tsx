'use client';
import { useEffect, useRef } from 'react';

type Api = {
  render(el: HTMLElement, o: { sitekey: string; theme: 'dark'; callback(token: string): void; 'expired-callback'(): void; 'error-callback'(): void }): string;
  remove(id: string): void;
};
declare global { interface Window { turnstile?: Api } }

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let loading: Promise<void> | undefined;
function load() {
  return (loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SRC;
    s.onload = () => resolve();
    s.onerror = () => { loading = undefined; reject(new Error('Turnstile failed to load')); };
    document.head.append(s);
  }));
}

/** Cloudflare CAPTCHA. A token works once: remount with a new `key` to get another. Both callbacks must be stable. */
export function Turnstile({ onToken, onError }: { onToken: (token: string | null) => void; onError: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id: string | undefined, gone = false;
    load().then(() => {
      if (gone || !box.current) return;
      id = window.turnstile!.render(box.current, {
        sitekey: TURNSTILE_SITE_KEY!, theme: 'dark',
        callback: onToken, 'expired-callback': () => onToken(null), 'error-callback': () => { onToken(null); onError(); },
      });
    }).catch((e) => { console.error(e); if (!gone) onError(); });
    return () => { gone = true; if (id) window.turnstile!.remove(id); };
  }, [onToken, onError]);
  return <div ref={box} />;
}
