-- Página pública de proyecto para prospectos: registro de ligas compartidas y abiertas.
-- Solo agrega una tabla nueva; no modifica datos existentes.
create table if not exists public.proyecto_ligas (
  id uuid primary key default gen_random_uuid(),
  creado_en timestamptz not null default now(),
  proyecto_id text not null,
  asesor text not null default '',          -- asesor dueño de la liga ('' = liga sin asesor)
  tipo text not null                        -- 'compartida' (picó el botón) | 'abierta' (un prospecto abrió la página)
);
create index if not exists proyecto_ligas_proy on public.proyecto_ligas (proyecto_id, tipo);
create index if not exists proyecto_ligas_asesor on public.proyecto_ligas (asesor, creado_en);

alter table public.proyecto_ligas enable row level security;
drop policy if exists "proyecto_ligas_all" on public.proyecto_ligas;
create policy "proyecto_ligas_all" on public.proyecto_ligas for all using (true) with check (true);
