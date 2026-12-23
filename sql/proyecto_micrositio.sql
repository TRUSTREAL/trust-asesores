-- Micrositio de proyecto para prospectos: configuración que se captura en Admin › Inventario › Micrositio.
-- Solo agrega una tabla nueva y la fila inicial de Lázaro; no modifica datos existentes.
create table if not exists public.proyecto_micrositio (
  proyecto_id text primary key,
  activo boolean not null default false,       -- true = la liga está viva y aparece el botón Micrositio a los asesores
  datos jsonb not null default '{}'::jsonb,    -- ubicación, puntos de interés, galería, plantas, vista previa de WhatsApp
  updated_at timestamptz not null default now()
);
alter table public.proyecto_micrositio enable row level security;
drop policy if exists "proyecto_micrositio_all" on public.proyecto_micrositio;
create policy "proyecto_micrositio_all" on public.proyecto_micrositio for all using (true) with check (true);

-- Lázaro: lo que hoy está fijo en el código pasa a ser editable desde Admin.
insert into public.proyecto_micrositio (proyecto_id, activo, datos) values ('lazaro', true, '{
  "ciudad": "Guadalajara",
  "direccion": "Calz. Lázaro Cárdenas 2718, Jardines del Bosque, 44520 Guadalajara, Jal.",
  "maps": "https://maps.app.goo.gl/Wc4aFGC4EadmAAyT8",
  "poi": [["Parque Arboledas", 1], ["Arcos del Milenio", 2], ["Expo Guadalajara", 5], ["Mercado de Abastos", 5]],
  "orden": ["Luna", "Día", "Eclipse", "La Paz"],
  "gal": {
    "p2_cover": {"g": "ext", "t": "Fachada"},
    "p2_6": {"g": "ext", "t": "Vista aérea"},
    "p2_7": {"g": "ext", "t": "Al atardecer"},
    "p2_1": {"g": "int", "t": "Estancia con terraza"},
    "p2_2": {"g": "int", "t": "Estancia y cocina"},
    "p2_3": {"g": "int", "t": "Recámara"},
    "p2_5": {"g": "int", "t": "Loft"},
    "p2_4": {"g": "no"},
    "p2_8": {"g": "no"}
  },
  "am": {
    "p4_hero": {"on": true, "t": "Terraza tapatía"},
    "p4_2": {"on": true, "t": "Gimnasio"},
    "p4_4": {"on": true, "t": "Lobby"},
    "p4_1": {"on": true, "t": "Terraza con comedor"},
    "p4_3": {"on": false}, "p4_5": {"on": false}, "p4_6": {"on": false}
  },
  "og": {"titulo": "Lázaro · Departamentos en Jardines del Bosque", "desc": "Preventa en Guadalajara. Conoce los departamentos, la ubicación y la forma de pago.", "url": "https://trust-asesores.vercel.app/lazaro/og-fachada.jpg"}
}'::jsonb)
on conflict (proyecto_id) do nothing;
