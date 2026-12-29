-- Test de izolare între conturi. Trebuie să treacă la fiecare modificare de schemă.
-- Rulare (cu rolul proprietar, pe o bază de test cu schema încărcată):
--   psql -v ON_ERROR_STOP=1 -f db/test_izolare.sql
-- Totul rulează într-o tranzacție anulată la final, deci nu lasă date.

begin;

-- Trei conturi create direct de proprietar (ca la o înregistrare urmată de aprobare).
-- Proprietarul tabelului ocolește politicile doar cât timp ele nu sunt forțate; tranzacția e anulată la final.
alter table utilizatori no force row level security;
-- Baza poate avea deja conturi; superadminul trebuie să le vadă pe toate, deci se numără dinainte.
select set_config('test.conturi_existente', (select count(*) from utilizatori)::text, true);
insert into utilizatori (id, email, nume, rol, stare) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.invalid', 'Medic A', 'medic', 'aprobat'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.invalid', 'Medic B', 'medic', 'aprobat'),
  ('00000000-0000-0000-0000-0000000000ff', 'admin@test.invalid', 'Admin', 'superadmin', 'aprobat');
alter table utilizatori force row level security;

set local role iuvo_app;

-- Medicul A își creează date.
select set_config('app.user_id', '00000000-0000-0000-0000-00000000000a', true);
insert into spitale (id, user_id, nume)
  values ('10000000-0000-0000-0000-00000000000a', app_uid(), 'Spital A');
insert into pacienti (id, user_id, nume)
  values ('20000000-0000-0000-0000-00000000000a', app_uid(), 'PACIENT TEST A');
insert into rezultate (id, user_id, pacient_id, spital_id, modalitate, titlu, data_examinarii)
  values ('30000000-0000-0000-0000-00000000000a', app_uid(),
          '20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a',
          'CT', 'CT TORACE NATIV', current_date);

do $$
begin
  assert (select count(*) from rezultate) = 1, 'A trebuie să își vadă rezultatul';
  assert (select numar_in_zi from rezultate_cu_numar) = 1, 'numărul în zi trebuie să fie 1';
end $$;

-- Medicul B nu vede și nu poate modifica nimic din datele lui A.
select set_config('app.user_id', '00000000-0000-0000-0000-00000000000b', true);

do $$
declare
  n integer;
begin
  assert (select count(*) from spitale) = 0, 'B nu trebuie să vadă spitalele lui A';
  assert (select count(*) from pacienti) = 0, 'B nu trebuie să vadă pacienții lui A';
  assert (select count(*) from rezultate) = 0, 'B nu trebuie să vadă rezultatele lui A';
  assert (select count(*) from rezultate_cu_numar) = 0, 'B nu trebuie să vadă nimic prin view';

  update rezultate set titlu = 'modificat de B';
  get diagnostics n = row_count;
  assert n = 0, 'B nu trebuie să poată modifica rezultatele lui A';

  -- B nu poate scrie un rând în numele lui A.
  begin
    insert into spitale (user_id, nume) values ('00000000-0000-0000-0000-00000000000a', 'Fals');
    assert false, 'inserarea în numele altui cont trebuia refuzată';
  exception when insufficient_privilege then null;
  end;

  -- B nu poate lega un rezultat propriu de pacientul lui A.
  begin
    insert into rezultate (user_id, pacient_id, modalitate, titlu, data_examinarii)
      values (app_uid(), '20000000-0000-0000-0000-00000000000a', 'CT', 'X', current_date);
    assert false, 'legarea de pacientul altui cont trebuia refuzată';
  exception when foreign_key_violation then null;
  end;

  -- B nu își poate schimba singur rolul.
  begin
    update utilizatori set rol = 'superadmin' where id = app_uid();
    assert false, 'schimbarea propriului rol trebuia refuzată';
  exception when raise_exception or insufficient_privilege then null;
  end;

  -- Nici starea: coloana o poate scrie rolul aplicației, dar triggerul o lasă doar superadminului.
  begin
    update utilizatori set stare = 'blocat' where id = app_uid();
    assert false, 'schimbarea propriei stări trebuia refuzată';
  exception when raise_exception then null;
  end;

  -- Rolul aplicației nu creează conturi și nu schimbă datele de profil.
  begin
    insert into utilizatori (email, nume, rol, stare) values ('c@test.invalid', 'Medic C', 'medic', 'in_asteptare');
    assert false, 'crearea unui cont cu rolul aplicației trebuia refuzată';
  exception when insufficient_privilege then null;
  end;
  begin
    update utilizatori set nume = 'Alt nume' where id = app_uid();
    assert false, 'schimbarea numelui cu rolul aplicației trebuia refuzată';
  exception when insufficient_privilege then null;
  end;

  -- Fără tabele temporare: unul numit „utilizatori” ar putea păcăli o funcție „security definer”.
  assert not has_database_privilege('iuvo_app', current_database(), 'TEMPORARY'),
    'iuvo_app nu trebuie să poată crea tabele temporare';
  assert not has_database_privilege('iuvo_auth', current_database(), 'TEMPORARY'),
    'iuvo_auth nu trebuie să poată crea tabele temporare';

  assert (select count(*) from utilizatori) = 1, 'B trebuie să vadă doar contul propriu';
end $$;

-- Superadminul vede conturile, dar nu și datele medicilor.
select set_config('app.user_id', '00000000-0000-0000-0000-0000000000ff', true);

do $$
begin
  assert (select count(*) from utilizatori) = 3 + current_setting('test.conturi_existente')::int,
    'superadminul trebuie să vadă toate conturile';
  assert (select count(*) from rezultate) = 0, 'superadminul nu trebuie să vadă rezultate';
  assert (select count(*) from pacienti) = 0, 'superadminul nu trebuie să vadă pacienți';
  update utilizatori set stare = 'blocat' where id = '00000000-0000-0000-0000-00000000000b';
  assert (select stare from utilizatori where id = '00000000-0000-0000-0000-00000000000b') = 'blocat',
    'superadminul trebuie să poată bloca un cont';
end $$;

-- Jurnalul: fiecare cont îl vede pe al lui; superadminul îl vede pe tot și șterge doar ce e mai vechi de 12 luni.
select set_config('app.user_id', '00000000-0000-0000-0000-00000000000a', true);
insert into audit_log (user_id, actiune, tinta) values (app_uid(), 'rezultat.deschis', 'rezultate:30000000-0000-0000-0000-00000000000a');
insert into audit_log (user_id, actiune, la) values (app_uid(), 'rezultat.copiat', now() - interval '13 months');

select set_config('app.user_id', '00000000-0000-0000-0000-00000000000b', true);
do $$
declare n integer;
begin
  assert (select count(*) from audit_log) = 0, 'B nu trebuie să vadă jurnalul lui A';
  delete from audit_log;
  get diagnostics n = row_count;
  assert n = 0, 'un medic nu trebuie să poată șterge din jurnal';
end $$;

select set_config('app.user_id', '00000000-0000-0000-0000-00000000000a', true);
do $$
declare n integer;
begin
  assert (select count(*) from audit_log) = 2, 'A trebuie să își vadă jurnalul';
  delete from audit_log;
  get diagnostics n = row_count;
  assert n = 0, 'un medic nu își poate șterge nici propriul jurnal';
end $$;

select set_config('app.user_id', '00000000-0000-0000-0000-0000000000ff', true);
do $$
declare n integer;
begin
  assert (select count(*) from audit_log where user_id = '00000000-0000-0000-0000-00000000000a') = 2,
    'superadminul trebuie să vadă jurnalul tuturor conturilor';
  delete from audit_log where user_id = '00000000-0000-0000-0000-00000000000a';
  get diagnostics n = row_count;
  assert n = 1, 'din jurnal se șterge doar ce e mai vechi de 12 luni';
  assert (select count(*) from audit_log where user_id = '00000000-0000-0000-0000-00000000000a') = 1,
    'intrarea recentă trebuie să rămână';
  assert (select count(*) from rezultate) = 0, 'citirea jurnalului nu deschide rezultatele';
  begin
    update audit_log set actiune = 'altceva';
    assert false, 'jurnalul nu se modifică';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Fără utilizator setat, nu se vede nimic.
select set_config('app.user_id', '', true);

do $$
begin
  assert (select count(*) from rezultate) = 0, 'fără utilizator curent nu se vede nimic';
  assert (select count(*) from utilizatori) = 0, 'fără utilizator curent nu se văd conturi';
end $$;

-- Textul finalizat nu se mai poate schimba.
select set_config('app.user_id', '00000000-0000-0000-0000-00000000000a', true);
update rezultate set text_final = 'Text final.', stare = 'finalizat', finalizat_la = now();

do $$
begin
  begin
    update rezultate set text_final = 'Alt text.';
    assert false, 'modificarea textului finalizat trebuia refuzată';
  exception when raise_exception then null;
  end;
end $$;

-- Un rezultat finalizat nu se poate șterge; doar ciornele.
do $$
declare n integer;
begin
  delete from rezultate;
  get diagnostics n = row_count;
  assert n = 0, 'un rezultat finalizat nu trebuie să poată fi șters';
end $$;

reset role;

-- Orice tabel din schema public are securitatea la nivel de rând activată și forțată.
-- Singura excepție e evidența migrărilor, pe care rolurile aplicației nu o pot nici citi.
do $$
declare lipsa text;
begin
  select string_agg(c.relname, ', ') into lipsa
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relname <> 'migrari_aplicate'
    and not (c.relrowsecurity and c.relforcerowsecurity);
  assert lipsa is null, 'tabele fără securitate la nivel de rând forțată: ' || lipsa;
  assert not has_table_privilege('iuvo_app', 'migrari_aplicate', 'select')
     and not has_table_privilege('iuvo_auth', 'migrari_aplicate', 'select'),
    'rolurile aplicației nu trebuie să vadă evidența migrărilor';
  assert not has_table_privilege('iuvo_app', 'limite_cereri', 'select, insert, update, delete'),
    'contoarele de cereri sunt doar ale rolului de autentificare';
  assert has_table_privilege('iuvo_auth', 'audit_log', 'insert') and not has_table_privilege('iuvo_auth', 'audit_log', 'select'),
    'rolul de autentificare scrie în jurnal, dar nu îl citește';
end $$;

rollback;

\echo 'Testul de izolare a trecut.'
