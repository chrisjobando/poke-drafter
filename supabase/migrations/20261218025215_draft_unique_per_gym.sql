-- A Pokémon can be drafted once per gym instead of once ever.
-- pokemon.gym_id mirrors the team's gym; the composite foreign key keeps the two in sync.

alter table public.pokemon add column gym_id uuid references public.gyms (id) on delete cascade;

update public.pokemon as p
set gym_id = t.gym_id
from public.teams as t
where p.team_id = t.id;

alter table public.pokemon alter column gym_id set not null;

alter table public.teams add constraint teams_id_gym_id_key unique (id, gym_id);

alter table public.pokemon
	add constraint pokemon_team_id_gym_id_fkey foreign key (team_id, gym_id)
	references public.teams (id, gym_id) on delete cascade;

alter table public.pokemon drop constraint pokemon_pokemon_id_key;

alter table public.pokemon add constraint pokemon_gym_id_pokemon_id_key unique (gym_id, pokemon_id);
