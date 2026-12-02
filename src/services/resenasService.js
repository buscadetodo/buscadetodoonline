import httpClient from '../api/httpClient';

/**
 * Reseñas y denuncias (R-005, bloque 4).
 *
 * Reseñas: solo quien tuvo un pedido entregado o un flete realizado con esa
 * persona (la API lo valida: 403 `resena_no_habilitada`, 409 `resena_duplicada`).
 *   POST /resenas/                  { pedido_id | solicitud_flete_id, puntaje 1-5, texto ≤500 }
 *   GET  /resenas/?mayorista_id= | minorista_id= | transportista_id=   (pública, un filtro)
 *        → [{ id, ..., puntaje, texto, creado, autor_nombre }]
 *   PUT  /resenas/{id}/ocultar      admin; body opcional { oculta: false } para volver a mostrarla
 *
 * Denuncias:
 *   POST /denuncias/  { tipo: resena|mayorista|minorista|transportista|producto, id, motivo }
 *                     404 `objetivo_no_encontrado`, 429 (unas 10 por hora)
 *   GET  /denuncias/?tipo=   admin
 */
export const RESENA_TEXTO_MAX = 500;

const lista = (resp) => {
  const d = resp?.data ?? resp;
  return Array.isArray(d) ? d : [];
};

const resenasService = {
  /** @param {'mayorista'|'minorista'|'transportista'} tipo */
  listar: async (tipo, id, { limit, offset } = {}) => {
    const params = { [`${tipo}_id`]: id };
    if (limit) params.limit = limit;
    if (offset) params.offset = offset;
    const response = await httpClient.get('/resenas/', { params });
    return lista(response.data);
  },

  /** @param {{pedido_id?: number, solicitud_flete_id?: number, puntaje: number, texto?: string}} datos */
  crear: async (datos) => {
    const response = await httpClient.post('/resenas/', datos);
    return response.data;
  },

  ocultar: async (id, oculta = true) => {
    const response = await httpClient.put(`/resenas/${id}/ocultar`, oculta ? {} : { oculta: false });
    return response.data;
  },

  denunciar: async ({ tipo, id, motivo }) => {
    const response = await httpClient.post('/denuncias/', { tipo, id: Number(id), motivo });
    return response.data;
  },

  listarDenuncias: async (tipo) => {
    const response = await httpClient.get('/denuncias/', { params: tipo ? { tipo } : {} });
    return lista(response.data);
  },
};

export default resenasService;
