-- 007: șablonul de export, adică ce se pune în clipboard la „Copiază”: un text cu marcaje
-- ({{pacient}}, {{dataex}}, {{datain}}, {{diagnostic}}, {{sablon}}, {{rezultat}}, {{eu}}, {{spital}}, {{medic}})
-- și cu formatări (**îngroșat**, _cursiv_), ales de fiecare cont.
-- Se rulează cu rolul proprietar. Se poate rula de mai multe ori. Doar adaugă.
--
-- NULL înseamnă „șablonul implicit”, care stă în cod (src/lib/copiere.ts), ca o schimbare a lui să ajungă
-- și la conturile care nu și-au scris unul.
--
-- copiere_titlu_ingrosat rămâne, dar nu se mai scrie din pagină: îngroșarea titlului se face acum în șablon.
-- Cât un cont nu are șablon propriu, are font ales și avea titlul îngroșat, aplicația îi citește șablonul
-- implicit cu **{{sablon}}**, deci copiază ca până acum. La prima salvare a setărilor, coloana veche trece pe false.
alter table setari_user
  add column if not exists copiere_sablon text
    check (copiere_sablon is null or char_length(copiere_sablon) between 1 and 4000);
