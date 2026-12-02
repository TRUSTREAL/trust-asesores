-- Recibo de pago de comisión (Mis herramientas): folio consecutivo por año, asignado por la base de datos.
-- Los recibos se guardan en la tabla existente public.documentos (tipo = 'recibo'); no se toca ningún dato existente.

-- CORRIDA 1 ─ tabla del contador
create table if not exists public.recibos_folios (
  anio int primary key,
  ultimo int not null default 0
);
alter table public.recibos_folios enable row level security;

-- CORRIDA 2 ─ función que entrega el siguiente folio (correr SOLA, en otra corrida)
create or replace function public.siguiente_folio_recibo(p_anio int)
returns int
language plpgsql
security definer
set search_path = public
as $fn$
declare n int;
begin
  insert into public.recibos_folios as r (anio, ultimo) values (p_anio, 1)
  on conflict (anio) do update set ultimo = r.ultimo + 1
  returning r.ultimo into n;
  return n;
end;
$fn$;

grant execute on function public.siguiente_folio_recibo(int) to anon, authenticated;
