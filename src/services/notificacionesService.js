import httpClient from '../api/httpClient';

/**
 * Campana de notificaciones (R-006, aviso 12/12). Por usuario, no por perfil.
 * Hace falta estar logueado; no hace falta el email verificado.
 *
 *   GET /notificaciones/?no_leidas=true&limit=20  → [{ id, tipo, texto, link, leida: 'y'|'n', creado? }]
 *   GET /notificaciones/contador                  → { no_leidas }
 *   PUT /notificaciones/{id}/leida                → { id, leida: 'y' }  (de otro usuario: 404 notificacion_no_existe)
 *   PUT /notificaciones/leidas                    → { marcadas }
 *
 * Tipos de este corte: pedido_nuevo, pedido_estado, pedido_mensaje,
 * flete_aceptado. El texto no trae dirección, mail ni PIN, y quien hace la
 * acción no se notifica a sí mismo. El mail sigue saliendo aparte.
 */
const dato = (resp) => resp?.data ?? resp;

const notificacionesService = {
  /** @param {{no_leidas?: boolean, limit?: number}} filtros */
  listar: async ({ no_leidas, limit = 20 } = {}) => {
    const params = { limit };
    if (no_leidas) params.no_leidas = true;
    const d = dato((await httpClient.get('/notificaciones/', { params })).data);
    return Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : [];
  },

  contador: async () => Number(dato((await httpClient.get('/notificaciones/contador')).data)?.no_leidas) || 0,

  marcarLeida: async (id) => dato((await httpClient.put(`/notificaciones/${id}/leida`)).data),

  marcarTodas: async () => Number(dato((await httpClient.put('/notificaciones/leidas')).data)?.marcadas) || 0,
};

export const estaLeida = (n) => n?.leida === 'y' || n?.leida === true;

export default notificacionesService;
