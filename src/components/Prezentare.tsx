import type { ReactNode } from 'react';
import Link from 'next/link';
import { Logo, SLOGAN } from '@/components/Marca';

// Pagina publică de la „/”: ce e Iuvo, pentru vizitatorul fără cont.
// Scrie doar ce face aplicația azi; textul din foaia de exemplu e inventat.
// Pagina se explică prin materialul aplicației: o foaie de rezultat cu note pe margine
// și stiloul roșu al reviziei, care corectează și titlul.

// Rândurile foii de exemplu: textul din rezultat și nota de pe margine.
const RANDURI: { text: ReactNode; nume: string; nota: string; optional?: boolean }[] = [
  {
    text: (
      <>
        Structura A are dimensiuni de <mark>12/8</mark> mm, contur <mark>regulat</mark>.
      </>
    ),
    nume: 'Goluri',
    nota: 'Șablonul lasă locurile de completat. Treci din unul în altul cu Tab.',
  },
  {
    text: 'Structura D fara modificari.',
    optional: true,
    nume: 'Rânduri opționale',
    nota: 'Rămân în rezultat doar dacă le păstrezi. Altfel cad singure la finalizare.',
  },
  {
    text: (
      <>
        Structura B masoara <mark>34</mark> mm. <small>anterior 31 mm</small>
      </>
    ),
    nume: 'Examinarea anterioară',
    nota: 'Măsurătorile aceluiași pacient stau alături: valoarea veche lângă cea nouă.',
  },
  {
    text: (
      <>
        Structura C, fara modificari <del>notabile</del> <ins>fata de examinarea anterioara</ins>.
      </>
    ),
    nume: 'Revizia',
    nota: 'Lipești textul medicului coordonator și vezi ce a tăiat și ce a adăugat.',
  },
  {
    text: 'Concluzie: text inventat, scris doar pentru aceasta ilustratie.',
    nume: 'Finalizare',
    nota: 'Textul ajunge în clipboard, gata de lipit în sistemul spitalului. De aici nu se mai rescrie.',
  },
];

const DATE: [string, string][] = [
  [
    'Fiecare cont vede doar ce a scris el',
    'Pacienții, rezultatele și șabloanele unui medic nu apar în contul altuia. Separarea e impusă în baza de date, pe fiecare rând, nu doar în interfață.',
  ],
  [
    'Conturile se aprobă manual',
    'Oricine poate cere un cont, dar nimeni nu intră în aplicație până când administratorul nu îl aprobă.',
  ],
  [
    'Un rezultat finalizat rămâne cum a fost',
    'Textul finalizat nu se rescrie și nu se șterge. Corecturile se păstrează separat, ca revizii.',
  ],
  [
    'Nicio legătură cu sistemul spitalului',
    'Iuvo nu se conectează la sistemele spitalelor. Textul ajunge acolo doar prin copiere, făcută de tine.',
  ],
];

export function Prezentare() {
  return (
    <div className="prez">
      <header className="prez-bara">
        <span className="prez-sigla">
          <Logo />
        </span>
        <nav aria-label="Cont">
          <Link href="/autentificare" className="prez-legatura">
            Intră în cont
          </Link>
          <Link href="/inregistrare" className="prez-buton">
            Cere un cont
          </Link>
        </nav>
      </header>

      <main>
        <section className="prez-inceput">
          <h1 aria-label="Rezultatul radiologic, scris din șabloanele tale.">
            <span aria-hidden="true">
              Rezultatul radiologic, scris <del>de la zero</del> <ins>din șabloanele tale</ins>.
            </span>
          </h1>
          <div className="prez-teza">
            <p className="prez-intro">
              Iuvo e unealta de lucru a medicului radiolog. Scrii rezultatul pornind de la șabloanele tale, îl copiezi
              în sistemul spitalului, apoi adaugi revizia medicului coordonator și vezi ce s-a schimbat.
            </p>
            <div>
              <p className="prez-actiuni">
                <Link href="/inregistrare" className="prez-buton principal">
                  Cere un cont
                </Link>
                <Link href="/autentificare" className="prez-buton">
                  Intră în cont
                </Link>
              </p>
              <p className="prez-nota">Contul nou se aprobă manual, de către administrator.</p>
            </div>
          </div>
        </section>

        <section className="prez-lucru" aria-labelledby="prez-cum">
          <h2 id="prez-cum">Un rezultat, de la șablon la revizie</h2>
          <div className="prez-foaie">
            <p className="prez-foaie-cap">ECOGRAFIE REGIUNE EXEMPLU</p>
            <ol>
              {RANDURI.map((r) => (
                <li key={r.nume}>
                  <p className={r.optional ? 'prez-rand optional' : 'prez-rand'}>{r.text}</p>
                  <p className="prez-margine">
                    <strong>{r.nume}.</strong> {r.nota}
                  </p>
                </li>
              ))}
            </ol>
          </div>
          <p className="prez-legenda">Foaie de exemplu, cu text inventat. În dreapta, ce face Iuvo în acel loc.</p>
        </section>

        <section className="prez-sectiune" aria-labelledby="prez-cine">
          <h2 id="prez-cine">Pentru cine e</h2>
          <div className="prez-proza">
            <p>
              Pentru radiologul care scrie rezultate de CT, IRM, radiografie și ecografie pentru mai mulți medici
              coordonatori, în mai multe spitale, și care tastează, nu dictează.
            </p>
            <p>
              Iuvo ține locul fișierelor Word în care stau azi șabloanele și rezultatele. E personal și nu depinde de
              spital: cuvintele tale, șabloanele tale, tot ce repeți poți schimba singur.
            </p>
          </div>
        </section>

        <section className="prez-limita" aria-labelledby="prez-nu">
          <h2 id="prez-nu">Iuvo nu pune diagnostice și nu interpretează imagini.</h2>
          <p>
            Asamblează text și ține evidența lui. Nu îți propune ce să scrii despre un pacient și nu se uită la nicio
            imagine. Ce vezi, ce scrii și ce semnezi hotărăști tu.
          </p>
        </section>

        <section className="prez-sectiune" aria-labelledby="prez-date">
          <h2 id="prez-date">Cum sunt ținute datele</h2>
          <dl className="prez-date">
            {DATE.map(([titlu, text]) => (
              <div key={titlu}>
                <dt>{titlu}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="prez-sectiune prez-incheiere" aria-label="Despre nume">
          <p className="prez-cuvant">
            <b lang="la">iuvō</b>
            <span lang="la">, iuvāre, iūvī, iūtum</span> <i>vb. tr.</i>
            <span className="prez-sens">A ajuta, a sprijini, a veni în ajutorul cuiva.</span>
          </p>
          <div>
            <p className="prez-slogan">{SLOGAN}.</p>
            <p className="prez-actiuni">
              <Link href="/inregistrare" className="prez-buton principal">
                Cere un cont
              </Link>
            </p>
          </div>
        </section>
      </main>

      <footer className="prez-subsol">
        <p>
          Gândit și făcut de <a href="https://www.ovidiuchis.ro/" target="_blank" rel="noopener noreferrer">
            <strong>Ovidiu Chis</strong>
          </a> și <strong>Andrei Busui</strong>.
        </p>
      </footer>
    </div>
  );
}
