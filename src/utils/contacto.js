// Datos de contacto de comercios y fleteros (R-005, bloque 1).
//
// La API guarda el WhatsApp solo con dígitos, de 10 a 13. Un número argentino
// cargado como 10 dígitos (código de área sin 0 + número sin 15) se completa
// con 549 para armar el link de wa.me.

export const WHATSAPP_AYUDA = 'Con código de área, sin 0 ni 15. Ej.: 1123456789';

/** Deja solo los dígitos. */
export const soloDigitos = (valor) => String(valor ?? '').replace(/\D/g, '');

/** true si está vacío (el campo es opcional) o tiene entre 10 y 13 dígitos. */
export const esWhatsappValido = (valor) => {
  const d = soloDigitos(valor);
  return d === '' || (d.length >= 10 && d.length <= 13);
};

/** Número para wa.me: 10 dígitos → 549 + número; si ya trae el país, igual. */
export function numeroWhatsapp(valor) {
  const d = soloDigitos(valor);
  if (d.length < 10) return '';
  if (d.length === 10) return `549${d}`;
  if (d.startsWith('54') && !d.startsWith('549') && d.length === 12) return `549${d.slice(2)}`;
  return d;
}

/** Link de WhatsApp con un mensaje ya escrito, o '' si no hay número. */
export function linkWhatsapp(valor, texto = '') {
  const numero = numeroWhatsapp(valor);
  if (!numero) return '';
  return `https://wa.me/${numero}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;
}

/** "Lomas de Zamora, Buenos Aires" con lo que haya. */
export function textoUbicacion({ localidad, partido, provincia } = {}) {
  return [localidad, partido, provincia]
    .map((x) => String(x || '').trim())
    .filter((x, i, arr) => x && arr.indexOf(x) === i)
    .join(', ');
}

/** Campos de contacto y ubicación de un registro, listos para el body. */
export function payloadContacto(form) {
  const texto = (v) => String(v ?? '').trim() || null;
  const id = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
  return {
    whatsapp: soloDigitos(form.whatsapp) || null,
    email_contacto: texto(form.email_contacto),
    provincia_id: id(form.provincia_id),
    partido_id: id(form.partido_id),
    localidad: texto(form.localidad),
    codigo_postal: texto(form.codigo_postal),
  };
}

/**
 * Dirección del local (R-008, S.1) de una ficha o de los campos `comercio_*`
 * de un pedido con retiro. `prefijo` = 'comercio_' para el pedido.
 * Devuelve { calle: "Av. Gaspar Campos 1450", zona: "José C. Paz, Buenos Aires", referencia } o null sin calle.
 */
export function direccionLocal(datos = {}, prefijo = '') {
  const v = (k) => String(datos?.[`${prefijo}${k}`] ?? '').trim();
  const calle = [v('direccion_calle'), v('direccion_altura')].filter(Boolean).join(' ');
  if (!v('direccion_calle')) return null;
  return {
    calle,
    zona: textoUbicacion({ localidad: v('localidad'), partido: v('partido'), provincia: v('provincia') }),
    referencia: v('direccion_referencia'),
  };
}

/** Link de Google Maps que busca la dirección como texto (no pide clave ni coordenadas). */
export function linkComoLlegar(dir) {
  if (!dir?.calle) return '';
  const consulta = [dir.calle, dir.zona, 'Argentina'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}`;
}
