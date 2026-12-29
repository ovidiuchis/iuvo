import { ButonBlocare } from '@/components/ButonBlocare';
import { listeazaConturi } from '@/lib/conturi';
import { cereSuperadmin } from '@/lib/sesiune';
import { seteazaStareaContului } from '../actiuni';

export const metadata = { title: 'Conturi · Iuvo' };

const STARI = { in_asteptare: 'În așteptare', aprobat: 'Aprobat', blocat: 'Blocat' };
const data = new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium', timeZone: 'Europe/Bucharest' });

// „1 cont”, „5 conturi”, „20 de conturi”.
function numar(n: number, unul: string, multe: string) {
  if (n === 1) return `1 ${unul}`;
  const r = n % 100;
  return `${n}${n >= 20 && (r === 0 || r >= 20) ? ' de' : ''} ${multe}`;
}

export default async function Conturi() {
  const admin = await cereSuperadmin();
  const conturi = await listeazaConturi(admin);
  const inAsteptare = conturi.filter((c) => c.stare === 'in_asteptare').length;
  return (
    <>
      <h1>Conturi</h1>
      <p className="secundar subtitlu">
        {numar(conturi.length, 'cont', 'conturi')}
        {inAsteptare > 0 && ` · ${inAsteptare} așteaptă aprobarea`}
      </p>
      <section className="panou">
        <table>
          <thead>
            <tr>
              <th>Nume</th>
              <th>Email</th>
              <th>Înregistrat</th>
              <th>Stare</th>
              <th>
                <span className="ascuns">Acțiuni</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {conturi.map((c) => (
              <tr key={c.id}>
                <td>{c.nume}</td>
                <td>{c.email}</td>
                <td className="num">{data.format(c.creat_la)}</td>
                <td>
                  <span className={`stare stare-${c.stare}`}>{STARI[c.stare]}</span>
                  {c.rol === 'superadmin' && <span className="secundar"> · superadmin</span>}
                </td>
                <td className="actiuni">
                  {c.rol === 'medic' && c.stare !== 'aprobat' && (
                    <form action={seteazaStareaContului.bind(null, c.id, 'aprobat')}>
                      <button className="buton mic">Aprobă</button>
                    </form>
                  )}
                  {c.rol === 'medic' && c.stare !== 'blocat' && (
                    <ButonBlocare actiune={seteazaStareaContului.bind(null, c.id, 'blocat')} nume={c.nume} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
