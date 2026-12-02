import httpClient from '../api/httpClient';

/**
 * Pedidos sin pago (R-005, bloque 2). La plataforma no cobra: el comprador
 * elige forma de pago y entrega, y lo arreglan entre ellos.
 *
 *   POST /pedidos/                { comercio_tipo, comercio_id, forma_pago, entrega, direccion_entrega?, nota? }
 *                                 arma el pedido con los ítems del carrito de ese comercio → 201
 *   GET  /pedidos/?como=comprador|comercio&estado=&limit=&offset=
 *   GET  /pedidos/{id}            detalle con `items` (precios y nombres congelados)
 *   PUT  /pedidos/{id}/estado     { estado, motivo? }
 *   GET  /pedidos/{id}/mensajes
 *   POST /pedidos/{id}/mensajes   { mensaje }   (429 si se manda muy seguido)
 *
 * Estados: enviado → confirmado | rechazado (comercio); confirmado → entregado
 * (comercio); enviado | confirmado → cancelado (comprador). Confirmar descuenta
 * stock (409 `stock_insuficiente`).
 */
export const FORMAS_PAGO = [
  { valor: 'efectivo', texto: 'Efectivo' },
  { valor: 'transferencia', texto: 'Transferencia' },
  { valor: 'a_convenir', texto: 'A convenir con el comercio' },
];

export const ENTREGAS = [
  { valor: 'retiro', texto: 'Retiro en el local' },
  { valor: 'envio', texto: 'Envío a mi dirección' },
];

export const ESTADOS_PEDIDO = {
  enviado: { texto: 'Enviado', descripcion: 'Esperando que el comercio lo confirme', clase: 'pendiente' },
  confirmado: { texto: 'Confirmado', descripcion: 'El comercio lo está preparando', clase: 'en-curso' },
  entregado: { texto: 'Entregado', descripcion: 'Pedido cerrado', clase: 'ok' },
  rechazado: { texto: 'Rechazado', descripcion: 'El comercio no lo puede tomar', clase: 'mal' },
  cancelado: { texto: 'Cancelado', descripcion: 'Lo canceló quien compró', clase: 'mal' },
};

export const textoFormaPago = (v) => FORMAS_PAGO.find((f) => f.valor === v)?.texto || v || '—';
export const textoEntrega = (v) => ENTREGAS.find((e) => e.valor === v)?.texto || v || '—';

const lista = (resp) => {
  const d = resp?.data ?? resp;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.items)) return d.items; // por si llega paginado
  return [];
};
const dato = (resp) => resp?.data ?? resp;

const pedidosService = {
  crear: async (datos) => dato((await httpClient.post('/pedidos/', datos)).data),

  /** @param {{como?: 'comprador'|'comercio', estado?: string, limit?: number, offset?: number}} filtros */
  listar: async ({ como = 'comprador', estado, limit, offset } = {}) => {
    const params = { como };
    if (estado) params.estado = estado;
    if (limit) params.limit = limit;
    if (offset) params.offset = offset;
    return lista((await httpClient.get('/pedidos/', { params })).data);
  },

  obtener: async (id) => dato((await httpClient.get(`/pedidos/${id}`)).data),

  cambiarEstado: async (id, estado, motivo) => {
    const body = { estado };
    if (motivo) body.motivo = motivo;
    return dato((await httpClient.put(`/pedidos/${id}/estado`, body)).data);
  },

  mensajes: async (id) => lista((await httpClient.get(`/pedidos/${id}/mensajes`)).data),

  enviarMensaje: async (id, mensaje) => dato((await httpClient.post(`/pedidos/${id}/mensajes`, { mensaje })).data),
};

export default pedidosService;
