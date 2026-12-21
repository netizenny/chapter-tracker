import { expect, test } from 'vitest';
import { zoneLabel } from '@/app/settings/TimezoneDefault';

test('zone labels lead with the city in plain words', () => {
  expect(zoneLabel('America/Los_Angeles')).toBe('Los Angeles · America');
  expect(zoneLabel('America/Argentina/Buenos_Aires')).toBe('Buenos Aires · America / Argentina');
  expect(zoneLabel('UTC')).toBe('UTC');
});
