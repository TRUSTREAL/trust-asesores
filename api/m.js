// Micrositio de proyecto: /m/<proyecto>?a=<asesor>
// Devuelve la página con los datos de vista previa (WhatsApp, etc.) ya escritos; el contenido lo arma /proyecto/app.js en el navegador.
const SB = "https://xshhjvdmkuqesdlvczbb.supabase.co/rest/v1/";
const KEY = "sb_publishable_5erZfpELyuncW1nrReTaZw_BQj0bc-P";
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const get = async p => { const r = await fetch(SB + p, { headers: { apikey: KEY, Authorization: "Bearer " + KEY } }); return r.ok ? r.json() : []; };

module.exports = async (req, res) => {
  const id = String((req.query && req.query.id) || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 60);
  let titulo = "TRUST realtor®", desc = "Conoce el proyecto: galería, disponibilidad, ubicación y forma de pago.", imagen = "";
  if (id) {
    try {
      const e = encodeURIComponent(id);
      const [P, M, C] = await Promise.all([get("proyectos?select=nombre,zona,ubicacion,giro&id=eq." + e), get("proyecto_micrositio?select=datos&proyecto_id=eq." + e), get("proyecto_cotizacion?select=slots&proyecto_id=eq." + e)]);
      const p = P[0], d = (M[0] && M[0].datos) || {}, og = d.og || {}, S = (C[0] && C[0].slots) || {};
      if (p) {
        const zona = p.zona || p.ubicacion || "";
        titulo = og.titulo || (p.nombre + (zona ? " · " + zona : ""));
        if (og.desc) desc = og.desc;
        imagen = og.url || ((S.p2_cover || S.portada || {}).url) || "";
      }
    } catch (err) { /* sin datos: se sirve la página con la vista previa genérica */ }
  }
  const host = "https://" + (req.headers["x-forwarded-host"] || req.headers.host || "trust-asesores.vercel.app");
  const url = host + "/m/" + id;
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="TRUST realtor®">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
${imagen ? `<meta property="og:image" content="${esc(imagen)}">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:image" content="${esc(imagen)}">` : ""}
<meta property="og:locale" content="es_MX">
<link rel="icon" href="/icon-192.png">
<link href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;1,400&family=Poppins:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/proyecto/app.css?v=7">
</head>
<body>
<div class="pg" id="pg"><div class="msg">Cargando…</div></div>
<div class="vid" id="vid" hidden role="dialog" aria-label="Video del proyecto"><button class="x" id="vx" aria-label="Cerrar video"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="fr" id="vfr"></div></div>
<script>window.TRUST_PROYECTO=${JSON.stringify(id)};</script>
<script src="/proyecto/app.js?v=7"></script>
</body>
</html>
`;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=600");
  res.status(200).send(html);
};
