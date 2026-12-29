'use client';

import { useState } from 'react';

/**
 * Cadrul aplicației: meniul din stânga, care se poate restrânge la pictograme, și conținutul.
 * Alegerea se ține într-un cookie, ca pagina să vină de la server deja în starea aleasă.
 */
export function Cadru({
  restransInitial,
  marca,
  meniu,
  children,
}: {
  restransInitial: boolean;
  marca: React.ReactNode;
  meniu: React.ReactNode;
  children: React.ReactNode;
}) {
  const [restrans, setRestrans] = useState(restransInitial);

  function comuta() {
    const nou = !restrans;
    setRestrans(nou);
    document.cookie = `meniu=${nou ? 'restrans' : 'deschis'}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <div className="cadru" data-meniu={restrans ? 'restrans' : undefined}>
      <aside className="meniu">
        {/* Sigla și comutatorul meniului stau pe același rând, sus. */}
        <div className="meniu-cap">
          {marca}
          <button
            type="button"
            className="meniu-actiune meniu-comutator"
            aria-expanded={!restrans}
            aria-label={restrans ? 'Deschide meniul' : 'Restrânge meniul'}
            title={restrans ? undefined : 'Restrânge meniul'}
            onClick={comuta}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={restrans ? 'M4 5h16v14H4zM9 5v14M13 10l2 2-2 2' : 'M4 5h16v14H4zM9 5v14M15 10l-2 2 2 2'} />
            </svg>
            {restrans && (
              <span className="meniu-text" aria-hidden="true">
                Deschide meniul
              </span>
            )}
          </button>
        </div>
        {meniu}
      </aside>
      <main className="continut">{children}</main>
    </div>
  );
}
