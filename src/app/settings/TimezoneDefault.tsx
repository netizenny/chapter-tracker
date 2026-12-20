'use client';
import { useEffect, useRef } from 'react';

// Pre-selects the browser's time zone until the user has saved one.
export function TimezoneDefault({ saved, zones }: { saved: string; zones: string[] }) {
  const ref = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!saved && ref.current && zones.includes(local)) ref.current.value = local;
  }, [saved, zones]);
  return (
    <select ref={ref} name="timezone" defaultValue={saved || 'UTC'}>
      {!zones.includes('UTC') && <option value="UTC">UTC</option>}
      {zones.map((z) => <option key={z} value={z}>{z}</option>)}
    </select>
  );
}
