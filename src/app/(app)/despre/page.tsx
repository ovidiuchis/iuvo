import { Logo, SLOGAN } from '@/components/Marca';
import { cereAprobat } from '@/lib/sesiune';

export const metadata = { title: 'Despre · Iuvo' };

// Indicativul prezent al verbului: persoana, forma latină, traducerea.
const PREZENT = [
  ['eu', 'iuvō', 'ajut'],
  ['tu', 'iuvās', 'ajuți'],
  ['el, ea', 'iuvat', 'ajută'],
  ['noi', 'iuvāmus', 'ajutăm'],
  ['voi', 'iuvātis', 'ajutați'],
  ['ei, ele', 'iuvant', 'ajută'],
];

export default async function Despre() {
  await cereAprobat();
  return (
    <article className="despre">
      <header className="despre-cap">
        {/* Sigla, nu numele scris cu fontul paginii (brand/README.md). */}
        <h1 className="cuvant" aria-label="Despre Iuvo">
          <Logo />
        </h1>
        <p className="cuvant-sens">
          În latină: <strong>ajut</strong>.
        </p>
      </header>

      <section className="dictionar" aria-label="Intrarea de dicționar">
        <p className="dictionar-cap">
          <b lang="la">iuvō</b>
          <span lang="la">, iuvāre, iūvī, iūtum</span> <i>vb. tr., conj. I</i>
        </p>
        <ol>
          <li>A ajuta, a sprijini, a veni în ajutorul cuiva.</li>
          <li>A face bine cuiva; a bucura, a desfăta.</li>
        </ol>
        <p className="dictionar-citat">
          <i lang="la">Audentis Fortuna iuvat.</i> „Norocul îi ajută pe cei îndrăzneți.”
          <span className="dictionar-sursa">Vergiliu, Eneida, X, 284</span>
        </p>
        <p className="dictionar-familie">
          <span className="abreviere">Fam.</span> <span lang="la">adiuvāre, adiūtāre</span> → rom. <i>a ajuta</i>,{' '}
          <i>ajutor</i>.
        </p>
      </section>

      <table className="conjugare">
        <caption>Indicativ prezent</caption>
        <tbody>
          {PREZENT.map(([persoana, forma, traducere], i) => (
            <tr key={forma} className={i === 0 ? 'conjugare-eu' : undefined}>
              <th scope="row">{persoana}</th>
              <td lang="la">{forma}</td>
              <td>{traducere}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section>
        <h2>Ce înseamnă cuvântul</h2>
        <p>
          <i lang="la">Iuvo</i> înseamnă „ajut”: persoana întâi singular a verbului <i lang="la">iuvare</i>. Romanii
          îl foloseau pentru a ajuta și a sprijini, dar și pentru a face bine cuiva, a-l bucura. Din aceeași rădăcină
          vine <i lang="la">adiuvare</i>, iar de acolo, prin <i lang="la">adiutare</i>, au ajuns în română „a ajuta”
          și „ajutor”.
        </p>
      </section>

      <section>
        <h2>Cel care ajută</h2>
        <p>
          Cine alege medicina alege să ajute. Nu o singură dată, la început, ci în fiecare zi, cu fiecare om care vine
          cu o întrebare la care nu își poate răspunde singur.
        </p>
        <p>
          Radiologul ajută într-un fel aparte: vede ce nu se vede. Pacientul îl întâlnește rar și de multe ori nu îi
          află numele. Dar de rezultatul scris de el depinde ce urmează: o operație sau o amânare, un tratament sau
          vestea că nu e nevoie de niciunul. Câteva rânduri, citite de alt medic, hotărăsc pasul următor al unui om.
        </p>
        <p>E o muncă de atenție. Cere ochi odihniți și minte limpede, iar ziua are aceleași ore pentru toți.</p>
      </section>

      <section>
        <h2>Ce ne-am propus</h2>
        <p className="despre-teza">Medicul îl ajută pe om. Noi vrem să îl ajutăm pe medic.</p>
        <p>
          Iuvo nu pune diagnostice și nu interpretează imagini. Asta e judecata ta și rămâne a ta. Îți ia însă din
          cale ce te încetinește: textul pe care îl scrii a suta oară, verificările mărunte dinaintea trimiterii,
          căutarea examinării anterioare.
        </p>
        <p>
          Timpul câștigat astfel se întoarce la pacient: într-o imagine privită încă o dată, într-o frază cântărită
          mai bine.
        </p>
      </section>

      <footer className="despre-final">
        <p className="despre-slogan">{SLOGAN}.</p>
        <p className="despre-credit">
          Gândit și făcut de <a href="https://www.ovidiuchis.ro/" target="_blank" rel="noopener noreferrer">
            <strong>Ovidiu Chis</strong>
          </a> și <strong>Andrei Busui</strong>.
        </p>
      </footer>
    </article>
  );
}
