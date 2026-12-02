// Fechas que devuelve la API (ISO, con o sin hora). Si no se puede leer, se
// devuelve el texto tal cual.

const leer = (valor) => {
  if (!valor) return null;
  // "2026-12-15" sin hora: se toma como fecha local, no UTC (si no, en
  // Argentina se ve el día anterior)
  const soloFecha = /^\d{4}-\d{2}-\d{2}$/.test(String(valor));
  const fecha = soloFecha ? new Date(`${valor}T00:00:00`) : new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
};

/** "15/12/2026" */
export function formatearFechaCorta(valor) {
  const f = leer(valor);
  return f ? f.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : String(valor || '');
}

/** "15/12 14:30" (sin año si es este año) */
export function formatearFechaHora(valor) {
  const f = leer(valor);
  if (!f) return String(valor || '');
  const mismoAnio = f.getFullYear() === new Date().getFullYear();
  const fecha = f.toLocaleDateString('es-AR', mismoAnio ? { day: '2-digit', month: '2-digit' } : { day: '2-digit', month: '2-digit', year: 'numeric' });
  const hora = f.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  return `${fecha} ${hora}`;
}

/** "2026-12-15" de hoy, para el mínimo de un <input type="date">. */
export function hoyISO() {
  const h = new Date();
  const dos = (n) => String(n).padStart(2, '0');
  return `${h.getFullYear()}-${dos(h.getMonth() + 1)}-${dos(h.getDate())}`;
}
