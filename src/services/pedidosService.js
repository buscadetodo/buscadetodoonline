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
 * Estados (R-006, aviso 12/12):
 *   enviado → confirmado | rechazado (comercio) · enviado → cancelado (comprador)
 *   confirmado → en_preparacion (comercio) · confirmado → cancelado (comprador)
 *   en_preparacion → en_camino (comercio, solo envío) | listo_para_retirar (comercio, solo retiro)
 *   en_camino | listo_para_retirar → entregado (comercio o fletero con flete aceptado; exige `pin`)
 *   en_preparacion | en_camino | listo_para_retirar → cancelado (comercio)
 * Fuera de la tabla → 409 `transicion_invalida`; quien no puede → 403
 * `transicion_no_autorizada`. Confirmar descuenta stock (409
 * `stock_insuficiente`) y cancelar después lo repone.
 *
 * `entregado` lleva { pin, pago_recibido }: PIN mal → 400 `pin_incorrecto`;
 * después de 5 fallos → 429 `pin_bloqueado`; efectivo o transferencia sin
 * `pago_recibido: true` → 400 `pago_no_confirmado` (a_convenir no lo pide).
 * El `pin` solo le llega al comprador (crear y detalle).
 *
 * Débito (corte 15/12) también exige `pago_recibido: true`.
 *
 * Retiro en el local (corte 15/12): si el comercio pide seña
 * (`sena_porcentaje` en el detalle), el comprador manda el comprobante
 * (PUT /pedidos/{id}/comprobante, URL https de POST /imagenes/) y sin él
 * `en_preparacion` responde 400 `sena_requerida`. Con `retiro_horas`, un retiro
 * en efectivo listo para retirar guarda `retiro_vence` y se cancela solo al
 * vencer (motivo `vencido`). Dos vencidos bloquean el próximo retiro en
 * efectivo: 400 `retiro_no_permitido`. "Voy en camino" (POST
 * /pedidos/{id}/voy-en-camino) es un aviso del comprador en un retiro
 * confirmado; no cambia el estado (409 `voy_no_disponible` si no corresponde).
 *
 * El detalle (y crear / cambiar estado) trae `historial` [{ estado, fecha,
 * usuario_id, motivo }]; el listado trae `actualizado`.
 */
export const FORMAS_PAGO = [
  { valor: 'efectivo', texto: 'Efectivo' },
  { valor: 'transferencia', texto: 'Transferencia' },
  { valor: 'debito', texto: 'Tarjeta de débito' },
  { valor: 'a_convenir', texto: 'A convenir con el comercio' },
];

export const ENTREGAS = [
  { valor: 'retiro', texto: 'Retiro en el local' },
  { valor: 'envio', texto: 'Envío a mi dirección' },
];

export const ESTADOS_PEDIDO = {
  enviado: { texto: 'Enviado', descripcion: 'Esperando que el comercio lo confirme', clase: 'pendiente' },
  confirmado: { texto: 'Confirmado', descripcion: 'El comercio lo aceptó y lo va a preparar', clase: 'en-curso' },
  en_preparacion: { texto: 'En preparación', descripcion: 'El comercio está armando el pedido', clase: 'en-curso' },
  en_camino: { texto: 'En camino', descripcion: 'El pedido salió hacia la dirección de entrega', clase: 'en-curso' },
  listo_para_retirar: { texto: 'Listo para retirar', descripcion: 'Ya se puede pasar a buscar por el local', clase: 'en-curso' },
  entregado: { texto: 'Entregado', descripcion: 'Pedido cerrado', clase: 'ok' },
  rechazado: { texto: 'Rechazado', descripcion: 'El comercio no lo puede tomar', clase: 'mal' },
  cancelado: { texto: 'Cancelado', descripcion: 'El pedido se canceló', clase: 'mal' },
};

/** Estados en los que el pedido ya no cambia. */
export const ESTADOS_CERRADOS = ['entregado', 'rechazado', 'cancelado'];

/** Estados en los que el comercio todavía puede pedir un flete (y `sin_flete` filtra). */
export const ESTADOS_PARA_FLETE = ['confirmado', 'en_preparacion'];

/** Formas de pago en las que entregar exige confirmar que se cobró. */
export const PAGO_A_CONFIRMAR = ['efectivo', 'transferencia', 'debito'];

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

  /**
   * @param {{como?: 'comprador'|'comercio', estado?: string, sin_flete?: boolean, limit?: number, offset?: number}} filtros
   * `sin_flete` (con como=comercio y estado confirmado o en_preparacion) deja
   * afuera los pedidos con una solicitud de flete pedida o aceptada.
   */
  listar: async ({ como = 'comprador', estado, sin_flete, limit, offset } = {}) => {
    const params = { como };
    if (estado) params.estado = estado;
    if (sin_flete) params.sin_flete = true;
    if (limit) params.limit = limit;
    if (offset) params.offset = offset;
    return lista((await httpClient.get('/pedidos/', { params })).data);
  },

  obtener: async (id) => dato((await httpClient.get(`/pedidos/${id}`)).data),

  /**
   * @param {number} id
   * @param {string} estado
   * @param {{motivo?: string, pin?: string, pago_recibido?: boolean}} [extra] pin y pago solo para `entregado`
   */
  cambiarEstado: async (id, estado, { motivo, pin, pago_recibido } = {}) => {
    const body = { estado };
    if (motivo) body.motivo = motivo;
    if (pin) body.pin = String(pin);
    if (pago_recibido !== undefined) body.pago_recibido = Boolean(pago_recibido);
    return dato((await httpClient.put(`/pedidos/${id}/estado`, body)).data);
  },

  /** Comprobante de la seña: URL https que devolvió POST /imagenes/. */
  enviarComprobante: async (id, comprobante_url) =>
    dato((await httpClient.put(`/pedidos/${id}/comprobante`, { comprobante_url })).data),

  /** Aviso del comprador: sale a retirar el pedido. */
  voyEnCamino: async (id) => dato((await httpClient.post(`/pedidos/${id}/voy-en-camino`)).data),

  mensajes: async (id) => lista((await httpClient.get(`/pedidos/${id}/mensajes`)).data),

  enviarMensaje: async (id, mensaje) => dato((await httpClient.post(`/pedidos/${id}/mensajes`, { mensaje })).data),
};

export default pedidosService;
