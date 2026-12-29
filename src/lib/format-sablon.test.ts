import { describe, expect, it } from 'vitest';
import { analizeazaSablon } from './format-sablon';

// Exemple inventate, în stilul celor din docs/TEMPLATE-FORMAT.md.
describe('rândurile', () => {
  it('recunoaște marcajele doar la început de rând', () => {
    const { randuri, avertismente } = analizeazaSablon(
      ['## Varianta scurta', 'Text obisnuit.', '/ Text alternativ.', '', '? Rand optional', 'Nu ? e optional / nici varianta ## sau sectiune'].join('\n'),
    );
    expect(randuri.map((r) => r.tip)).toEqual(['sectiune', 'text', 'varianta', 'gol', 'optional', 'text']);
    expect(randuri[4].segmente).toEqual([{ tip: 'text', text: 'Rand optional' }]);
    expect(randuri[5].segmente).toEqual([{ tip: 'text', text: 'Nu ? e optional / nici varianta ## sau sectiune' }]);
    expect(avertismente).toEqual([]);
  });

  it('numără rândurile de la 1 și acceptă terminații Windows', () => {
    const { randuri } = analizeazaSablon('Unu\r\n\r\nTrei');
    expect(randuri.map((r) => [r.numar, r.tip])).toEqual([[1, 'text'], [2, 'gol'], [3, 'text']]);
    expect(randuri[0].segmente).toEqual([{ tip: 'text', text: 'Unu' }]);
  });

  it('semnalează varianta fără rând deasupra', () => {
    expect(analizeazaSablon('/ Singura').avertismente).toHaveLength(1);
    expect(analizeazaSablon('Text\n\n/ Dupa rand gol').avertismente).toHaveLength(1);
    expect(analizeazaSablon('Text\n/ Varianta\n/ Alta varianta').avertismente).toEqual([]);
  });
});

describe('golurile', () => {
  it('recunoaște dimensiunile, cu și fără etichetă', () => {
    const { randuri } = analizeazaSablon('Organul are {{d/d/d:Organ test}} mm, leziunea {{d/d}} mm, diametrul {{ d }} mm.');
    expect(randuri[0].segmente.filter((s) => s.tip === 'gol')).toEqual([
      { tip: 'gol', fel: 'dimensiuni', dimensiuni: 3, eticheta: 'Organ test', brut: '{{d/d/d:Organ test}}' },
      { tip: 'gol', fel: 'dimensiuni', dimensiuni: 2, brut: '{{d/d}}' },
      { tip: 'gol', fel: 'dimensiuni', dimensiuni: 1, brut: '{{ d }}' },
    ]);
  });

  it('recunoaște data, textul și valoarea numerică cu nume', () => {
    const { randuri, avertismente } = analizeazaSablon('Comparativ cu {{data}}: {{text}}. Valoare {{nr:Marker}}.');
    expect(randuri[0].segmente.filter((s) => s.tip === 'gol')).toEqual([
      { tip: 'gol', fel: 'data', brut: '{{data}}' },
      { tip: 'gol', fel: 'text', brut: '{{text}}' },
      { tip: 'gol', fel: 'numar', eticheta: 'Marker', brut: '{{nr:Marker}}' },
    ]);
    expect(avertismente).toEqual([]);
  });

  it('lasă marcajele necunoscute ca text și le semnalează', () => {
    const { randuri, avertismente } = analizeazaSablon('A {{ceva}} B {{d/d/d/d}} C {{nr}} D {{=suma(X)}}');
    expect(randuri[0].segmente.filter((s) => s.tip === 'necunoscut').map((s) => s.brut)).toEqual([
      '{{ceva}}', '{{d/d/d/d}}', '{{nr}}', '{{=suma(X)}}',
    ]);
    expect(avertismente).toHaveLength(4);
    expect(avertismente.every((a) => a.rand === 1)).toBe(true);
  });

  it('semnalează acoladele fără pereche', () => {
    expect(analizeazaSablon('Text {{d/d fara inchidere').avertismente).toHaveLength(1);
  });
});

describe('calculele', () => {
  it('recunoaște volum și raport, fără alte formule', () => {
    const { randuri, avertismente } = analizeazaSablon(
      'Organ {{d/d/d:Organ}} mm, volum {{=volum(Organ)}} mL, densitate {{=raport(Marker, volum(Organ))}}. {{nr:Marker}}',
    );
    expect(randuri[0].segmente.filter((s) => s.tip === 'calcul')).toEqual([
      { tip: 'calcul', functie: 'volum', argumente: ['Organ'], brut: '{{=volum(Organ)}}' },
      { tip: 'calcul', functie: 'raport', argumente: ['Marker', 'volum(Organ)'], brut: '{{=raport(Marker, volum(Organ))}}' },
    ]);
    expect(avertismente).toEqual([]);
  });

  it('cere golul cu trei dimensiuni din care se calculează volumul', () => {
    expect(analizeazaSablon('Volum {{=volum(Organ)}} mL.').avertismente).toHaveLength(1);
    expect(analizeazaSablon('{{d/d:Organ}} {{=volum(Organ)}}').avertismente).toHaveLength(1);
    expect(analizeazaSablon('{{d/d/d:organ}} {{=volum(Organ)}}').avertismente).toEqual([]);
  });
});
