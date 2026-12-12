-- Putting a page's cards in a new order in one statement instead of one update per card.
-- Runs as the signed-in owner, so the same row rules as an update apply.
create or replace function public.reorder_blocks(p_ids uuid[]) returns void
language sql security invoker set search_path = public as $$
  update public.blocks b set position = o.ord - 1
  from unnest(p_ids) with ordinality as o(id, ord)
  where b.id = o.id;
$$;
grant execute on function public.reorder_blocks(uuid[]) to authenticated;

-- UNDO NOTE (not run): restore the previous reorder_blocks() by re-creating it from its earlier migration in a NEW numbered file. No data is changed here.
