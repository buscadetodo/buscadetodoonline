import { abiertoAhora } from './atencion';

// ids del catálogo conocido: horario id = hora + 1; días 1 = lunes … 7 = domingo
const comercio = (desde, hasta, diaDesde, diaHasta) => ({
  hora_desde_id: desde + 1,
  hora_hasta_id: hasta + 1,
  atencion_dia_desde_id: diaDesde,
  atencion_dia_hasta_id: diaHasta,
});
// Argentina es UTC-3 todo el año
const ar = (iso) => new Date(`${iso}-03:00`);

describe('abiertoAhora', () => {
  const lunASab = comercio(8, 18, 1, 6);

  it('abierto un miércoles a las 10', () => {
    expect(abiertoAhora(lunASab, null, ar('2026-12-16T10:00:00'))).toBe(true);
  });
  it('cerrado a las 18 en punto y a la mañana temprano', () => {
    expect(abiertoAhora(lunASab, null, ar('2026-12-16T18:00:00'))).toBe(false);
    expect(abiertoAhora(lunASab, null, ar('2026-12-16T07:59:00'))).toBe(false);
  });
  it('cerrado el domingo', () => {
    expect(abiertoAhora(lunASab, null, ar('2026-12-20T10:00:00'))).toBe(false);
  });
  it('días que dan la vuelta: viernes a lunes', () => {
    const c = comercio(8, 18, 5, 1);
    expect(abiertoAhora(c, null, ar('2026-12-20T10:00:00'))).toBe(true); // domingo
    expect(abiertoAhora(c, null, ar('2026-12-16T10:00:00'))).toBe(false); // miércoles
  });
  it('horario que pasa la medianoche cuenta como del día anterior', () => {
    const c = comercio(20, 2, 1, 5); // lunes a viernes, 20 a 02
    expect(abiertoAhora(c, null, ar('2026-12-19T01:00:00'))).toBe(true); // sábado 1 am = viernes a la noche
    expect(abiertoAhora(c, null, ar('2026-12-20T01:00:00'))).toBe(false); // domingo 1 am = sábado
  });
  it('null si faltan datos', () => {
    expect(abiertoAhora({}, null)).toBeNull();
  });
  it('usa los nombres del catálogo de la API cuando los hay', () => {
    const cat = { horas: { 10: '09:30', 11: '17:00' }, dias: { 1: 'Lunes', 2: 'Viernes' } };
    const c = { hora_desde_id: 10, hora_hasta_id: 11, atencion_dia_desde_id: 1, atencion_dia_hasta_id: 2 };
    expect(abiertoAhora(c, cat, ar('2026-12-16T09:45:00'))).toBe(true); // miércoles
    expect(abiertoAhora(c, cat, ar('2026-12-16T09:15:00'))).toBe(false);
  });
});
