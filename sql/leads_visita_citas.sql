-- Corrida 1 (solo ver): leads con cita realizada registrada que siguen sin estar en Visita
select l.id, l.nombre, l.asesor, l.proyecto, c.fecha
from public.leads l
join public.citas c on c.lead_id = l.id and c.estatus = 'realizada' and c.anulada = false
where coalesce(l.visita,false) = false
order by c.fecha desc;

-- Corrida 2 (corrige): solo agrega Visita (y Cita) a esos leads; no quita nada
update public.leads l
set cita = true, visita = true, nc = false,
    visita_fecha = coalesce(l.visita_fecha, x.fecha::date)
from (
  select lead_id, max(fecha) as fecha
  from public.citas
  where estatus = 'realizada' and anulada = false and lead_id is not null
  group by lead_id
) x
where x.lead_id = l.id and coalesce(l.visita,false) = false;
