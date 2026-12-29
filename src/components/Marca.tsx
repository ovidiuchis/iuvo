import Link from 'next/link';

export const SLOGAN = 'În ajutorul celor ce ajută oamenii';

// Formele vin din brand/ și nu se redesenează aici (vezi brand/README.md):
// sigla din iuvo-logo-mono.svg, semnul din iuvo-semn.svg și iuvo-semn-mic.svg.
// Feliile și literele iau culoarea textului, punctul ia --pen (clasa .marca-punct).
const UVO =
  "M26.8 46Q23.6 46 21.75 44.77Q19.9 43.55 19.12 41.22Q18.35 38.9 18.35 35.65V20.6H25.3V33.9Q25.3 35.65 25.5 37.2Q25.7 38.75 26.58 39.62Q27.45 40.5 29.35 40.5Q31.85 40.5 32.98 38.9Q34.1 37.3 34.1 33.75V20.6H41.1V45.4H35.15L34.1 41.9Q33 43.7 31.35 44.85Q29.7 46 26.8 46Z M53.9 45.4 45.05 20.6H52.3L57.8 37.95L63.3 20.6H70.55L61.65 45.4Z M86.05 46Q83.5 46 81.2 45.22Q78.9 44.45 77.08 42.85Q75.25 41.25 74.2 38.8Q73.15 36.35 73.15 33Q73.15 29.6 74.2 27.15Q75.25 24.7 77.08 23.1Q78.9 21.5 81.2 20.72Q83.5 19.95 86.05 19.95Q88.55 19.95 90.85 20.72Q93.15 21.5 94.98 23.1Q96.8 24.7 97.88 27.15Q98.95 29.6 98.95 33Q98.95 36.35 97.88 38.8Q96.8 41.25 94.98 42.85Q93.15 44.45 90.85 45.22Q88.55 46 86.05 46Z M86.05 40.5Q87.6 40.5 88.93 39.77Q90.25 39.05 91.03 37.4Q91.8 35.75 91.8 33Q91.8 30.2 91.03 28.55Q90.25 26.9 88.93 26.17Q87.6 25.45 86.05 25.45Q84.45 25.45 83.15 26.17Q81.85 26.9 81.05 28.55Q80.25 30.2 80.25 33Q80.25 35.75 81.05 37.4Q81.85 39.05 83.15 39.77Q84.45 40.5 86.05 40.5Z";

/** Sigla: semnul ține loc de „i”, urmat de „uvo”. Înălțimea se dă din CSS. */
export function Logo() {
  return (
    <svg className="sigla" viewBox="0 0 111 64" role="img" aria-label="iuvo">
      <g transform="translate(-13.78 2.19) scale(0.7515)">
        <circle className="marca-punct" cx="32" cy="12.5" r="6.5" />
        <rect x="21" y="24.5" width="22" height="9" rx="2.5" />
        <rect x="21" y="36.5" width="22" height="9" rx="2.5" />
        <rect x="21" y="48.5" width="22" height="9" rx="2.5" />
      </g>
      <path transform="translate(7.93 0)" d={UVO} />
    </svg>
  );
}

/** Doar semnul. Sub 32 px se folosește varianta mică, cu felii mai late. */
export function Semn({ mic = false }: { mic?: boolean }) {
  return (
    <svg className="semn" viewBox="0 0 64 64" role="img" aria-label="iuvo">
      {mic ? (
        <>
          <circle className="marca-punct" cx="32" cy="9.5" r="7.5" />
          <rect x="19" y="21" width="26" height="10" rx="3" />
          <rect x="19" y="35.5" width="26" height="10" rx="3" />
          <rect x="19" y="50" width="26" height="10" rx="3" />
        </>
      ) : (
        <>
          <circle className="marca-punct" cx="32" cy="12.5" r="6.5" />
          <rect x="21" y="24.5" width="22" height="9" rx="2.5" />
          <rect x="21" y="36.5" width="22" height="9" rx="2.5" />
          <rect x="21" y="48.5" width="22" height="9" rx="2.5" />
        </>
      )}
    </svg>
  );
}

/**
 * În aplicație, sloganul apare la trecerea cu mouse-ul sau la focus; pe paginile publice e vizibil.
 * În meniu se redau și sigla, și semnul mic: CSS-ul arată semnul doar când meniul e restrâns
 * la pictograme (`.cadru[data-meniu='restrans']`), fiindcă starea se schimbă pe client.
 */
export function Marca({ inAplicatie = false }: { inAplicatie?: boolean }) {
  if (inAplicatie) {
    return (
      <Link href="/redactare" className="marca" aria-describedby="slogan">
        <Logo />
        <Semn />
        <span id="slogan" role="tooltip" className="indiciu">
          {SLOGAN}
        </span>
      </Link>
    );
  }
  return (
    <div className="marca-bloc">
      <p className="marca">
        <Logo />
      </p>
      <p className="secundar">{SLOGAN}</p>
    </div>
  );
}
