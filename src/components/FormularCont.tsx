'use client';

import { useState } from 'react';
import { authClient } from '@/lib/auth-client';

const MESAJE: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Emailul sau parola nu sunt corecte.',
  INVALID_EMAIL: 'Adresa de email nu este validă.',
  PASSWORD_TOO_SHORT: 'Parola trebuie să aibă cel puțin 10 caractere.',
  PASSWORD_TOO_LONG: 'Parola este prea lungă.',
  USER_ALREADY_EXISTS: 'Există deja un cont cu acest email.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Există deja un cont cu acest email.',
};

export function FormularCont({ mod }: { mod: 'autentificare' | 'inregistrare' }) {
  const [eroare, setEroare] = useState<string | null>(null);
  const [trimite, setTrimite] = useState(false);
  const nou = mod === 'inregistrare';

  async function laTrimitere(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const date = new FormData(e.currentTarget);
    const email = String(date.get('email'));
    const password = String(date.get('parola'));
    // rememberMe: false = cookie de sesiune, care dispare la închiderea browserului.
    setEroare(null);
    setTrimite(true);
    const { error } = nou
      ? await authClient.signUp.email({ name: String(date.get('nume')).trim(), email, password, ...({ rememberMe: false } as object) })
      : await authClient.signIn.email({ email, password, rememberMe: false });
    if (error) {
      setEroare(MESAJE[error.code ?? ''] ?? 'Nu a mers. Încearcă din nou.');
      setTrimite(false);
      return;
    }
    // Navigare completă: serverul decide unde ajunge contul (aplicație sau ecranul de așteptare).
    window.location.assign('/');
  }

  return (
    <form onSubmit={laTrimitere}>
      {nou && (
        <label className="camp">
          <span>Nume</span>
          <input name="nume" required autoComplete="name" autoFocus />
        </label>
      )}
      <label className="camp">
        <span>Email</span>
        <input name="email" type="email" required autoComplete="email" autoFocus={!nou} />
      </label>
      <label className="camp">
        <span>Parolă{nou && ' (cel puțin 10 caractere)'}</span>
        <input
          name="parola"
          type="password"
          required
          minLength={nou ? 10 : undefined}
          autoComplete={nou ? 'new-password' : 'current-password'}
        />
      </label>
      {eroare && (
        <p className="eroare" role="alert">
          {eroare}
        </p>
      )}
      <button className="buton principal" disabled={trimite}>
        {nou ? 'Creează contul' : 'Intră în cont'}
      </button>
    </form>
  );
}
