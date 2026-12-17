import horariosService from '../services/horariosService';
import diasService from '../services/diasService';

// Horario y días de atención de un comercio.
//
// Los catálogos /horarios/ y /dias/ todavía piden sesión, pero la tienda de
// un comercio es pública. Sin sesión se usan sus valores conocidos (cargados
// en dev el 2026-07-22 y estables desde entonces): días 1–7 = lunes a domingo
// y horarios 1–24 = "00:00" a "23:00" (id − 1). Con sesión se leen de la API.

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

const horaPorDefecto = (id) => {
  const n = Number(id) - 1;
  return n >= 0 && n < 24 ? `${String(n).padStart(2, '0')}:00` : '';
};

let catalogos = null;

/** { horas: {id: "08:00"}, dias: {id: "Lunes"} } desde la API, o null si no se puede. */
export async function cargarCatalogosAtencion() {
  if (catalogos) return catalogos;
  try {
    const [h, d] = await Promise.all([horariosService.getAll(50, 0), diasService.getAll(10, 0)]);
    const mapa = (resp, campo) =>
      Object.fromEntries((resp?.data ?? resp ?? []).map((x) => [x.id, x[campo]]));
    catalogos = { horas: mapa(h, 'hora'), dias: mapa(d, 'dia') };
    return catalogos;
  } catch {
    return null; // sin sesión: se usan los valores conocidos
  }
}

/** "08:00 a 18:00" o '' si falta el dato. */
export function textoHorario(comercio, cat) {
  const desde = cat?.horas?.[comercio?.hora_desde_id] || horaPorDefecto(comercio?.hora_desde_id);
  const hasta = cat?.horas?.[comercio?.hora_hasta_id] || horaPorDefecto(comercio?.hora_hasta_id);
  return desde && hasta ? `${desde} a ${hasta}` : '';
}

/** "Lunes a Sábado" o '' si falta el dato. */
export function textoDias(comercio, cat) {
  const nombre = (id) => cat?.dias?.[id] || DIAS[Number(id) - 1] || '';
  const desde = nombre(comercio?.atencion_dia_desde_id);
  const hasta = nombre(comercio?.atencion_dia_hasta_id);
  if (!desde || !hasta) return '';
  return desde === hasta ? desde : `${desde} a ${hasta}`;
}

const ZONA_AR = 'America/Argentina/Buenos_Aires';
const DIA_EN = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

/** Hora "08:00" → 8, o null. */
const aHora = (texto) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(texto || '');
  return m ? Number(m[1]) + Number(m[2]) / 60 : null;
};

/** Día 1–7 (lunes a domingo) de un id del catálogo. */
const aDia = (id, cat) => {
  const nombre = cat?.dias?.[id];
  const i = nombre ? DIAS.indexOf(nombre) : -1;
  if (i >= 0) return i + 1;
  const n = Number(id);
  return n >= 1 && n <= 7 ? n : null;
};

/** Día (1–7) y hora decimal de ahora en Argentina. */
function ahoraEnArgentina(fecha) {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: ZONA_AR,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(fecha)
      .map((p) => [p.type, p.value])
  );
  return { dia: DIA_EN[partes.weekday], hora: Number(partes.hour) + Number(partes.minute) / 60 };
}

/**
 * ¿El comercio está abierto ahora, según su horario y días de atención (hora
 * de Argentina)? true / false, o null si faltan datos. Soporta rangos que dan
 * la vuelta ("Viernes a Lunes", "20:00 a 02:00": lo de después de medianoche
 * cuenta como del día anterior).
 */
export function abiertoAhora(comercio, cat, fecha = new Date()) {
  const desde = aHora(cat?.horas?.[comercio?.hora_desde_id] || horaPorDefecto(comercio?.hora_desde_id));
  const hasta = aHora(cat?.horas?.[comercio?.hora_hasta_id] || horaPorDefecto(comercio?.hora_hasta_id));
  const diaDesde = aDia(comercio?.atencion_dia_desde_id, cat);
  const diaHasta = aDia(comercio?.atencion_dia_hasta_id, cat);
  if (desde === null || hasta === null || !diaDesde || !diaHasta || desde === hasta) return null;

  const enRangoDias = (d) => (diaDesde <= diaHasta ? d >= diaDesde && d <= diaHasta : d >= diaDesde || d <= diaHasta);
  const { dia, hora } = ahoraEnArgentina(fecha);

  if (desde < hasta) return enRangoDias(dia) && hora >= desde && hora < hasta;
  // Pasa la medianoche: de `desde` a 24 es de hoy; de 0 a `hasta`, de ayer
  if (hora >= desde) return enRangoDias(dia);
  if (hora < hasta) return enRangoDias(dia === 1 ? 7 : dia - 1);
  return false;
}
