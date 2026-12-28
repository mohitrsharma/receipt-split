-- Run in a dedicated Supabase project. Keep this file free of personal values.
begin;
create table public.receipt_space(
 id integer primary key check(id=1),
 member_a uuid not null references auth.users(id),
 member_b uuid not null references auth.users(id) check(member_b<>member_a),
 first_name text not null check(first_name ~ '^[A-Za-z]{1,30}$'),
 second_name text not null check(second_name ~ '^[A-Za-z]{1,30}$' and second_name<>first_name),
 card_suffix text not null check(card_suffix ~ '^[0-9]{4}$'),
 revision bigint not null default 0,
 receipts jsonb not null default '[]'::jsonb check(jsonb_typeof(receipts)='array'),
 check(first_name not in ('Shared','Friend','Unassigned') and second_name not in ('Shared','Friend','Unassigned'))
);
alter table public.receipt_space enable row level security;
revoke all on public.receipt_space from public, anon, authenticated;
grant select(id, first_name,second_name,card_suffix,revision,receipts), update(receipts,revision) on public.receipt_space to authenticated;
create policy members_read on public.receipt_space for select to authenticated using ((select auth.uid()) in (member_a,member_b));
create policy members_edit on public.receipt_space for update to authenticated using ((select auth.uid()) in (member_a,member_b)) with check ((select auth.uid()) in (member_a,member_b));
create function public.receipt_increment() returns trigger language plpgsql set search_path='' as $$
begin
 if new.revision <> old.revision+1 then raise exception 'Revision changed'; end if;
 return new;
end $$;
create trigger require_revision before update on public.receipt_space for each row execute function public.receipt_increment();
commit;
-- Configure the single row separately using the dashboard. Do not commit your values.
