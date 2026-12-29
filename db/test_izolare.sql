-- Test de izolare între conturi. Trebuie să treacă la fiecare modificare de schemă.
-- Rulare (cu rolul proprietar, pe o bază de test cu schema încărcată):
--   psql -v ON_ERROR_STOP=1 -f db/test_izolare.sql
-- Totul rulează într-o tranzacție anulată la final, deci nu lasă date.

begin;

-- Trei conturi create direct de proprietar (ca la o înregistrare urmată de aprobare).
-- Proprietarul tabelului ocolește politicile doar cât timp ele nu sunt forțate; tranzacția e anulată la final.
alter table utilizatori no force row level security;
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
  exception when raise_exception then null;
  end;

  assert (select count(*) from utilizatori) = 1, 'B trebuie să vadă doar contul propriu';
end $$;

-- Superadminul vede conturile, dar nu și datele medicilor.
select set_config('app.user_id', '00000000-0000-0000-0000-0000000000ff', true);

do $$
begin
  assert (select count(*) from utilizatori) = 3, 'superadminul trebuie să vadă toate conturile';
  assert (select count(*) from rezultate) = 0, 'superadminul nu trebuie să vadă rezultate';
  assert (select count(*) from pacienti) = 0, 'superadminul nu trebuie să vadă pacienți';
  update utilizatori set stare = 'blocat' where id = '00000000-0000-0000-0000-00000000000b';
  assert (select stare from utilizatori where id = '00000000-0000-0000-0000-00000000000b') = 'blocat',
    'superadminul trebuie să poată bloca un cont';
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

reset role;
rollback;

\echo 'Testul de izolare a trecut.'
