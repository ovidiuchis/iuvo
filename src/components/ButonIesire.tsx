'use client';

import { authClient } from '@/lib/auth-client';

export function ButonIesire({ className = 'buton', children }: { className?: string; children?: React.ReactNode }) {
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        // Pe un calculator folosit în comun nu rămâne nimic din ce a scris sau a căutat medicul.
        try {
          for (const depozit of [localStorage, sessionStorage])
            for (const cheie of Object.keys(depozit)) if (cheie.startsWith('iuvo:')) depozit.removeItem(cheie);
        } catch {}
        await authClient.signOut();
        window.location.assign('/autentificare');
      }}
    >
      {children}
      <span className="meniu-text">Ieși din cont</span>
    </button>
  );
}
