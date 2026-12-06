-- Tessera.ink: схема базы. Выполнить один раз в Supabase → SQL Editor.

create table if not exists settings (
  id int primary key default 1 check (id = 1),
  alias text default 'Tessera.ink',
  artist_name text default 'Анастасия',
  city text default 'Астана',
  tagline text default 'Анастасия — тату-мастер в Астане',
  hero_image text,
  price_note text,
  address text,
  hours text,
  telegram text,
  instagram text
);
insert into settings (id) values (1) on conflict do nothing;

create table if not exists tabs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort int default 0
);
create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort int default 0
);
create table if not exists photos (
  id uuid primary key default gen_random_uuid(),
  tab_id uuid references tabs(id) on delete cascade,
  category_id uuid references categories(id) on delete set null,
  title text,
  image_url text not null,
  sort int default 0,
  created_at timestamptz default now()
);
create table if not exists prices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  price text,
  note text,
  sort int default 0
);
create table if not exists sales (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  discount text,
  until text,
  terms text,
  active boolean default true,
  sort int default 0
);
create table if not exists info (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  sort int default 0
);

-- Стартовые данные (тексты потом меняются в админке)
insert into tabs (name, sort) select * from (values ('Эскизы',1),('Готовые работы',2)) v
  where not exists (select 1 from tabs);
insert into info (title, sort) select * from (values ('Заживление',1),('Противопоказания',2),('Уход',3),('Предоплата',4)) v
  where not exists (select 1 from info);

-- Доступ: читать могут все, менять только вошедший мастер
do $$
declare t text;
begin
  foreach t in array array['settings','tabs','categories','photos','prices','sales','info'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "public read" on %I', t);
    execute format('drop policy if exists "admin write" on %I', t);
    execute format('create policy "public read" on %I for select using (true)', t);
    execute format('create policy "admin write" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Хранилище фото
insert into storage.buckets (id, name, public) values ('photos','photos', true) on conflict do nothing;
drop policy if exists "photos public read" on storage.objects;
drop policy if exists "photos admin write" on storage.objects;
create policy "photos public read" on storage.objects for select using (bucket_id = 'photos');
create policy "photos admin write" on storage.objects for all to authenticated
  using (bucket_id = 'photos') with check (bucket_id = 'photos');

-- Права для ролей сайта (в новых проектах Supabase их нужно выдавать явно)
grant usage on schema public to anon, authenticated;
grant select on settings, tabs, categories, photos, prices, sales, info to anon, authenticated;
grant insert, update, delete on settings, tabs, categories, photos, prices, sales, info to authenticated;
