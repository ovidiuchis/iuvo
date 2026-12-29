'use client';

import { useEffect, useRef, useState } from 'react';

/** Blocarea cere o confirmare în rând, nu într-o fereastră: al doilea clic sau Enter blochează, Esc renunță. */
export function ButonBlocare({ actiune, nume }: { actiune: () => Promise<void>; nume: string }) {
  const [confirma, setConfirma] = useState(false);
  const butonConfirmare = useRef<HTMLButtonElement>(null);
  const butonInitial = useRef<HTMLButtonElement>(null);
  const aFostDeschis = useRef(false);

  // Focusul urmează acțiunea, ca fluxul să meargă doar din tastatură.
  useEffect(() => {
    if (confirma) butonConfirmare.current?.focus();
    else if (aFostDeschis.current) butonInitial.current?.focus();
    aFostDeschis.current = confirma;
  }, [confirma]);

  if (!confirma) {
    return (
      <button ref={butonInitial} type="button" className="buton mic" onClick={() => setConfirma(true)}>
        Blochează
      </button>
    );
  }
  return (
    <form
      action={actiune}
      className="confirmare"
      onKeyDown={(e) => e.key === 'Escape' && setConfirma(false)}
    >
      <span className="secundar">Sigur?</span>
      <button ref={butonConfirmare} className="buton mic pericol" aria-label={`Blochează contul ${nume}`}>
        Blochează
      </button>
      <button type="button" className="buton mic" onClick={() => setConfirma(false)}>
        Renunță
      </button>
    </form>
  );
}
