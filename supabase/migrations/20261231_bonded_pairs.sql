-- Bonded pairs: link two animals so each record shows the other and the website lists them together.
-- Run once in Supabase → SQL Editor (project streets-to-home).

alter table public.animals
  add column if not exists bonded_with uuid references public.animals(id) on delete set null;

-- Website list now includes the partner's slug (only used if the partner is also on the website).
drop function if exists public.website_animals();
create function public.website_animals()
 returns table(slug text, name text, species text, breed text, sex text, age_months integer, neutered boolean, public_bio text, intake_story text, good_with_kids text, good_with_dogs text, good_with_cats text, photo_path text, photos jsonb, bonded_slug text)
 language sql
 stable security definer
 set search_path to ''
as $function$
  select a.slug, a.name, a.species, a.breed, a.sex,
    case when a.dob is null then null else (extract(year from age(a.dob))*12 + extract(month from age(a.dob)))::int end,
    a.neutered, a.public_bio, a.intake_story, a.good_with_kids, a.good_with_dogs, a.good_with_cats, a.photo_path,
    coalesce((select jsonb_agg(jsonb_build_object('path',f.path,'caption',f.caption,'phase',f.phase,'kind',f.kind) order by f.sort, f.created_at)
              from public.animal_files f where f.animal_id = a.id and f.is_public and f.kind in ('photo','video')), '[]'::jsonb),
    (select b.slug from public.animals b where b.id = a.bonded_with and b.published and b.status in ('shelter','foster'))
  from public.animals a
  where a.published and a.status in ('shelter','foster')
  order by a.intake_on desc nulls last, a.created_at desc
$function$;

grant execute on function public.website_animals() to anon, authenticated;
