-- Nuevo sistema de Lead Management · Fase 3: la fila
-- Solo agrega dos tablas nuevas; no modifica ni borra nada de leads.
create table if not exists public.fila_estado (
  asesor text primary key,
  estado text not null default 'disponible' check (estado in ('disponible','no_disponible','en_pausa')),
  nivel text not null default 'B' check (nivel in ('A','B','C')),
  perdon_semana date,
  nota text,
  actualizado_por text,
  actualizado_en timestamptz not null default now()
);

create table if not exists public.fila_asignaciones (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  lead_id bigint references public.leads(id) on delete set null,
  asesor text not null,
  ronda integer,
  pos integer,
  regimen text,
  origen text not null check (origen in ('sugerida','manual','reasignacion','fuera')),
  sugerido text,
  motivo text,
  fuera boolean not null default false,
  por text
);
create index if not exists fila_asig_fecha on public.fila_asignaciones (created_at desc);
create index if not exists fila_asig_asesor on public.fila_asignaciones (asesor, created_at);

alter table public.fila_estado enable row level security;
drop policy if exists "fila_estado_all" on public.fila_estado;
create policy "fila_estado_all" on public.fila_estado for all using (true) with check (true);

alter table public.fila_asignaciones enable row level security;
drop policy if exists "fila_asig_all" on public.fila_asignaciones;
create policy "fila_asig_all" on public.fila_asignaciones for all using (true) with check (true);

-- Carlos: en la fila, pero no disponible por el momento
insert into public.fila_estado (asesor, estado, actualizado_por) values ('Carlos','no_disponible','DG')
on conflict (asesor) do nothing;
