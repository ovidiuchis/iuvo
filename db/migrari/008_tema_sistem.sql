-- 008: a treia temă, „sistem”: interfața urmează setarea calculatorului (luminos sau întunecat).
-- Se rulează cu rolul proprietar. Se poate rula de mai multe ori. Nu schimbă tema aleasă de niciun cont;
-- implicită rămâne cea întunecată.
alter table setari_user drop constraint if exists setari_user_tema_check;
alter table setari_user
  add constraint setari_user_tema_check check (tema in ('sistem', 'intunecat', 'luminos'));
