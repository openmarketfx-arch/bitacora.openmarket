-- ============================================================
-- Mi libro: notas de estudio y galería de casos
--
-- * libro_temas    los temas con los que el usuario organiza sus notas.
-- * libro_notas    observaciones y casos de estudio, con el método de casos: contexto →
--                  observación → análisis → lección → regla. Cada una tiene un estado
--                  (hipótesis, en prueba, confirmada, descartada) y entra en un repaso
--                  espaciado (proxima_revision, repasos).
-- * libro_casos    la galería: un registro por caso, con fotos y notas cortas. Son otra cosa
--                  que las notas de estudio.
-- * libro_imagenes las fotos de una nota o de un caso (una u otro, nunca los dos).
--
-- Borrar un tema no borra sus notas: pasan a "sin tema". Las fotos viven en el bucket privado
-- libro-imagenes, con el user_id como primer segmento de la ruta.
-- Idempotente: se puede ejecutar más de una vez.
-- ============================================================

create table if not exists public.libro_temas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  nombre      text not null check (char_length(btrim(nombre)) between 1 and 60),
  color       text not null default 'azul',
  created_at  timestamptz not null default now()
);
create unique index if not exists libro_temas_user_nombre_key on public.libro_temas (user_id, lower(nombre));

create table if not exists public.libro_notas (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  tema_id          uuid references public.libro_temas(id) on delete set null,
  tipo             text not null default 'observacion' check (tipo in ('observacion', 'caso_estudio')),
  estado           text not null default 'hipotesis'
                     check (estado in ('hipotesis', 'en_prueba', 'confirmada', 'descartada')),
  titulo           text not null check (char_length(btrim(titulo)) between 1 and 120),
  contexto         text not null default '' check (char_length(contexto) <= 4000),
  observacion      text not null default '' check (char_length(observacion) <= 4000),
  analisis         text not null default '' check (char_length(analisis) <= 4000),
  leccion          text not null default '' check (char_length(leccion) <= 4000),
  accion           text not null default '' check (char_length(accion) <= 4000),
  pregunta         text not null default '' check (char_length(pregunta) <= 300),
  fijada           boolean not null default false,
  -- Repaso espaciado: cuántos repasos seguidos acertó y cuándo toca el siguiente.
  repasos          smallint not null default 0 check (repasos >= 0),
  proxima_revision date,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists libro_notas_user_tema_idx on public.libro_notas (user_id, tema_id);
create index if not exists libro_notas_user_repaso_idx on public.libro_notas (user_id, proxima_revision)
  where proxima_revision is not null;

create table if not exists public.libro_casos (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  tema_id      uuid references public.libro_temas(id) on delete set null,
  titulo       text not null check (char_length(btrim(titulo)) between 1 and 120),
  fecha_caso   date,
  notas_cortas text[] not null default '{}' check (cardinality(notas_cortas) <= 30),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists libro_casos_user_tema_idx on public.libro_casos (user_id, tema_id);

create table if not exists public.libro_imagenes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  nota_id     uuid references public.libro_notas(id) on delete cascade,
  caso_id     uuid references public.libro_casos(id) on delete cascade,
  ruta        text not null unique,
  pie         text not null default '' check (char_length(pie) <= 300),
  orden       integer not null default 0,
  created_at  timestamptz not null default now(),
  constraint libro_imagenes_un_dueno check (num_nonnulls(nota_id, caso_id) = 1)
);
create index if not exists libro_imagenes_nota_idx on public.libro_imagenes (nota_id) where nota_id is not null;
create index if not exists libro_imagenes_caso_idx on public.libro_imagenes (caso_id) where caso_id is not null;
create index if not exists libro_imagenes_user_idx on public.libro_imagenes (user_id);

-- ---------- RLS ----------
alter table public.libro_temas    enable row level security;
alter table public.libro_notas    enable row level security;
alter table public.libro_casos    enable row level security;
alter table public.libro_imagenes enable row level security;

drop policy if exists libro_temas_select on public.libro_temas;
create policy libro_temas_select on public.libro_temas
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists libro_temas_insert on public.libro_temas;
create policy libro_temas_insert on public.libro_temas
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists libro_temas_update on public.libro_temas;
create policy libro_temas_update on public.libro_temas
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists libro_temas_delete on public.libro_temas;
create policy libro_temas_delete on public.libro_temas
  for delete to authenticated using (user_id = (select auth.uid()));

-- Una nota o un caso solo puede colgar de un tema propio.
drop policy if exists libro_notas_select on public.libro_notas;
create policy libro_notas_select on public.libro_notas
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists libro_notas_insert on public.libro_notas;
create policy libro_notas_insert on public.libro_notas
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (tema_id is null or exists (
      select 1 from public.libro_temas t where t.id = tema_id and t.user_id = (select auth.uid())))
  );
drop policy if exists libro_notas_update on public.libro_notas;
create policy libro_notas_update on public.libro_notas
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (tema_id is null or exists (
      select 1 from public.libro_temas t where t.id = tema_id and t.user_id = (select auth.uid())))
  );
drop policy if exists libro_notas_delete on public.libro_notas;
create policy libro_notas_delete on public.libro_notas
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists libro_casos_select on public.libro_casos;
create policy libro_casos_select on public.libro_casos
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists libro_casos_insert on public.libro_casos;
create policy libro_casos_insert on public.libro_casos
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (tema_id is null or exists (
      select 1 from public.libro_temas t where t.id = tema_id and t.user_id = (select auth.uid())))
  );
drop policy if exists libro_casos_update on public.libro_casos;
create policy libro_casos_update on public.libro_casos
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (tema_id is null or exists (
      select 1 from public.libro_temas t where t.id = tema_id and t.user_id = (select auth.uid())))
  );
drop policy if exists libro_casos_delete on public.libro_casos;
create policy libro_casos_delete on public.libro_casos
  for delete to authenticated using (user_id = (select auth.uid()));

-- Una foto solo puede colgar de una nota o un caso propios.
drop policy if exists libro_imagenes_select on public.libro_imagenes;
create policy libro_imagenes_select on public.libro_imagenes
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists libro_imagenes_insert on public.libro_imagenes;
create policy libro_imagenes_insert on public.libro_imagenes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (nota_id is null or exists (
      select 1 from public.libro_notas n where n.id = nota_id and n.user_id = (select auth.uid())))
    and (caso_id is null or exists (
      select 1 from public.libro_casos c where c.id = caso_id and c.user_id = (select auth.uid())))
  );
drop policy if exists libro_imagenes_update on public.libro_imagenes;
create policy libro_imagenes_update on public.libro_imagenes
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists libro_imagenes_delete on public.libro_imagenes;
create policy libro_imagenes_delete on public.libro_imagenes
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- Storage: fotos privadas, <user_id>/<archivo> ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'libro-imagenes',
  'libro-imagenes',
  false,
  5242880, -- 5 MB
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists libro_imagenes_obj_select on storage.objects;
create policy libro_imagenes_obj_select on storage.objects
  for select to authenticated
  using (bucket_id = 'libro-imagenes' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists libro_imagenes_obj_insert on storage.objects;
create policy libro_imagenes_obj_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'libro-imagenes' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists libro_imagenes_obj_update on storage.objects;
create policy libro_imagenes_obj_update on storage.objects
  for update to authenticated
  using (bucket_id = 'libro-imagenes' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists libro_imagenes_obj_delete on storage.objects;
create policy libro_imagenes_obj_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'libro-imagenes' and (storage.foldername(name))[1] = (select auth.uid())::text);
