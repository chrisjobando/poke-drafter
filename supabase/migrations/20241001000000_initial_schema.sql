-- Initial PokeDrafter schema, recovered from the 2024-10-01 backup of the original project.

create type public.role as enum ('trainer', 'admin');

create table public.gyms (
	id uuid default gen_random_uuid() not null primary key,
	gym_name text not null
);

create table public.trainers (
	id uuid default gen_random_uuid() not null primary key,
	display_name text not null,
	auth_id uuid not null unique references auth.users (id) on delete cascade,
	role public.role default 'trainer'::public.role not null
);

create table public.teams (
	id uuid default gen_random_uuid() not null primary key,
	trainer_id uuid not null references public.trainers (id) on delete cascade,
	gym_id uuid not null references public.gyms (id) on delete cascade
);

create table public.pokemon (
	id uuid default gen_random_uuid() not null primary key,
	name text not null,
	type text[] not null,
	weakness text[] not null,
	team_id uuid references public.teams (id) on delete cascade,
	avatar_url text,
	pokemon_id text not null unique,
	created_at timestamp with time zone default now() not null,
	evolution_chain text[] default '{}'::text[]
);

create table public.drafts (
	id uuid default gen_random_uuid() not null primary key,
	is_active boolean default false not null,
	round_number smallint default '1'::smallint not null,
	active_trainer uuid references public.trainers (id),
	active_gym uuid references public.gyms (id)
);

grant all on table public.gyms, public.trainers, public.teams, public.pokemon, public.drafts
	to anon, authenticated, service_role;

-- The draft page subscribes to turn changes and new picks
alter publication supabase_realtime add table public.drafts, public.pokemon;
