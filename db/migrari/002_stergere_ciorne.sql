-- O ciornă se poate șterge; un rezultat finalizat sau verificat, niciodată.
-- Regula stă în baza de date: aplicația primește dreptul de ștergere, iar politica îl restrânge la ciorne.
grant delete on rezultate to iuvo_app;

drop policy if exists doar_ciornele_se_sterg on rezultate;
create policy doar_ciornele_se_sterg on rezultate as restrictive for delete
  using (stare = 'ciorna' and text_final is null);
