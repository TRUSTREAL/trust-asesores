-- Mis leads como espacio de trabajo: próximo paso, cita agendada y bitácora de seguimiento.
-- Solo agrega columnas y una tabla; no modifica ni borra datos existentes de leads.
-- Mientras no se corra, Mis leads se queda con la pantalla anterior.
-- Al correrlo, la pantalla nueva queda en vista previa: solo la ven los administradores (SOLO_ADMIN en leads/trabajo.js).

alter table public.leads add column if not exists proximo_en date;           -- día del próximo paso (seguimiento)
alter table public.leads add column if not exists proximo_nota text;         -- qué sigue
alter table public.leads add column if not exists cita_en timestamptz;       -- cita agendada (control del asesor): día y hora
alter table public.leads add column if not exists cita_lugar text;           -- dónde es la cita agendada
alter table public.leads add column if not exists atendido_en timestamptz;   -- última vez que el asesor registró qué pasó con el lead

create index if not exists leads_proximo on public.leads (asesor, proximo_en);

-- Bitácora: un renglón cada vez que el asesor registra qué pasó o programa el siguiente paso.
create table if not exists public.lead_seguimientos (
  id uuid primary key default gen_random_uuid(),
  creado_en timestamptz not null default now(),
  lead_id bigint not null references public.leads(id) on delete cascade,
  asesor text not null,          -- quién lo registró
  canal text,                    -- 'whatsapp' | 'llamada' | null
  resultado text not null,       -- 'no_contesto' | 'hablamos' | 'cita' | 'no_interesa' | 'mas_adelante' | 'cita_hecha' | 'cita_no' | 'programado' | 'reactivado' | 'etapa'
  nota text,
  proximo_en date                -- el próximo paso que quedó programado en ese momento
);
create index if not exists lead_seg_lead on public.lead_seguimientos (lead_id, creado_en desc);
create index if not exists lead_seg_asesor on public.lead_seguimientos (asesor, creado_en desc);

alter table public.lead_seguimientos enable row level security;
drop policy if exists "lead_seg_all" on public.lead_seguimientos;
create policy "lead_seg_all" on public.lead_seguimientos for all using (true) with check (true);
