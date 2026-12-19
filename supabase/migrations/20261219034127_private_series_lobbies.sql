-- Private series have their own roster and invitations, independent of standalone gym drafts.
create schema if not exists private;

create table public.series (
	id uuid primary key default gen_random_uuid(),
	name text not null check (char_length(btrim(name)) between 1 and 64),
	host_id uuid not null references public.trainers (id),
	created_at timestamptz not null default now(),
	status text not null default 'lobby' check (status in ('lobby', 'active', 'complete')),
	revision integer not null default 1
);

create table public.series_members (
	series_id uuid not null references public.series (id) on delete cascade,
	trainer_id uuid not null references public.trainers (id),
	display_name text not null,
	joined_at timestamptz not null default now(),
	primary key (series_id, trainer_id)
);

create index series_members_trainer_idx on public.series_members (trainer_id, series_id);

-- Only host-authorized functions can derive the reusable link from this random seed.
create table private.series_invites (
	series_id uuid primary key references public.series (id) on delete cascade,
	seed uuid not null default gen_random_uuid()
);

create unique index series_invites_code_idx on private.series_invites (sha256(uuid_send(seed)));

alter table public.series enable row level security;
alter table public.series_members enable row level security;
alter table private.series_invites enable row level security;

revoke all on public.series, public.series_members, private.series_invites from public, anon, authenticated;
grant select on public.series, public.series_members to authenticated;

-- Avoid a recursive policy when reading other members of the caller's own series.
create function private.my_series_ids() returns setof uuid
	language sql stable security definer set search_path = ''
as $$
	select m.series_id from public.series_members m
	join public.trainers t on t.id = m.trainer_id
	where t.auth_id = (select auth.uid())
$$;

revoke execute on function private.my_series_ids() from public, anon;
grant execute on function private.my_series_ids() to authenticated;

create policy "Members can see their series" on public.series
	for select to authenticated using (id in (select private.my_series_ids()));

create policy "Members can see their roster" on public.series_members
	for select to authenticated using (series_id in (select private.my_series_ids()));

-- Clients cannot access invitation seeds or write tables directly, even as host.
create policy "Invitation seeds are private" on private.series_invites
	for all to authenticated using (false) with check (false);

create function public.create_series(series_name text) returns uuid
	language plpgsql security definer set search_path = ''
as $$
declare
	host public.trainers;
	new_id uuid;
begin
	select * into strict host from public.trainers where auth_id = (select auth.uid());
	insert into public.series (name, host_id) values (btrim(series_name), host.id) returning id into new_id;
	insert into public.series_members (series_id, trainer_id, display_name)
		values (new_id, host.id, host.display_name);
	insert into private.series_invites (series_id) values (new_id);
	return new_id;
end;
$$;

create function public.series_invite_code(target_id uuid, replace_link boolean default false) returns text
	language plpgsql security definer set search_path = ''
as $$
begin
	perform 1 from public.series s
	join public.trainers t on t.id = s.host_id
	where s.id = target_id and t.auth_id = (select auth.uid()) and s.status = 'lobby'
	for update of s;
	if not found then
		raise exception 'Only the lobby host can manage invites' using errcode = '42501';
	end if;

	if replace_link then
		update private.series_invites set seed = gen_random_uuid() where series_id = target_id;
	end if;
	return (select encode(sha256(uuid_send(seed)), 'hex')
		from private.series_invites where series_id = target_id);
end;
$$;

-- A valid invitation reveals just the series name, never the roster or its identifiers.
create function public.preview_series_invite(invite_code text) returns text
	language sql stable security definer set search_path = ''
as $$
	select s.name from private.series_invites i
	join public.series s on s.id = i.series_id
	where sha256(uuid_send(i.seed)) = decode(invite_code, 'hex')
		and s.status = 'lobby' and (select auth.uid()) is not null
$$;

create function public.join_series(invite_code text) returns uuid
	language plpgsql security definer set search_path = ''
as $$
declare
	member public.trainers;
	target_id uuid;
begin
	select * into strict member from public.trainers where auth_id = (select auth.uid());
	select s.id into target_id from private.series_invites i
	join public.series s on s.id = i.series_id
	where sha256(uuid_send(i.seed)) = decode(invite_code, 'hex') and s.status = 'lobby'
	for update of s;

	-- A replacement may have committed while this transaction waited on the series.
	if target_id is null or not exists (
		select 1 from private.series_invites where series_id = target_id
			and sha256(uuid_send(seed)) = decode(invite_code, 'hex')
	) then
		raise exception 'Invitation unavailable' using errcode = 'P0002';
	end if;
	insert into public.series_members (series_id, trainer_id, display_name)
		values (target_id, member.id, member.display_name)
		on conflict (series_id, trainer_id) do nothing;
	if found then
		update public.series set revision = revision + 1 where id = target_id;
	end if;
	return target_id;
end;
$$;

revoke execute on function public.create_series(text), public.series_invite_code(uuid, boolean),
	public.preview_series_invite(text), public.join_series(text) from public, anon;
grant execute on function public.create_series(text), public.series_invite_code(uuid, boolean),
	public.preview_series_invite(text), public.join_series(text) to authenticated;

alter publication supabase_realtime add table public.series;