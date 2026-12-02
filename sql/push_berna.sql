-- Avisos push a Berna: (1) llega una propiedad nueva por dar de alta, (2) un lead se venció sin contacto y hay que reasignarlo.
-- Solo agrega una tabla, funciones, un trigger y una tarea programada; no modifica ni borra datos de leads ni de listings.
-- No hay nada que editar: el secreto se lee de la función avisar_lead_push que ya creaste con sql/push_avisos.sql.
-- Córrelo en PARTES separadas en el SQL Editor (cada bloque numerado por separado).

-- ===== PARTE 1 · tabla para no avisar dos veces lo mismo =====
create table if not exists public.avisos_berna (
  id uuid primary key default gen_random_uuid(),
  tipo text not null,
  ref_id text not null,
  ref_ts timestamptz not null,
  creado_en timestamptz not null default now(),
  unique (tipo, ref_id, ref_ts)
);
alter table public.avisos_berna enable row level security;
drop policy if exists "avisos_berna_all" on public.avisos_berna;
create policy "avisos_berna_all" on public.avisos_berna for all using (true) with check (true);

-- ===== PARTE 1b · lee el secreto de push (el mismo que ya usa avisar_lead_push) =====
create or replace function public.push_secreto() returns text
language sql stable security definer set search_path = public, pg_catalog as $fn$
  select substring(prosrc from 'x-push-secret'',''([^'']+)''') from pg_proc where proname = 'avisar_lead_push' limit 1
$fn$;

-- ===== PARTE 2 · minutos hábiles (lunes a viernes, 9:00 a 18:00, hora de Guadalajara) =====
create or replace function public.minutos_habiles(a timestamptz, b timestamptz) returns integer
language plpgsql immutable as $fn$
declare
  la timestamp := a at time zone 'America/Mexico_City';
  lb timestamp := b at time zone 'America/Mexico_City';
  d date := la::date;
  tot numeric := 0;
  ini timestamp; fin timestamp; x timestamp; y timestamp;
begin
  if a is null or b is null or lb <= la then return 0; end if;
  while d <= lb::date loop
    if extract(isodow from d) between 1 and 5 then
      ini := d + time '09:00'; fin := d + time '18:00';
      x := greatest(ini, la); y := least(fin, lb);
      if y > x then tot := tot + extract(epoch from (y - x)) / 60; end if;
    end if;
    d := d + 1;
  end loop;
  return floor(tot)::integer;
end $fn$;

-- ===== PARTE 3 · aviso de propiedad nueva (cuando un asesor envía un listing) =====
create or replace function public.avisar_listing_berna() returns trigger
language plpgsql security definer set search_path = public as $fn$
begin
  if new.estatus in ('nuevo','verificacion','ficha')
     and (tg_op = 'INSERT' or old.estatus is distinct from new.estatus)
     and (tg_op = 'INSERT' or old.estatus not in ('nuevo','verificacion','ficha')) then
    perform net.http_post(
      url := 'https://xshhjvdmkuqesdlvczbb.supabase.co/functions/v1/push-lead',
      headers := jsonb_build_object('Content-Type','application/json','x-push-secret',public.push_secreto()),
      body := jsonb_build_object('asesor','Berna','titulo','Nueva propiedad por dar de alta',
        'cuerpo', coalesce(new.asesor,'Un asesor') || ' envió: ' || coalesce(nullif(new.titulo,''),'Sin título'),
        'url','/listings/','tag','listing-' || new.id::text)
    );
  end if;
  return new;
exception when others then
  return new;
end $fn$;

drop trigger if exists listings_aviso_berna on public.listings;
create trigger listings_aviso_berna after insert or update of estatus on public.listings
  for each row execute function public.avisar_listing_berna();

-- ===== PARTE 4 · aviso de lead vencido (30 min hábiles sin primer contacto) =====
create or replace function public.avisar_vencidos() returns integer
language plpgsql security definer set search_path = public as $fn$
declare r record; n integer := 0; nuevo uuid;
begin
  for r in
    select l.id, l.nombre, l.asesor, l.proyecto, l.asignado_en
    from public.leads l
    where l.asignado_en >= timestamptz '2026-11-30 00:00:00-06'
      and l.primer_contacto_en is null
      and l.asesor is not null
      and not coalesce((to_jsonb(l)->>'venta')::boolean,false)
      and not coalesce((to_jsonb(l)->>'apartado')::boolean,false)
      and not coalesce((to_jsonb(l)->>'perdido')::boolean,false)
      and not coalesce((to_jsonb(l)->>'futuro')::boolean,false)
      and public.minutos_habiles(l.asignado_en, now()) > 30
  loop
    insert into public.avisos_berna (tipo, ref_id, ref_ts) values ('vencido', r.id::text, r.asignado_en)
      on conflict do nothing returning id into nuevo;
    if nuevo is not null then
      perform net.http_post(
        url := 'https://xshhjvdmkuqesdlvczbb.supabase.co/functions/v1/push-lead',
        headers := jsonb_build_object('Content-Type','application/json','x-push-secret',public.push_secreto()),
        body := jsonb_build_object('asesor','Berna','titulo','Lead por reasignar',
          'cuerpo', coalesce(nullif(r.nombre,''),'Sin nombre') || ' (' || coalesce(r.asesor,'') || ') lleva más de 30 min hábiles sin contacto.' ||
                    case when r.proyecto is not null then ' · ' || r.proyecto else '' end,
          'url','/leads/','tag','vencido-' || r.id::text)
      );
      n := n + 1; nuevo := null;
    end if;
  end loop;
  return n;
end $fn$;

-- ===== PARTE 5 · marcar como ya avisados los leads que HOY ya están vencidos (así Berna no recibe un aluvión de avisos viejos) =====
insert into public.avisos_berna (tipo, ref_id, ref_ts)
select 'vencido', l.id::text, l.asignado_en
from public.leads l
where l.asignado_en >= timestamptz '2026-11-30 00:00:00-06'
  and l.primer_contacto_en is null
  and l.asesor is not null
  and public.minutos_habiles(l.asignado_en, now()) > 30
on conflict do nothing;

-- ===== PARTE 6 · revisar cada 5 minutos (activa antes la extensión pg_cron en Database → Extensions si no está) =====
create extension if not exists pg_cron;
select cron.schedule('avisar-vencidos', '*/5 * * * *', 'select public.avisar_vencidos()');
