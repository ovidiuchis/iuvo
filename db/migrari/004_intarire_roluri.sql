-- 004: întărirea rolurilor aplicației (auditul de securitate, punctul I7).
--
-- Politicile despart conturile cât timp aplicația setează cinstit utilizatorul curent. Migrarea închide
-- căile prin care cineva conectat cu rolul iuvo_app ar putea trece drept superadmin sau ar putea crea conturi.
-- Se rulează cu rolul proprietar.

-- 1. Într-o funcție „security definer”, schema temporară se caută implicit înaintea lui public: un tabel
--    temporar numit „utilizatori” ar răspunde în locul celui adevărat. Schema temporară trece la coadă.
create or replace function app_este_superadmin() returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp
as $$ select exists (select 1 from utilizatori where id = app_uid() and rol = 'superadmin' and stare = 'aprobat') $$;

-- 2. Rolurile aplicației nu creează tabele temporare (nici aplicația, nici biblioteca de autentificare nu le folosesc).
do $$
begin
  execute format('revoke temporary on database %I from public', current_database());
end $$;

-- 3. Conturile le creează doar biblioteca de autentificare (iuvo_auth), niciodată iuvo_app.
drop policy if exists inregistrare on utilizatori;
create policy inregistrare on utilizatori for insert to iuvo_auth
  with check (rol = 'medic' and stare = 'in_asteptare');

-- 4. iuvo_app schimbă în „utilizatori” doar coloanele aprobării (și doar superadminul, prin politică și trigger).
revoke insert, update on utilizatori from iuvo_app;
grant update (stare, aprobat_de, aprobat_la) on utilizatori to iuvo_app;
