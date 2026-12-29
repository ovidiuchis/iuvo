'use client';

export type Segment<T extends string> = { valoare: T; nume: string; numar?: number };

/** Câteva variante din care e aleasă mereu una: un clic sau o tastă, fără listă derulantă. */
export function Segmente<T extends string>({
  eticheta,
  variante,
  valoare,
  laSchimbare,
}: {
  eticheta: string;
  variante: Segment<T>[];
  valoare: T;
  laSchimbare: (valoare: T) => void;
}) {
  return (
    <div className="segmente" role="group" aria-label={eticheta}>
      {variante.map((v) => (
        <button key={v.valoare} type="button" aria-pressed={v.valoare === valoare} onClick={() => laSchimbare(v.valoare)}>
          {v.nume}
          {v.numar !== undefined && <span className="num">{v.numar}</span>}
        </button>
      ))}
    </div>
  );
}
