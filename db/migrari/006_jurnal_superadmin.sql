-- 006: superadminul citește tot jurnalul de acces, iar intrările mai vechi de 12 luni se pot șterge.
-- Se rulează cu rolul proprietar. Se poate rula de mai multe ori.

-- 1. Citire peste toate conturile, doar pentru superadminul aprobat. Jurnalul ține doar id-uri, deci
--    de aici nu se ajunge la pacienți sau la text: pe tabelele de date superadminul nu are nicio politică.
drop policy if exists jurnal_superadmin on audit_log;
create policy jurnal_superadmin on audit_log for select to iuvo_app using (app_este_superadmin());

-- 2. Păstrare 12 luni (adresele IP sunt date personale). Ștergerea o face tot superadminul, iar baza
--    nu lasă să dispară nimic mai nou: politica e singura cale de ștergere din jurnal.
drop policy if exists jurnal_curatare on audit_log;
create policy jurnal_curatare on audit_log for delete to iuvo_app
  using (app_este_superadmin() and la < now() - interval '12 months');
grant delete on audit_log to iuvo_app;

-- 3. Lista întregului jurnal vine în ordinea timpului.
create index if not exists audit_log_pe_la on audit_log (la desc);
