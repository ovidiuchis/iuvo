import { describe, expect, it } from 'vitest';
import { NOUTATI, ziPeLung } from './noutati';

describe('noutățile din pagina Despre', () => {
  it('zilele sunt date valide, fiecare o singură dată, cea mai nouă prima', () => {
    const zile = NOUTATI.map((z) => z.data);
    for (const z of zile) expect(z, z).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const z of zile) expect(Number.isNaN(Date.parse(z)), z).toBe(false);
    expect(zile).toEqual([...new Set(zile)].sort().reverse());
  });

  it('fiecare zi are măcar un punct, iar numele aplicației e scris cu literă mică', () => {
    for (const z of NOUTATI) {
      expect(z.puncte.length, z.data).toBeGreaterThan(0);
      for (const p of z.puncte) expect(p).not.toMatch(/Iuvo/);
    }
  });

  it('data se scrie pe lung, în română', () => {
    expect(ziPeLung('2026-12-29')).toBe('29 decembrie 2026');
    expect(ziPeLung('2027-01-05')).toBe('5 ianuarie 2027');
  });
});
