import { readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ajutorPentru } from './ajutor';

/** Adresele paginilor din `src/app/(app)`, cu un nume de probă în locul fiecărui parametru. */
function adrese(dir: string, cale = ''): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((f) => {
    if (f.isDirectory()) return adrese(path.join(dir, f.name), `${cale}/${f.name.replace(/^\[.*\]$/, 'ceva')}`);
    return f.name === 'page.tsx' ? [cale || '/'] : [];
  });
}

describe('ajutorul contextual', () => {
  const toate = adrese(path.resolve(import.meta.dirname, '../app/(app)'));

  it('fiecare pagină din aplicație are ajutorul ei', () => {
    expect(toate.length).toBeGreaterThan(10);
    expect(toate.filter((a) => !ajutorPentru(a))).toEqual([]);
  });

  it('pagina unui rezultat, ciorna și editorul de șablon au alt ajutor decât listele lor', () => {
    for (const lista of ['/redactare', '/rezultate', '/sabloane']) {
      expect(ajutorPentru(`${lista}/ceva`)!.pagina).not.toBe(ajutorPentru(lista)!.pagina);
    }
    expect(ajutorPentru('/sabloane/nou')!.pagina).toBe(ajutorPentru('/sabloane/ceva')!.pagina);
  });

  it('la nomenclatoare se deschide singură secțiunea listei pe care ești', () => {
    expect(ajutorPentru('/nomenclatoare/fragmente')!.deschisa).toBe('fragmente');
    expect(ajutorPentru('/nomenclatoare')!.deschisa).toBeNull();
  });

  it('fiecare pagină spune pe scurt ce faci acolo, iar marcajele din texte sunt închise corect', () => {
    for (const a of toate) {
      const { pagina } = ajutorPentru(a)!;
      expect(pagina.peScurt.length).toBeGreaterThanOrEqual(2);
      const texte = [
        ...pagina.peScurt,
        ...(pagina.scurtaturi ?? []).flat(),
        ...pagina.sectiuni.flatMap((s) => [...(s.text ?? []), ...(s.puncte ?? []), ...(s.dupa ?? []), ...(s.tabel?.randuri.flat() ?? [])]),
      ];
      for (const t of texte) {
        expect((t.match(/`/g) ?? []).length % 2, t).toBe(0);
        expect((t.match(/\[\[/g) ?? []).length, t).toBe((t.match(/\]\]/g) ?? []).length);
      }
    }
  });
});
