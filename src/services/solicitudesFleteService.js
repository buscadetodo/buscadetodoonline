import httpClient from '../api/httpClient';

/**
 * Solicitudes de flete (R-005, bloque 3).
 *
 *   POST /solicitudes-flete/              { transportista_id?, pedido_id?, origen, partido_origen_id, destino,
 *                                           partido_destino_id, carga, refrigerado: 'y'|'n', nota?, fecha? }
 *                                         con transportista_id es directa; sin él, abierta (la ven los
 *                                         fleteros que cubren el partido de origen)
 *   GET  /solicitudes-flete/?como=solicitante|fletero&estado=&limit=&offset=
 *   GET  /solicitudes-flete/{id}
 *   PUT  /solicitudes-flete/{id}/estado   { estado, motivo? }
 *   GET  /solicitudes-flete/{id}/mensajes  solo las partes (el fletero no asignado recibe 403)
 *   POST /solicitudes-flete/{id}/mensajes  { mensaje }
 *
 * Estados: pedida → aceptada | rechazada | cancelada; aceptada → realizada | cancelada.
 * Una abierta no se rechaza: la acepta un fletero y queda asignado.
 *
 * Devolución 02/12: listado y detalle traen transportista_nombre / transportista_apellido
 * (null sin fletero) y resena_id. Un segundo flete activo para el mismo pedido_id → 409
 * flete_en_curso. pedido_id lo puede mandar el comprador o el comercio del pedido.
 */
export const ESTADOS_FLETE = {
  pedida: { texto: 'Pedida', descripcion: 'Esperando que un fletero la acepte', clase: 'pendiente' },
  aceptada: { texto: 'Aceptada', descripcion: 'El fletero la tomó: coordinen por mensaje', clase: 'en-curso' },
  realizada: { texto: 'Realizada', descripcion: 'Flete hecho', clase: 'ok' },
  rechazada: { texto: 'Rechazada', descripcion: 'El fletero no la puede tomar', clase: 'mal' },
  cancelada: { texto: 'Cancelada', descripcion: 'La canceló quien la pidió', clase: 'mal' },
};

/** Nombre de la persona del fletero asignado (vacío si todavía no hay). */
export const nombreFleteroAsignado = (s = {}) =>
  [s.transportista_nombre, s.transportista_apellido].filter(Boolean).join(' ').trim();

const lista = (resp) => {
  const d = resp?.data ?? resp;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.items)) return d.items;
  return [];
};
const dato = (resp) => resp?.data ?? resp;

const solicitudesFleteService = {
  crear: async (datos) => dato((await httpClient.post('/solicitudes-flete/', datos)).data),

  /** @param {{como?: 'solicitante'|'fletero', estado?: string, limit?: number, offset?: number}} filtros */
  listar: async ({ como = 'solicitante', estado, limit, offset } = {}) => {
    const params = { como };
    if (estado) params.estado = estado;
    if (limit) params.limit = limit;
    if (offset) params.offset = offset;
    return lista((await httpClient.get('/solicitudes-flete/', { params })).data);
  },

  obtener: async (id) => dato((await httpClient.get(`/solicitudes-flete/${id}`)).data),

  cambiarEstado: async (id, estado, motivo) => {
    const body = { estado };
    if (motivo) body.motivo = motivo;
    return dato((await httpClient.put(`/solicitudes-flete/${id}/estado`, body)).data);
  },

  mensajes: async (id) => lista((await httpClient.get(`/solicitudes-flete/${id}/mensajes`)).data),

  enviarMensaje: async (id, mensaje) =>
    dato((await httpClient.post(`/solicitudes-flete/${id}/mensajes`, { mensaje })).data),
};

export default solicitudesFleteService;
