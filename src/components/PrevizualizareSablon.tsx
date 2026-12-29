import { analizeazaSablon, type Segment } from '@/lib/format-sablon';

const DESCRIERE_CAMP = { eu: 'numele tău', pacient: 'numele pacientului', dataex: 'data examinării', datain: 'data interpretării', diagnostic: 'diagnosticul de trimitere' };
const DESCRIERE_GOL = { data: 'o dată', text: 'text scurt', numar: 'o valoare', dimensiuni: 'dimensiuni' };

function Gol({ titlu, bucati = 1 }: { titlu: string; bucati?: number }) {
  return (
    <span className="gol-sablon" title={titlu}>
      {Array.from({ length: bucati }, (_, i) => (
        <span key={i}>
          {i > 0 && <span className="gol-bara">/</span>}
          <span className="gol-loc" />
        </span>
      ))}
    </span>
  );
}

function Bucata({ s }: { s: Segment }) {
  if (s.tip === 'text') return <>{s.text}</>;
  if (s.tip === 'necunoscut') return <span className="marcaj-necunoscut">{s.brut}</span>;
  if (s.tip === 'calcul') return <Gol titlu={`Se calculează: ${s.functie}(${s.argumente.join(', ')})`} />;
  if (s.tip === 'camp') {
    return (
      <span className="marcaj-automat" title={`Se completează singur la finalizare: ${DESCRIERE_CAMP[s.nume]}`}>
        {DESCRIERE_CAMP[s.nume]}
      </span>
    );
  }
  if (s.tip === 'masuratoare') {
    return (
      <span className="marcaj-automat" title={`La finalizare se pune măsurătoarea „${s.eticheta}” din tabelul de măsurători`}>
        {s.eticheta}
      </span>
    );
  }
  const eticheta = 'eticheta' in s && s.eticheta ? `, salvat ca „${s.eticheta}”` : '';
  return <Gol titlu={`Gol: ${DESCRIERE_GOL[s.fel]}${eticheta}`} bucati={s.fel === 'dimensiuni' ? s.dimensiuni : 1} />;
}

/** Șablonul așa cum va apărea la redactare, plus avertismentele analizorului. Titlurile de secțiune se văd doar aici. */
export function PrevizualizareSablon({ text }: { text: string }) {
  const { randuri, avertismente } = analizeazaSablon(text);
  return (
    <>
      <div className="text-rezultat previzualizare">
        {text.trim() === '' && <p className="gol">Scrie textul șablonului în stânga; aici vezi cum va apărea la redactare.</p>}
        {randuri.map((r) =>
          r.tip === 'gol' ? (
            <div key={r.numar} className="rand-liber" />
          ) : (
            <p key={r.numar} className={`rand-${r.tip}`}>
              {r.segmente.map((s, i) => (
                <Bucata key={i} s={s} />
              ))}
            </p>
          ),
        )}
      </div>
      {avertismente.length > 0 && (
        <ul className="avertismente" aria-label="De verificat în șablon">
          {avertismente.map((a, i) => (
            <li key={i}>
              Rândul {a.rand}: {a.mesaj}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
