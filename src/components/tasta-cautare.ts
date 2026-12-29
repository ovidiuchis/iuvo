'use client';

import { useEffect, type RefObject } from 'react';

/** Tasta „/” duce la câmpul de căutare, dacă nu scrii deja în alt câmp. */
export function useTastaCautare(camp: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    function laTasta(e: KeyboardEvent) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const tinta = e.target as HTMLElement;
      if (tinta.closest('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      camp.current?.focus();
      camp.current?.select();
    }
    window.addEventListener('keydown', laTasta);
    return () => window.removeEventListener('keydown', laTasta);
  }, [camp]);
}
