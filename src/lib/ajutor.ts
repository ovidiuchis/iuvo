// Ajutorul contextual: ce poți face pe fiecare ecran și cum. Doar text, fără React și fără bază de date.
// Panoul (`src/components/Ajutor.tsx`) alege pagina după adresă. Fiecare afirmație de aici descrie ce face
// efectiv codul; când se schimbă un ecran, se schimbă și intrarea lui.
//
// În texte: `cod` între accente grave apare ca marcaj, [[Tab]] apare ca tastă.

export type SectiuneAjutor = {
  /** Folosit ca să deschidă singură secțiunea care ține de adresa curentă (de exemplu tipul de nomenclator). */
  id?: string;
  titlu: string;
  text?: string[];
  puncte?: string[];
  tabel?: { cap: string[]; randuri: string[][] };
  /** Text de șablon dat ca exemplu, afișat rând cu rând, cu font de lățime fixă. Exemplele sunt inventate. */
  exemplu?: string;
  dupa?: string[];
};

export type PaginaAjutor = {
  titlu: string;
  peScurt: string[];
  scurtaturi?: [string, string][];
  sectiuni: SectiuneAjutor[];
};

const PORNIRE: PaginaAjutor = {
  titlu: 'Rezultat nou',
  peScurt: [
    'Aici pornești un rezultat: scrii pacientul, alegi șablonul, apeși [[Enter]].',
    'Rezultatul preia spitalul și medicul coordonator din sesiunea zilei. Fără sesiune aleasă nu pornește.',
    'Ciornele neterminate apar sus, la „Ciorne deschise”. Un clic te duce înapoi în ele.',
  ],
  scurtaturi: [
    ['[[↑]] [[↓]] în câmpul Pacient', 'alegi din pacienții găsiți'],
    ['[[Enter]] sau [[Tab]] în câmpul Pacient', 'confirmi pacientul'],
    ['[[/]]', 'sari la căutarea șablonului'],
    ['[[↑]] [[↓]] în căutare', 'schimbi șablonul ales'],
    ['[[Enter]] în căutare', 'pornești rezultatul cu șablonul ales'],
    ['[[Esc]] în căutare', 'golești căutarea'],
  ],
  sectiuni: [
    {
      titlu: 'Pacientul',
      puncte: [
        'După două litere apar pacienții din contul tău care se potrivesc.',
        'Dacă numele nu există întocmai, ultima variantă din listă e „Pacient nou”. Se creează când pornești rezultatul.',
        'Anul nașterii e opțional. Îl poți completa și mai târziu, în ciornă.',
      ],
    },
    {
      titlu: 'Șablonul',
      puncte: [
        'Căutarea se uită în titlu, variantă, regiune, modalitate și etichete. Poți scrie mai multe cuvinte.',
        'Modalitatea și regiunea restrâng lista. Cifrele de lângă modalități arată câte șabloane sunt.',
        'Coloana „Ultima folosire” arată când ai pornit ultima oară un rezultat din acel șablon.',
        'Un clic pe rând pornește rezultatul, la fel ca [[Enter]].',
      ],
    },
  ],
};

const CIORNA: PaginaAjutor = {
  titlu: 'Redactare',
  peScurt: [
    'Scrii rezultatul pornind de la textul șablonului. Tot ce scrii se salvează singur.',
    'La sfârșit apeși „Finalizează”. Textul ajunge în clipboard, gata de lipit în sistemul spitalului.',
    'După finalizare textul nu se mai schimbă, iar rezultatul nu se mai poate șterge.',
  ],
  scurtaturi: [
    ['[[Tab]]', 'următorul gol sau rând gri; acceptă sugestia, dacă e una'],
    ['[[Shift]]+[[Tab]]', 'golul sau rândul gri dinainte'],
    ['[[Tab]] pe un rând gri', 'păstrezi rândul'],
    ['[[Del]] pe un rând gri', 'ștergi rândul'],
    ['[[Ctrl]]+[[Spațiu]]', 'inserezi un fragment'],
    ['[[Ctrl]]+[[Shift]]+[[Spațiu]]', 'inserezi o recomandare'],
    ['[[Ctrl]]+[[S]]', 'salvezi acum, fără să aștepți'],
    ['[[Ctrl]]+[[Enter]]', 'ceri finalizarea; a doua apăsare o confirmă'],
    ['[[Esc]]', 'renunți la confirmare sau la sugestie'],
  ],
  sectiuni: [
    {
      titlu: 'Goluri și rânduri gri',
      puncte: [
        'Golurile din șablon apar ca `___`. [[Tab]] îl selectează pe următorul, iar tu scrii peste el.',
        'Rândurile gri și cursive, care încep cu `? `, sunt opționale. [[Tab]] pe rând îl păstrează și îl face text obișnuit. [[Del]] îl șterge.',
        'Un rând gri de care nu te-ai atins nu intră în textul final.',
        'Când nu mai e nimic de completat mai jos, [[Tab]] iese din text spre câmpul următor.',
      ],
    },
    {
      titlu: 'Sugestii din ce ai mai scris',
      puncte: [
        'După trei litere la început de frază, la capăt de rând, apare estompat restul unei fraze cunoscute.',
        '[[Tab]] o acceptă. [[Esc]] o ascunde. Dacă scrii mai departe, dispare singură.',
        'Frazele vin din fragmentele tale de tip „Frază” și din frazele care apar în cel puțin două rezultate finalizate de tine.',
      ],
    },
    {
      titlu: 'Fragmente și recomandări',
      puncte: [
        'Butoanele „+ Fragment” și „+ Recomandare” deschid lista ta. Scrii ca să cauți, [[↑]] [[↓]] alegi, [[Enter]] inserează la cursor, [[Esc]] închide.',
        'Cele folosite mai des stau mai sus.',
        'Le scrii și le schimbi în Nomenclatoare, la Fragmente.',
      ],
    },
    {
      titlu: 'Marcaje care se completează singure',
      text: ['Dacă șablonul le are, apar în text colorate, de exemplu `{{pacient}}`. Rămân așa cât scrii și primesc valoarea la finalizare, din ce e atunci în câmpurile de sus și în tabelul de măsurători.'],
      tabel: {
        cap: ['Marcaj', 'Devine'],
        randuri: [
          ['`{{eu}}`', 'numele tău'],
          ['`{{pacient}}`', 'numele pacientului'],
          ['`{{dataex}}`', 'data examinării, ca 03.02.2026'],
          ['`{{datain}}`', 'data interpretării'],
          ['`{{diagnostic}}`', 'diagnosticul de trimitere'],
          ['`{{m:Ficat}}`', 'măsurătoarea „Ficat” din tabel'],
        ],
      },
      dupa: [
        'Dacă lipsește o valoare, finalizarea se oprește și îți spune ce lipsește. Completezi câmpul sau ștergi marcajul din text.',
        'Le poți scrie și de mână, direct în ciornă.',
      ],
    },
    {
      titlu: 'Măsurători',
      puncte: [
        'În tabelul din dreapta scrii leziunea și valoarea în milimetri: una, două sau trei dimensiuni, de exemplu `12/8/5`. Merg și `x` sau spațiu între ele, și virgula la zecimale.',
        '[[Enter]] salvează rândul. Golești valoarea și apeși [[Enter]] ca să-l ștergi.',
        'Coloana „Anterior” arată valoarea cu aceeași etichetă de la o examinare anterioară a pacientului, dacă există.',
        'Ultima coloană compară aritmetic cele două valori: nou, egal, crescut, scăzut. Nu interpretează nimic.',
        'Un marcaj `{{m:Ficat}}` în text face să apară rândul „Ficat”, de completat.',
      ],
    },
    {
      titlu: 'Checklist și examinarea anterioară',
      puncte: [
        'Checklist-ul vine din șablon. Bifezi ce ai urmărit; „Bifează tot” le bifează pe toate. Bifele nu opresc finalizarea.',
        'Sub el vezi ultimul paragraf al examinării anterioare a pacientului din contul tău. „Deschide alături” arată tot textul ei lângă ce scrii.',
      ],
    },
    {
      titlu: 'Salvarea',
      puncte: [
        'Ciorna se salvează la două secunde după ultima modificare. Sus, lângă butoane, vezi starea și ora ultimei salvări.',
        'Dacă pică legătura, textul rămâne păstrat pe acest calculator și se reîncearcă la următoarea modificare.',
        'Pacientul, anul nașterii, datele și diagnosticul se pot schimba cât rezultatul e ciornă. Categoria de patologie, de sub text, e opțională.',
      ],
    },
    {
      titlu: 'Finalizarea și ștergerea',
      puncte: [
        '„Finalizează” cere o confirmare pe rândul de sub titlu. După confirmare ajungi la pagina rezultatului, în Rezultate.',
        'Ce se copiază hotărăște șablonul de export din Setări: implicit pacientul, datele, diagnosticul de trimitere, titlul examinării și textul. Tot acolo alegi fontul și mărimea.',
        '„Șterge ciorna” șterge definitiv textul și măsurătorile ei. Merge doar cât rezultatul e ciornă. Pacientul rămâne.',
      ],
    },
  ],
};

const SESIUNE: PaginaAjutor = {
  titlu: 'Sesiunea zilei',
  peScurt: [
    'Alegi spitalul în care lucrezi azi și medicul coordonator pentru care scrii.',
    'Rămân valabile până le schimbi. Fiecare rezultat nou le preia.',
  ],
  scurtaturi: [
    ['[[↑]] [[↓]]', 'schimbi varianta din listă'],
    ['[[Tab]]', 'treci la lista următoare'],
    ['[[Enter]]', 'salvezi sesiunea'],
  ],
  sectiuni: [
    {
      titlu: 'De unde vin listele',
      text: ['Spitalele și medicii coordonatori se adaugă în Nomenclatoare. Ai nevoie de cel puțin câte unul ca să alegi sesiunea.'],
    },
    {
      titlu: 'Cardul din meniu',
      text: ['Sub paginile principale vezi spitalul, medicul și câte rezultate ai azi. Cu meniul restrâns rămâne pictograma, cu numărul de azi. Un clic pe ea te aduce aici.'],
    },
  ],
};

const REZULTATE: PaginaAjutor = {
  titlu: 'Rezultate',
  peScurt: [
    'Toate rezultatele tale, cu cele mai recente primele.',
    'Cauți după numele pacientului și filtrezi. Lista se schimbă pe loc, fără buton.',
    'O ciornă se redeschide în Redactare. Un rezultat încheiat se deschide în pagina lui.',
  ],
  scurtaturi: [
    ['[[/]]', 'sari la căutare'],
    ['[[Enter]] în căutare', 'deschizi primul rezultat din listă'],
    ['[[↓]] din căutare', 'intri în listă'],
    ['[[↑]] [[↓]] în listă', 'treci de la un rând la altul'],
    ['[[Esc]] în căutare', 'golești căutarea'],
  ],
  sectiuni: [
    {
      titlu: 'Filtrele',
      puncte: [
        'Modalitate și stare: ciorne, finalizate, verificate.',
        'Perioada se aplică pe data interpretării.',
        'Spitalul, medicul coordonator și categoria de patologie apar ca filtre dacă ai astfel de rânduri în Nomenclatoare.',
        '„Fără revizie” lasă doar rezultatele la care nu ai adăugat încă textul medicului coordonator.',
        'Filtrele alese stau în adresa paginii, deci se păstrează la reîncărcare. „Șterge filtrele” le scoate pe toate.',
      ],
    },
    {
      titlu: 'Lista',
      puncte: [
        'Vin câte 50 de rânduri. Următoarele se încarcă singure când ajungi la capăt.',
        'Datele au anul scurt, ca să încapă. Data întreagă apare când ții mouse-ul pe ea.',
        'În coloana „Stare”, „revizie” arată că rezultatul are textul medicului coordonator.',
      ],
    },
    {
      titlu: 'Revizia medicului coordonator',
      puncte: [
        'La un rezultat încheiat fără revizie, pe rând apare „Adaugă revizia”. Te duce în pagina rezultatului, cu câmpul de revizie deja deschis.',
        'Din tastatură ajungi la el cu [[Tab]], de pe numele pacientului.',
        'Bifează „Fără revizie” ca să vezi doar ce mai ai de completat.',
      ],
    },
  ],
};

const FISA: PaginaAjutor = {
  titlu: 'Pagina unui rezultat',
  peScurt: [
    'Un rezultat încheiat: îl citești, îl copiezi din nou sau îl iei ca model pentru alt pacient.',
    'Textul finalizat nu se mai schimbă.',
  ],
  scurtaturi: [
    ['[[Ctrl]]+[[Enter]] în câmpul de revizie', 'salvezi revizia'],
    ['[[Esc]]', 'renunți la revizie sau închizi „Fă ca la cazul acesta”'],
  ],
  sectiuni: [
    {
      titlu: 'Copiază',
      text: [
        'Pune în clipboard rezultatul compus după șablonul de export din Setări: implicit pacientul, datele, diagnosticul de trimitere, titlul examinării și textul. Dacă browserul nu lasă copierea, selectezi textul și îl copiezi de mână.',
        'Șablonul, fontul și mărimea le alegi în Setări. Textul rezultatului rămâne cel finalizat, oricum ar arăta șablonul.',
      ],
    },
    {
      titlu: 'Fă ca la cazul acesta',
      puncte: [
        'Scrii pacientul nou și pornești o ciornă cu același text, în sesiunea zilei.',
        'Datele pacientului de aici nu se copiază.',
        'Dacă rezultatul a fost scris cu marcaje care se completează singure, ciorna nouă le are tot ca marcaje, nu cu numele și măsurătorile de aici.',
      ],
    },
    {
      titlu: 'Adaugi revizia medicului coordonator',
      puncte: [
        '„Adaugă revizia” deschide, în locul textului, un câmp mare. Lipești acolo textul așa cum l-a lăsat medicul coordonator.',
        '„Salvează revizia” sau [[Ctrl]]+[[Enter]]. „Renunță” sau [[Esc]] închide câmpul fără să salveze.',
        'Rezultatul tău rămâne neschimbat. Revizia se păstrează alături de el.',
        'Poți lipi textul cu titlu cu tot. Titlul examinării nu se socotește diferență.',
        'Dacă rezultatul are deja o revizie, butonul se numește „Altă revizie” și adaugă încă una.',
      ],
    },
    {
      titlu: 'Citești revizia',
      puncte: [
        'Deasupra textului alegi ce vezi: rezultatul tău sau revizia.',
        'În dreapta vezi ce s-a schimbat: ce a fost adăugat, tăiat sau modificat.',
        'Dacă sunt mai multe revizii, o alegi după număr.',
      ],
    },
    {
      titlu: 'Ce mai vezi în dreapta',
      text: ['Datele examinării, măsurătorile cu valoarea anterioară și notița, dacă există.'],
    },
  ],
};

const SABLOANE: PaginaAjutor = {
  titlu: 'Șabloane',
  peScurt: [
    'Textele tale de pornire, câte unul pentru fiecare tip de examinare.',
    'Cauți și filtrezi pe loc. Un clic pe titlu deschide șablonul. „Șablon nou” începe unul.',
  ],
  scurtaturi: [
    ['[[/]]', 'sari la căutare'],
    ['[[Enter]] în căutare', 'deschizi primul șablon din listă'],
    ['[[↓]] din căutare', 'intri în listă'],
    ['[[↑]] [[↓]] în listă', 'treci de la un rând la altul'],
    ['[[Esc]] în căutare', 'golești căutarea'],
  ],
  sectiuni: [
    {
      titlu: 'Filtrele',
      puncte: [
        'Căutarea se uită în titlu, variantă, regiune, modalitate și etichete.',
        'Cifrele de lângă modalități arată câte șabloane are fiecare.',
        '„Și arhivatele” apare doar dacă ai șabloane arhivate și le aduce în listă.',
        'Titlurile lungi sunt scurtate. Titlul întreg apare când ții mouse-ul pe el.',
      ],
    },
  ],
};

const EDITOR_SABLON: PaginaAjutor = {
  titlu: 'Scrierea unui șablon',
  peScurt: [
    'Un șablon e text simplu, pe rânduri, cu câteva marcaje. Îl scrii în stânga; în dreapta vezi cum apare la redactare.',
    'Textul obișnuit e varianta „fără modificări”. Marcajele spun ce e opțional, ce e de completat și ce se completează singur.',
    '„Salvează șablonul” sau [[Ctrl]]+[[S]]. Rezultatele deja scrise nu se schimbă.',
  ],
  scurtaturi: [
    ['[[Ctrl]]+[[S]]', 'salvezi șablonul'],
    ['[[Enter]] într-un punct de checklist', 'adaugi punctul următor'],
  ],
  sectiuni: [
    {
      titlu: 'Datele de sus',
      puncte: [
        'Titlul examinării devine titlul rezultatului și primul rând din ce se copiază.',
        'Varianta deosebește două șabloane cu același titlu, de exemplu „scurt” și „lung”.',
        'La regiune primești sugestii din Nomenclatoare, pentru modalitatea aleasă. O regiune nouă scrisă aici se adaugă singură acolo.',
        'Etichetele se despart prin virgulă. Ajută la căutare.',
      ],
    },
    {
      titlu: 'Începutul de rând',
      tabel: {
        cap: ['Rândul începe cu', 'Înseamnă', 'La redactare'],
        randuri: [
          ['(nimic)', 'text obișnuit', 'text normal, pe care îl poți schimba'],
          ['`? `', 'rând opțional', 'gri și cursiv; [[Tab]] îl păstrează, [[Del]] îl șterge; neatins, nu intră în rezultat'],
          ['`/ `', 'variantă a rândului de deasupra', 'text normal, sub rândul de deasupra; îl ștergi pe cel care nu se aplică'],
          ['`## `', 'titlu de secțiune', 'se vede doar aici, ca să-ți ordonezi șablonul; nu ajunge în rezultat'],
        ],
      },
      exemplu: 'Ficat cu dimensiuni normale, omogen.\n/ Ficat cu dimensiuni crescute.\n\n? Colecist absent chirurgical.\n\n## Concluzie\nConcluzie: fara modificari.',
      dupa: ['După semn urmează un spațiu. Un rând gol desparte paragrafele.'],
    },
    {
      titlu: 'Goluri de completat',
      text: ['Se scriu între acolade duble, oriunde în rând. La redactare apar ca liniuțe, iar [[Tab]] sare de la unul la altul.'],
      tabel: {
        cap: ['Marcaj', 'Pentru', 'La redactare'],
        randuri: [
          ['`{{d}}`', 'o dimensiune', '`___`'],
          ['`{{d/d}}`', 'două dimensiuni', '`___/___`'],
          ['`{{d/d/d}}`', 'trei dimensiuni', '`___/___/___`'],
          ['`{{data}}`', 'o dată', '`___`'],
          ['`{{text}}`', 'text scurt', '`___`'],
          ['`{{nr:PSA}}`', 'o valoare cu nume', '`___`'],
        ],
      },
      exemplu: 'Nodul de {{d/d}} mm in segmentul {{text}}.\nComparativ cu examinarea din {{data}}.',
      dupa: [
        'Poți pune o etichetă după două puncte, de exemplu `{{d/d/d:Hipofiza}}`. Deocamdată eticheta se vede doar în previzualizare. Golul nu completează încă tabelul de măsurători.',
        'Dacă vrei ca o valoare din tabelul de măsurători să ajungă în text, folosește `{{m:Eticheta}}`, descris mai jos.',
      ],
    },
    {
      titlu: 'Câmpuri care se completează singure',
      text: ['Le scrii în șablon, iar la redactare rămân marcaje colorate. Valoarea li se pune la finalizare, din datele rezultatului de atunci.'],
      tabel: {
        cap: ['Marcaj', 'Se înlocuiește cu', 'Exemplu'],
        randuri: [
          ['`{{eu}}`', 'numele tău, al contului', 'Dr. Ana Exemplu'],
          ['`{{pacient}}`', 'numele pacientului', 'Popescu Ion'],
          ['`{{dataex}}`', 'data examinării', '01.02.2026'],
          ['`{{datain}}`', 'data interpretării', '03.02.2026'],
          ['`{{diagnostic}}`', 'diagnosticul de trimitere', 'Cefalee'],
        ],
      },
      exemplu: 'Pacient: {{pacient}}, examinat la {{dataex}}.\nTrimis pentru: {{diagnostic}}.\n\nMedic: {{eu}}',
      dupa: [
        'Dacă la finalizare o valoare lipsește, de exemplu diagnosticul nu e completat, finalizarea se oprește și spune ce lipsește.',
        'Un marcaj pus pe un rând opțional (`? `) rămas neatins nu cere nimic: rândul oricum nu intră în rezultat.',
        'Dacă șablonul are `{{pacient}}`, numele pacientului ajunge în textul copiat.',
      ],
    },
    {
      titlu: 'Măsurători în text',
      text: ['`{{m:Eticheta}}` aduce în text o valoare din tabelul de măsurători, după numele ei.'],
      exemplu: 'Ficat cu diametrul cranio-caudal de {{m:Ficat}} mm.\nSplina de {{m:Splina}} mm.',
      puncte: [
        'La redactare, în tabelul de măsurători apar singure rândurile „Ficat” și „Splina”, de completat.',
        'Scrii `152` la Ficat. La finalizare rândul devine „Ficat cu diametrul cranio-caudal de 152 mm.”',
        'Merg și două sau trei dimensiuni: `12/8/5`.',
        'Eticheta e și cea după care valoarea se compară cu examinarea anterioară a pacientului. Majusculele nu contează.',
        'Dacă o măsurătoare cerută nu are valoare, finalizarea se oprește și spune care.',
      ],
    },
    {
      titlu: 'Calcule',
      text: [
        'Marcajele `{{=volum(Prostata)}}` și `{{=raport(PSA, volum(Prostata))}}` sunt recunoscute, dar calculul nu se face încă. La redactare apar ca un gol obișnuit, pe care îl completezi de mână.',
      ],
    },
    {
      titlu: 'Marcaj scris greșit',
      text: ['Un marcaj necunoscut între acolade rămâne în text așa cum l-ai scris. Îl vezi semnalat sub previzualizare, cu numărul rândului. Salvarea nu e oprită.'],
    },
    {
      titlu: 'Checklist',
      puncte: [
        'În dreapta, fila „Checklist”. „Adaugă punct” pune un punct nou; „Sus” și „Jos” îl mută; „Elimină” îl scoate.',
        'La redactare punctele apar ca listă de bifat. Nu intră în textul rezultatului.',
        'Pune aici ce vrei să nu uiți să urmărești, nu fraze de rezultat.',
      ],
    },
    {
      titlu: 'Versiuni și arhivare',
      puncte: [
        'Se face o versiune nouă doar când schimbi textul sau checklist-ul. Titlul sau etichetele nu schimbă versiunea.',
        'Ciornele și rezultatele deja pornite își păstrează textul. Doar rezultatele noi pleacă de la versiunea nouă.',
        '„Arhivează” scoate șablonul din liste fără să-l șteargă. „Readu în listă” îl aduce înapoi.',
        'Dacă închizi fila cu modificări nesalvate, browserul te întreabă întâi.',
      ],
    },
  ],
};

const NOMENCLATOARE: PaginaAjutor = {
  titlu: 'Nomenclatoare',
  peScurt: [
    'Listele pe care se sprijină restul aplicației. Filele de sus trec de la una la alta.',
    'Rândul de sus adaugă. Un rând existent îl schimbi pe loc; apare „Salvează”.',
    'Ce nu mai folosești arhivezi, nu ștergi. „Și arhivatele” le arată din nou.',
  ],
  scurtaturi: [
    ['[[/]]', 'sari la căutare'],
    ['[[Esc]] în căutare', 'golești căutarea'],
    ['[[Enter]] într-un rând', 'adaugi sau salvezi rândul'],
  ],
  sectiuni: [
    {
      id: 'spitale',
      titlu: 'Spitale',
      text: ['Locurile în care lucrezi. Alegi unul la sesiunea zilei, iar rezultatele scrise atunci îl poartă. Apoi poți filtra după el în Rezultate și în Statistici.'],
    },
    {
      id: 'medici',
      titlu: 'Medici coordonatori',
      text: ['Medicii pentru care scrii. Alegi unul la sesiunea zilei. Apare la fiecare rezultat și e filtru în Rezultate și în Statistici.'],
    },
    {
      id: 'regiuni',
      titlu: 'Regiuni',
      text: ['Regiunile anatomice, pe modalitate. Apar ca sugestii când scrii un șablon și ca filtru în listele de șabloane. O regiune nouă scrisă la un șablon se adaugă singură aici.'],
    },
    {
      id: 'categorii',
      titlu: 'Categorii de patologie',
      text: ['Cu ele îți etichetezi rezultatele, dacă vrei. Alegi categoria la redactare, sub text. Apoi e filtru în Rezultate și grupare în Statistici.'],
    },
    {
      id: 'prescurtari',
      titlu: 'Prescurtări',
      puncte: [
        'Fiecare are forma scurtă, forma lungă și ce se face cu ea: „Se extinde” sau „Se tolerează”.',
        'Deocamdată lista doar se păstrează. Verificarea textului, care o va folosi, nu e făcută încă.',
        'Prescurtările se șterg de tot, nu se arhivează.',
      ],
    },
    {
      id: 'fragmente',
      titlu: 'Fragmente',
      puncte: [
        'Texte pe care le scrii des. Sunt de două tipuri: „Frază” și „Recomandare”.',
        'O frază apare la redactare ca sugestie estompată, după primele trei litere de la început de frază. [[Tab]] o acceptă.',
        'Frazele sunt și în lista „+ Fragment” ([[Ctrl]]+[[Spațiu]]). Recomandările sunt în lista „+ Recomandare” ([[Ctrl]]+[[Shift]]+[[Spațiu]]).',
        'Cele folosite mai des urcă în listă.',
        'Câmpul crește cât textul. [[Enter]] salvează, nu rupe rândul.',
      ],
    },
  ],
};

const STATISTICI: PaginaAjutor = {
  titlu: 'Statistici',
  peScurt: [
    'Câte rezultate ai scris și câte au fost schimbate la revizie. Aici se numără; concluziile le tragi tu.',
    'Orice filtru recalculează pagina pe loc.',
  ],
  sectiuni: [
    {
      titlu: 'Ce se numără',
      puncte: [
        'Rezultatele finalizate sau verificate. Ciornele nu se numără; apar separat, ca număr.',
        '„Revizuit”: are o revizie sau a fost marcat verificat fără modificări.',
        '„Cu diferențe”: ultima lui revizie are cel puțin o diferență. Procentul e din toate rezultatele.',
        '„Diferențe”: câte schimbări sunt în total în ultimele revizii.',
      ],
    },
    {
      titlu: 'Perioada și filtrele',
      puncte: [
        'Perioada se aplică pe data interpretării. La deschidere e aleasă „Anul”.',
        'Două date scrise de mână au întâietate față de perioadele gata făcute.',
        'Poți restrânge după modalitate, spital și medic coordonator. „Șterge filtrele” revine la început.',
      ],
    },
    {
      titlu: 'Tabelul pe grupe',
      puncte: [
        'Aceleași numere, împărțite după modalitate, spital, medic coordonator, categorie sau tip de examinare.',
        'La primele trei, un clic pe numele unui rând îl pune ca filtru pentru toată pagina.',
        'În bară, partea colorată arată rezultatele cu diferențe.',
      ],
    },
    {
      titlu: 'Graficul și etichetele',
      puncte: [
        'Graficul arată rezultatele pe zile, luni sau ani, după cât de lungă e perioada. Ține mouse-ul pe o coloană ca să vezi numerele.',
        '„Diferențe pe etichetă” împarte diferențele din revizii în adăugate, tăiate și modificate.',
      ],
    },
  ],
};

const SETARI: PaginaAjutor = {
  titlu: 'Setări',
  peScurt: [
    'Aici alegi ce se copiază dintr-un rezultat și cum arată când îl lipești în Word sau în sistemul spitalului.',
    'Fiecare alegere se salvează pe loc, pentru contul tău. În dreapta, sub șablon, vezi imediat cum arată, cu date inventate.',
    'Setările se folosesc la finalizare și la „Copiază” din pagina unui rezultat.',
  ],
  sectiuni: [
    {
      titlu: 'Șablonul de export',
      text: [
        'E textul care ajunge în clipboard la finalizare și la „Copiază”. Marcajele se înlocuiesc cu datele rezultatului; orice alt text scris de tine se copiază întocmai.',
        'Se salvează singur, la scurt timp după ce te oprești din scris. Textul finalizat al rezultatului nu se schimbă: șablonul hotărăște doar ce se copiază în jurul lui.',
      ],
      tabel: {
        cap: ['Marcaj', 'Ce pune'],
        randuri: [
          ['`{{pacient}}`', 'numele pacientului'],
          ['`{{dataex}}`', 'data examinării, zz.ll.aaaa'],
          ['`{{datain}}`', 'data interpretării, zz.ll.aaaa'],
          ['`{{diagnostic}}`', 'diagnosticul de trimitere'],
          ['`{{sablon}}`', 'titlul examinării'],
          ['`{{rezultat}}`', 'textul rezultatului, pe toate rândurile lui'],
          ['`{{eu}}`', 'numele tău'],
          ['`{{spital}}`', 'spitalul rezultatului'],
          ['`{{medic}}`', 'medicul coordonator'],
        ],
      },
      exemplu: '**{{pacient}}**\n{{dataex}}/{{datain}}\n\nDg de trimitere: {{diagnostic}}\n\n**{{sablon}}**\n\n{{rezultat}}',
      dupa: [
        'Un clic pe un marcaj din lista de sub câmp îl scrie la cursor.',
        'Un rând ale cărui marcaje sunt toate goale nu se copiază. De exemplu, fără diagnostic de trimitere, rândul „Dg de trimitere” lipsește, iar rândul liber de lângă el nu rămâne dublat.',
        'Un marcaj necunoscut sau scris pe jumătate e semnalat sub câmp, iar șablonul nu se salvează: până îl corectezi, se folosește cel de dinainte.',
        'Fără `{{rezultat}}` apare un avertisment, fiindcă textul rezultatului nu s-ar mai copia. Șablonul se salvează totuși.',
        '„Revino la șablonul implicit” pune la loc șablonul de pornire.',
      ],
    },
    {
      titlu: 'Îngroșat și cursiv',
      puncte: [
        '`**text**` iese îngroșat, `_text_` iese cursiv. Le pui în jurul unui marcaj sau al unui text de pe același rând: `**{{sablon}}**`, `**Dg de trimitere: {{diagnostic}}**`.',
        'În câmpul șablonului, [[Ctrl]]+[[B]] și [[Ctrl]]+[[I]] pun semnele în jurul selecției.',
        'Semnele nu ajung în textul copiat. Îngroșarea se vede acolo unde se poate lipi text formatat (Word, de exemplu); un câmp care primește doar text ia rândurile fără ea.',
        'Semnele se citesc doar din șablon. Un `**` sau un `_` din textul rezultatului rămâne ce e.',
      ],
    },
    {
      titlu: 'Fontul',
      puncte: [
        '„Fără formatare” nu impune niciun font: la lipire, textul ia fontul și mărimea documentului în care ajunge.',
        'Dacă șablonul nu are îngroșări sau cursive, cu „Fără formatare” se copiază doar text. Dacă are, se copiază și varianta formatată, tot fără font: rămân îngroșările, iar fontul e al documentului.',
        'Dacă alegi un font, textul se copiază cu acel aspect. Un câmp care primește doar text îl ia tot fără formatare.',
      ],
    },
    {
      titlu: 'Mărimea și spațierea',
      puncte: [
        'Mărimea e în puncte, de la 9 la 14. Spațierea între rânduri: la un rând, 1,15 sau 1,5.',
        'Amândouă se aplică doar când ai ales un font.',
        'Titlul examinării îngroșat nu mai e o bifă: îl scrii `**{{sablon}}**` în șablon. Dacă aveai bifa pusă și un font ales, șablonul tău îl are deja așa.',
      ],
    },
    {
      titlu: 'Proba',
      text: ['„Copiază exemplul” pune în clipboard exemplul inventat din dreapta, cu șablonul și setările alese. Lipește-l în Word sau în sistemul spitalului ca să vezi cum ajunge.'],
    },
  ],
};

const CONTURI: PaginaAjutor = {
  titlu: 'Conturi',
  peScurt: [
    'Pagina superadminului: cine are cont și în ce stare e.',
    'Un cont nou stă „În așteptare” până îl aprobi. Până atunci nu poate folosi aplicația.',
  ],
  sectiuni: [
    {
      titlu: 'Aprobă și blochează',
      puncte: [
        '„Aprobă” dă acces unui cont în așteptare sau blocat.',
        '„Blochează” îi ia accesul. Datele lui rămân neatinse și le regăsește dacă îl aprobi din nou.',
        'Butoanele apar doar la conturile de medic, nu și la superadmin.',
      ],
    },
    {
      titlu: 'Ce nu vezi de aici',
      text: ['Rezultatele, pacienții și șabloanele fiecărui cont sunt doar ale lui. Aici vezi doar numele, adresa de email, data înregistrării și starea.'],
    },
  ],
};

const JURNAL: PaginaAjutor = {
  titlu: 'Jurnal',
  peScurt: [
    'Pagina superadminului: cine a intrat în aplicație, de unde, și ce s-a făcut cu rezultatele, în toate conturile.',
    'Cele mai noi intrări sunt sus. Rândul de sub titlu spune câte autentificări au eșuat în ultimele 24 de ore.',
  ],
  sectiuni: [
    {
      titlu: 'Ce se scrie în jurnal',
      puncte: [
        'Autentificările reușite și eșuate și ieșirile din cont, cu adresa IP și browserul.',
        'Finalizarea, deschiderea și copierea unui rezultat, marcarea ca verificat, adăugarea unei revizii, ștergerea unei ciorne.',
        'Aprobarea și blocarea conturilor.',
      ],
    },
    {
      titlu: 'Filtrele',
      puncte: [
        '„Eșuate” arată doar parolele greșite. Multe la rând, de la aceeași adresă sau pe același cont, înseamnă că cineva încearcă parole.',
        'Un clic pe o adresă IP din listă arată doar intrările de la ea. În câmpul „Adresa IP” poți scrie și doar începutul.',
        '„Email necunoscut” arată încercările cu o adresă de email care nu are cont. Emailul încercat nu se păstrează.',
      ],
    },
    {
      titlu: 'Ce nu vezi de aici',
      text: [
        'Jurnalul ține doar identificatori. Un rezultat apare ca un cod scurt: vezi că a fost deschis și când, nu al cui pacient e și nici ce scrie în el.',
        'Intrările mai vechi de 12 luni se șterg singure. Altfel nu se pot șterge și nu se pot modifica.',
      ],
    },
  ],
};

const DESPRE: PaginaAjutor = {
  titlu: 'Despre iuvo',
  peScurt: ['De unde vine numele și cine a făcut aplicația.', 'Spre final, „Ce s-a adăugat”: funcționalitățile noi, pe zile, cu cea mai nouă zi prima.', 'Ajutorul pentru fiecare ecran îl găsești pe ecranul respectiv, tot aici.'],
  sectiuni: [],
};

/** Valabil pe orice ecran; apare ultimul în panou. */
export const PESTE_TOT: SectiuneAjutor = {
  titlu: 'Peste tot în aplicație',
  puncte: [
    '[[?]] deschide și închide acest ajutor, când nu scrii într-un câmp. [[Esc]] îl închide. Se schimbă singur după pagina pe care ești.',
    'Butonul de lângă siglă restrânge meniul la pictograme, ca să ai mai mult loc.',
    'Jos în meniu, în caseta cu numele tău, alegi tema (ca sistemul, întunecată sau luminoasă) și ieși din cont.',
    'În liste, [[/]] duce la căutare.',
  ],
};

/** Ordinea contează: adresele mai lungi stau înaintea celor pe care le încep. */
const RUTE: [RegExp, PaginaAjutor][] = [
  [/^\/redactare\/[^/]+/, CIORNA],
  [/^\/redactare/, PORNIRE],
  [/^\/sesiune/, SESIUNE],
  [/^\/rezultate\/[^/]+/, FISA],
  [/^\/rezultate/, REZULTATE],
  [/^\/sabloane\/[^/]+/, EDITOR_SABLON],
  [/^\/sabloane/, SABLOANE],
  [/^\/nomenclatoare/, NOMENCLATOARE],
  [/^\/statistici/, STATISTICI],
  [/^\/setari/, SETARI],
  [/^\/conturi/, CONTURI],
  [/^\/jurnal/, JURNAL],
  [/^\/despre/, DESPRE],
];

/** Pagina de ajutor a unei adrese și, dacă e cazul, secțiunea care se deschide singură. */
export function ajutorPentru(cale: string): { pagina: PaginaAjutor; deschisa: string | null } | null {
  const pagina = RUTE.find(([tipar]) => tipar.test(cale))?.[1];
  if (!pagina) return null;
  const ultim = cale.split('/').filter(Boolean).pop() ?? '';
  return { pagina, deschisa: pagina.sectiuni.find((s) => s.id === ultim)?.id ?? null };
}
