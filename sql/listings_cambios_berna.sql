-- Aviso push a Berna también cuando un asesor corrige/edita una propiedad (nueva o ya publicada).
-- Reemplaza la función y el trigger de sql/push_berna.sql. No toca datos existentes.
-- Córrelo en 2 corridas separadas en el SQL Editor.

-- ===== CORRIDA 1 · función =====
create or replace function public.avisar_listing_berna() returns trigger
language plpgsql security definer set search_path = public as $fn$
declare nuevo_envio boolean; cambios boolean;
begin
  nuevo_envio := new.estatus in ('nuevo','verificacion','ficha')
     and (tg_op = 'INSERT' or (old.estatus is distinct from new.estatus and old.estatus not in ('nuevo','verificacion','ficha')));
  cambios := tg_op = 'UPDATE' and coalesce(new.correcciones,0) > coalesce(old.correcciones,0);
  if nuevo_envio or cambios then
    perform net.http_post(
      url := 'https://xshhjvdmkuqesdlvczbb.supabase.co/functions/v1/push-lead',
      headers := jsonb_build_object('Content-Type','application/json','x-push-secret',public.push_secreto()),
      body := jsonb_build_object('asesor','Berna',
        'titulo', case when nuevo_envio then 'Nueva propiedad por dar de alta' else 'Propiedad con cambios' end,
        'cuerpo', coalesce(new.asesor,'Un asesor') || case when nuevo_envio then ' envió: ' else ' hizo cambios en: ' end || coalesce(nullif(new.titulo,''),'Sin título'),
        'url','/listings/','tag','listing-' || new.id::text || '-' || coalesce(new.correcciones,0)::text)
    );
  end if;
  return new;
exception when others then
  return new;
end $fn$;

-- ===== CORRIDA 2 · trigger (ahora también escucha las correcciones) =====
drop trigger if exists listings_aviso_berna on public.listings;
create trigger listings_aviso_berna after insert or update of estatus, correcciones on public.listings
  for each row execute function public.avisar_listing_berna();
