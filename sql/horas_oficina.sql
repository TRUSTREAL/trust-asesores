-- Nuevo sistema de Lead Management · Fase 4: las 15 horas (reloj de entrada y salida)
-- Solo agrega una tabla nueva; no modifica ni borra nada de leads ni de citas.
create table if not exists public.horas_oficina (
  id uuid primary key default gen_random_uuid(),
  asesor text not null,
  entrada timestamptz not null default now(),
  salida timestamptz,
  corregido_por text,
  created_at timestamptz not null default now()
);
create index if not exists horas_oficina_asesor on public.horas_oficina (asesor, entrada desc);
alter table public.horas_oficina enable row level security;
drop policy if exists "horas_oficina_all" on public.horas_oficina;
create policy "horas_oficina_all" on public.horas_oficina for all using (true) with check (true);
