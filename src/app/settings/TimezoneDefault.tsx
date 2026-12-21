'use client';
import { useEffect, useRef } from 'react';

/** "America/Los_Angeles" -> "Los Angeles · America", so typing a city name finds it. */
export function zoneLabel(zone: string): string {
  const parts = zone.split('/').map((p) => p.replace(/_/g, ' '));
  return parts.length < 2 ? parts[0] : `${parts.at(-1)} · ${parts.slice(0, -1).join(' / ')}`;
}

// Type a city to narrow the list; pre-fills the browser's time zone until the user has saved one.
export function TimezoneDefault({ saved, zones }: { saved: string; zones: string[] }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!saved && ref.current && zones.includes(local)) ref.current.value = local;
  }, [saved, zones]);
  const all = zones.includes('UTC') ? zones : ['UTC', ...zones];
  return (
    <>
      <input
        ref={ref} name="timezone" list="timezones" defaultValue={saved || 'UTC'} required
        placeholder="Type your city" autoComplete="off" spellCheck={false}
        onFocus={(e) => e.currentTarget.select()}
      />
      <datalist id="timezones">
        {all.map((z) => <option key={z} value={z}>{zoneLabel(z)}</option>)}
      </datalist>
    </>
  );
}
