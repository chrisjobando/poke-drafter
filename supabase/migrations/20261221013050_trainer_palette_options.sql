-- Extend existing portraits without changing saved looks or their ownership policies.
alter table public.trainer_portraits
	drop constraint trainer_portraits_appearance_check,
	add constraint trainer_portraits_appearance_check check (
		jsonb_typeof(appearance) = 'object'
		and appearance - array['style','cut','skin','hair','outfit'] = '{}'::jsonb
		and coalesce(appearance->>'style', '') in ('Neutral','Masculine','Feminine')
		and coalesce(appearance->>'cut', '') in ('Swept','Curls','Long','Braids')
		and coalesce(appearance->>'skin', '') in ('Porcelain','Honey','Bronze','Umber','Espresso')
		and coalesce(appearance->>'hair', '') in ('Ink','Chestnut','Auburn','Blond','Silver','Indigo','Rose')
		and coalesce(appearance->>'outfit', '') in ('Scarlet','Amber','Pine','Cobalt','Violet','Teal','Graphite')
	);