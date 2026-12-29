-- 005: limitarea încercărilor de autentificare ținută în bază și jurnalul de acces (auditul de securitate, I2 și I6).
-- Se rulează cu rolul proprietar. Se poate rula de mai multe ori.

-- 1. Contoarele de cereri ale bibliotecii de autentificare. Pe găzduire fără server persistent, memoria
--    procesului nu e comună între instanțe, deci contorul stă aici. Doar iuvo_auth ajunge la el.
create table if not exists limite_cereri (
  id             uuid primary key default gen_random_uuid(),
  cheie          text not null unique,          -- adresa IP + calea cererii
  numar          integer not null,
  ultima_cerere  bigint not null                -- milisecunde de la 1970
);
alter table limite_cereri enable row level security;
alter table limite_cereri force row level security;
drop policy if exists autentificare on limite_cereri;
create policy autentificare on limite_cereri for all to iuvo_auth using (true) with check (true);
grant select, insert, update, delete on limite_cereri to iuvo_auth;

-- 2. Jurnalul primește și evenimentele de autentificare, scrise de iuvo_auth. O încercare eșuată cu un
--    email necunoscut nu are cont, deci user_id poate lipsi. Adresa și agentul se țin doar la autentificare.
alter table audit_log alter column user_id drop not null;
alter table audit_log add column if not exists adresa_ip text, add column if not exists agent text;
drop policy if exists jurnal_autentificare on audit_log;
create policy jurnal_autentificare on audit_log for insert to iuvo_auth
  with check (actiune in ('autentificare', 'autentificare.esuata', 'iesire'));
grant insert on audit_log to iuvo_auth;
create index if not exists audit_log_pe_user on audit_log (user_id, la desc);
