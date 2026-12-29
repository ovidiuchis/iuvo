-- 001: autentificare cu Better Auth, mapată pe tabelul utilizatori.
--
-- Biblioteca de autentificare trebuie să găsească un cont după email și o sesiune după token
-- ÎNAINTE să existe un utilizator curent, deci nu poate lucra sub politicile lui iuvo_app.
-- De aceea primește un rol separat, iuvo_auth, care:
--   - vede și scrie doar tabelele de identitate (utilizatori, sesiuni, conturi_autentificare, verificari);
--   - nu are niciun drept pe tabelele de date (pacienți, rezultate, șabloane etc.);
--   - poate crea doar conturi 'medic' în starea 'in_asteptare' (politica existentă `inregistrare`);
--   - nu poate schimba rolul sau starea unui cont (nu are drept de UPDATE pe acele coloane).
-- În sens invers, iuvo_app nu are niciun drept pe sesiuni și pe parolele hash-uite.
--
-- Se rulează cu rolul proprietar.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'iuvo_auth') then
    create role iuvo_auth nologin nobypassrls;
  end if;
  -- Testul de izolare trece în rolurile aplicației cu `set role`. De la PostgreSQL 16, cel care creează
  -- un rol nu îl poate prelua implicit (iar pe Neon proprietarul nu e superutilizator), deci dreptul se dă
  -- explicit: doar SET, fără moștenirea drepturilor.
  execute format('grant iuvo_app, iuvo_auth to %I with set true, inherit false', current_user);
end $$;

-- Parola nu stă în utilizatori: Better Auth o ține în tabelul de conturi de autentificare.
alter table utilizatori
  drop column parola_hash,
  add column email_verificat boolean not null default false,
  add column imagine text,
  add column actualizat_la timestamptz not null default now();

create table sesiuni (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references utilizatori (id),
  token             text not null unique,
  expira_la         timestamptz not null,
  adresa_ip         text,
  agent_utilizator  text,
  creat_la          timestamptz not null default now(),
  actualizat_la     timestamptz not null default now()
);
create index sesiuni_pe_user on sesiuni (user_id);

-- Un rând pe metodă de autentificare a unui cont. Deocamdată doar email și parolă (furnizor = 'credential').
create table conturi_autentificare (
  id                         uuid primary key default gen_random_uuid(),
  user_id                    uuid not null references utilizatori (id),
  id_cont                    text not null,
  furnizor                   text not null,
  parola                     text,           -- hash, gestionat de Better Auth
  token_acces                text,           -- coloanele de mai jos sunt cerute de bibliotecă pentru
  token_reimprospatare       text,           -- furnizori externi; rămân goale la email și parolă
  token_id                   text,
  token_acces_expira_la      timestamptz,
  token_reimprospatare_expira_la timestamptz,
  domeniu                    text,
  creat_la                   timestamptz not null default now(),
  actualizat_la              timestamptz not null default now(),
  unique (furnizor, id_cont)
);
create index conturi_autentificare_pe_user on conturi_autentificare (user_id);

-- Valori de unică folosință cu termen (resetare de parolă, al doilea pas).
create table verificari (
  id             uuid primary key default gen_random_uuid(),
  identificator  text not null,
  valoare        text not null,
  expira_la      timestamptz not null,
  creat_la       timestamptz not null default now(),
  actualizat_la  timestamptz not null default now()
);
create index verificari_pe_identificator on verificari (identificator);

-- Tabelele de autentificare: accesibile doar lui iuvo_auth.
do $$
declare
  t text;
begin
  foreach t in array array['sesiuni', 'conturi_autentificare', 'verificari']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('create policy autentificare on %I for all to iuvo_auth using (true) with check (true)', t);
    execute format('grant select, insert, update, delete on %I to iuvo_auth', t);
  end loop;
end $$;

-- utilizatori, văzut de iuvo_auth: citește orice cont (căutare după email la autentificare),
-- creează conturi doar prin politica `inregistrare`, modifică doar datele de profil.
create policy autentificare_citire on utilizatori for select to iuvo_auth using (true);
create policy autentificare_modificare on utilizatori for update to iuvo_auth using (true) with check (true);
grant select, insert on utilizatori to iuvo_auth;
grant update (nume, email, email_verificat, imagine, actualizat_la) on utilizatori to iuvo_auth;
