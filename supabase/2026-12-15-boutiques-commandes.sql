-- DEALER : boutiques en ligne, vendeur vérifié sans pièce d'identité,
-- numéros mobile money des vendeurs, paiement d'un article avec position GPS.
-- 15 décembre 2026. Tout est additif : l'ancien site continue de fonctionner.

-- 1. Boutique en ligne (abonnement Vendeur Pro) : description et bannière
alter table public.profiles
  add column if not exists boutique_description text,
  add column if not exists boutique_banniere text;
alter table public.profiles drop constraint if exists profiles_boutique_description_longueur;
alter table public.profiles
  add constraint profiles_boutique_description_longueur check (boutique_description is null or char_length(boutique_description) <= 400);
grant update (boutique_description, boutique_banniere) on public.profiles to authenticated;

-- 2. Vendeur vérifié : la pièce d'identité n'est plus demandée.
--    La vérification se fait par le numéro mobile money (enregistré au nom du titulaire chez l'opérateur).
create or replace function public.dealer_paiement_avant()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_offre public.offres;
begin
  select * into v_offre from public.offres where code = new.offre;
  if not found then raise exception 'Offre inconnue.' using errcode = '22023'; end if;
  new.montant := v_offre.montant;
  new.statut := 'en_attente';
  new.traite_le := null; new.traite_par := null; new.motif_refus := null;
  if new.piece_identite is not null and split_part(new.piece_identite, '/', 1) <> new.user_id::text then
    new.piece_identite := null;
  end if;
  if (select count(*) from public.paiements p where p.user_id = new.user_id and p.statut = 'en_attente') >= 3 then
    raise exception 'Tu as déjà 3 paiements en attente de validation.' using errcode = '22023';
  end if;
  return new;
end;
$$;

-- 3. Numéros mobile money des vendeurs (visibles par les membres connectés seulement)
create table if not exists public.mobile_money (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  titulaire text check (titulaire is null or char_length(titulaire) between 2 and 80),
  airtel text check (airtel is null or char_length(airtel) between 9 and 20),
  mpesa text check (mpesa is null or char_length(mpesa) between 9 and 20),
  orange text check (orange is null or char_length(orange) between 9 and 20),
  afrimoney text check (afrimoney is null or char_length(afrimoney) between 9 and 20),
  maj_le timestamptz not null default now()
);
alter table public.mobile_money enable row level security;
revoke all on table public.mobile_money from anon, authenticated;
grant select on table public.mobile_money to authenticated;
grant insert (user_id, titulaire, airtel, mpesa, orange, afrimoney, maj_le) on table public.mobile_money to authenticated;
grant update (user_id, titulaire, airtel, mpesa, orange, afrimoney, maj_le) on table public.mobile_money to authenticated; -- user_id : nécessaire pour l'upsert, la règle ci-dessous empêche de le changer
create policy "Membres voient les numéros de paiement" on public.mobile_money for select to authenticated using (true);
create policy "Ajouter ses numéros" on public.mobile_money for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Modifier ses numéros" on public.mobile_money for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- 3 bis. Monnaie de l'annonce : dollar (USD) ou franc congolais (CDF, affiché « FC »)
alter table public.produits add column if not exists devise text not null default 'USD';
do $$ begin
  alter table public.produits add constraint produits_devise_valide check (devise in ('USD', 'CDF'));
exception when duplicate_object then null; end $$;
grant insert (devise), update (devise) on public.produits to authenticated;

-- 4. Achats payés par mobile money, avec la position GPS de l'acheteur et du vendeur
create table if not exists public.commandes (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('CMD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  produit_id uuid not null references public.produits(id) on delete cascade,
  acheteur_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vendeur_id uuid not null references auth.users(id) on delete cascade,
  quantite int not null default 1 check (quantite between 1 and 99),
  montant numeric(14,2) not null default 0,
  devise text not null default 'USD',
  operateur text not null check (operateur in ('mpesa', 'orange', 'airtel', 'afrimoney')),
  numero_payeur text not null check (char_length(numero_payeur) between 8 and 20),
  transaction_id text check (transaction_id is null or char_length(transaction_id) <= 60),
  acheteur_lat double precision not null check (acheteur_lat between -90 and 90),
  acheteur_lng double precision not null check (acheteur_lng between -180 and 180),
  acheteur_precision real,
  vendeur_lat double precision check (vendeur_lat between -90 and 90),
  vendeur_lng double precision check (vendeur_lng between -180 and 180),
  vendeur_precision real,
  statut text not null default 'payee' check (statut in ('payee', 'confirmee', 'refusee')),
  created_at timestamptz not null default now(),
  confirmee_le timestamptz
);
create index if not exists commandes_acheteur_idx on public.commandes (acheteur_id, created_at desc);
create index if not exists commandes_vendeur_idx on public.commandes (vendeur_id, created_at desc);
alter table public.commandes enable row level security;
revoke all on table public.commandes from anon, authenticated;
grant select on table public.commandes to authenticated;
grant insert (produit_id, quantite, operateur, numero_payeur, transaction_id, acheteur_lat, acheteur_lng, acheteur_precision)
  on table public.commandes to authenticated;
create policy "Voir ses achats et ses ventes" on public.commandes for select to authenticated
  using (acheteur_id = (select auth.uid()) or vendeur_id = (select auth.uid()) or (select public.dealer_est_admin()));
create policy "Déclarer un achat" on public.commandes for insert to authenticated
  with check (acheteur_id = (select auth.uid()));

create or replace function public.dealer_commande_avant()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_p public.produits;
begin
  select * into v_p from public.produits where id = new.produit_id;
  if not found or v_p.statut not in ('actif', 'reserve') then
    raise exception 'Cet article n''est plus disponible.' using errcode = '22023';
  end if;
  if v_p.vendeur_id = new.acheteur_id then
    raise exception 'Tu ne peux pas acheter ton propre article.' using errcode = '22023';
  end if;
  if new.quantite > coalesce(v_p.quantite, 1) then
    raise exception 'Stock insuffisant.' using errcode = '22023';
  end if;
  new.vendeur_id := v_p.vendeur_id;
  new.montant := v_p.prix * new.quantite;
  new.devise := coalesce(v_p.devise, 'USD');
  new.statut := 'payee';
  new.vendeur_lat := null; new.vendeur_lng := null; new.vendeur_precision := null; new.confirmee_le := null;
  if (select count(*) from public.commandes c where c.acheteur_id = new.acheteur_id and c.statut = 'payee') >= 5 then
    raise exception 'Tu as déjà 5 achats en attente de confirmation.' using errcode = '22023';
  end if;
  return new;
end;
$$;
drop trigger if exists dealer_commande_avant on public.commandes;
create trigger dealer_commande_avant before insert on public.commandes
  for each row execute function public.dealer_commande_avant();

-- Le vendeur est prévenu à chaque achat déclaré
create or replace function public.dealer_commande_notifier()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, titre, contenu, lien)
  select new.vendeur_id, 'commande', 'Paiement reçu ? ' || new.montant || case when new.devise = 'CDF' then ' FC' else ' $' end,
         p.titre || ' · ' || upper(new.operateur) || ' · ' || new.numero_payeur || ' · réf. ' || new.reference
           || '. Vérifie ton mobile money puis confirme la vente.',
         '/commandes?vue=ventes'
  from public.produits p where p.id = new.produit_id;
  return new;
end;
$$;
drop trigger if exists dealer_commande_notifier on public.commandes;
create trigger dealer_commande_notifier after insert on public.commandes
  for each row execute function public.dealer_commande_notifier();

-- Le vendeur confirme (avec sa position) ou refuse : le stock et les ventes sont mis à jour
create or replace function public.dealer_confirmer_commande(p_id uuid, p_accepter boolean, p_lat double precision default null, p_lng double precision default null, p_precision real default null)
returns json language plpgsql security definer set search_path = ''
as $$
declare
  v_c public.commandes;
  v_titre text;
begin
  select * into v_c from public.commandes where id = p_id for update;
  if not found or v_c.vendeur_id <> auth.uid() then
    raise exception 'Commande introuvable.' using errcode = '42501';
  end if;
  if v_c.statut <> 'payee' then raise exception 'Cette commande a déjà été traitée.'; end if;
  select titre into v_titre from public.produits where id = v_c.produit_id;

  if p_accepter then
    if p_lat is null or p_lng is null then
      raise exception 'Active la localisation pour confirmer la vente.' using errcode = '22023';
    end if;
    update public.commandes set statut = 'confirmee', confirmee_le = now(),
      vendeur_lat = p_lat, vendeur_lng = p_lng, vendeur_precision = p_precision
    where id = p_id;
    update public.produits set quantite = greatest(coalesce(quantite, 1) - v_c.quantite, 0),
      vendus = coalesce(vendus, 0) + v_c.quantite
    where id = v_c.produit_id;
    insert into public.notifications (user_id, type, titre, contenu, lien) values (
      v_c.acheteur_id, 'commande', 'Vente confirmée par le vendeur',
      coalesce(v_titre, 'Ton achat') || ' · réf. ' || v_c.reference || '. Tu peux voir où se trouve le vendeur.', '/commandes?vue=achats');
  else
    update public.commandes set statut = 'refusee', confirmee_le = now() where id = p_id;
    insert into public.notifications (user_id, type, titre, contenu, lien) values (
      v_c.acheteur_id, 'commande', 'Paiement non retrouvé par le vendeur',
      coalesce(v_titre, 'Ton achat') || ' · réf. ' || v_c.reference || '. Contacte le vendeur ou l''équipe DEALER.', '/commandes?vue=achats');
  end if;
  return json_build_object('statut', case when p_accepter then 'confirmee' else 'refusee' end);
end;
$$;
revoke all on function public.dealer_confirmer_commande(uuid, boolean, double precision, double precision, real) from public, anon;
grant execute on function public.dealer_confirmer_commande(uuid, boolean, double precision, double precision, real) to authenticated;

-- 5. Catégories : « Maison » devient « Livres & ouvrages », « Fournitures » est ajoutée.
--    (Aucune annonce n'était dans « Maison » au 15/12/2026 ; par sécurité, elles passent dans « Autre ».)
update public.produits set categorie = 'autre' where categorie = 'maison';
