-- Table for activation discount codes
create table if not exists public.activation_discounts (
  code text primary key,
  percent integer not null check (percent >= 0 and percent <= 100),
  active boolean not null default true,
  note text,
  max_uses integer,
  used_count integer not null default 0,
  valid_from timestamptz,
  valid_to timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create index if not exists activation_discounts_active_idx on public.activation_discounts (active);

-- RLS: enable and allow read/manage via service role; restrict public access
alter table public.activation_discounts enable row level security;

-- Optional policies (adjust as needed). For now, no public access; admin API uses service role.
-- create policy "read none" on public.activation_discounts for select using (false);

