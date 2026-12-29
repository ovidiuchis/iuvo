// Ce s-a adăugat în aplicație, pe zile; apare în pagina „Despre”. Doar ce vede și folosește medicul,
// spus pe scurt, fără termeni tehnici. O funcționalitate nouă primește un rând la ziua în care a ajuns
// în aplicație; cea mai nouă zi stă prima.

export type ZiDeNoutati = { data: string; puncte: string[] };

export const NOUTATI: ZiDeNoutati[] = [
  {
    data: '2026-12-29',
    puncte: [
      'Conturi cu aprobare: te înregistrezi, iar accesul îl primești după ce contul e aprobat.',
      'Nomenclatoare: spitale, medici coordonatori, regiuni, categorii de patologie, prescurtări și fragmente.',
      'Șabloane cu goluri, rânduri opționale și checklist; fiecare schimbare de text păstrează versiunea veche.',
      'Marcaje care se completează singure la finalizare: {{pacient}}, {{dataex}}, {{datain}}, {{diagnostic}}, {{eu}} și măsurătorile după nume.',
      'Redactare de la tastatură, cu salvare automată, sesiunea zilei și examinarea anterioară a pacientului alături.',
      'Finalizare cu confirmare; o ciornă se poate șterge, un rezultat finalizat nu.',
      'Pagina Rezultate, cu căutare după pacient și filtre; „Fă ca la cazul acesta” pornește un rezultat nou din unul vechi.',
      'Revizia medicului coordonator, lipită în pagina rezultatului, cu diferențele marcate; „Marchează verificat” când nu s-a schimbat nimic.',
      'Statistici pe perioadă, modalitate, spital și medic.',
      'Setări de copiere: font, mărime și spațiere pentru textul lipit în Word sau în sistemul spitalului.',
      'Șablon de export: alegi ce se copiază odată cu rezultatul (pacient, date, diagnostic, titlu) și ce e îngroșat sau cursiv.',
      'Ajutor pe fiecare pagină, cu tasta ?.',
      'Jurnal de acces pentru superadmin: autentificări, încercări eșuate și ce s-a făcut cu rezultatele, păstrat 12 luni.',
      'Temă întunecată, luminoasă sau ca a calculatorului; meniu care se restrânge la pictograme.',
    ],
  },
];

const LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];

/** 2026-12-29 → 29 decembrie 2026. */
export const ziPeLung = (iso: string) => `${Number(iso.slice(8, 10))} ${LUNI[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
