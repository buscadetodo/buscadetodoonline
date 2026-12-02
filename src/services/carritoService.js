import httpClient from '../api/httpClient';

/**
 * Carrito en la API (R-005, bloque 2).
 *
 *   GET    /carrito/                 crea el carrito si no hay; precios actuales, agrupado por comercio
 *   POST   /carrito/items/           { producto_id, cantidad, variante_id? } → 201
 *   PUT    /carrito/items/{item_id}  { cantidad }   (≥ 1)
 *   DELETE /carrito/items/{item_id}
 *   DELETE /carrito/
 *
 * Todas devuelven el carrito completo: { grupos: [...], total, cantidad_items }.
 * POST y PUT piden email verificado (403 `email_no_verificado`). Los errores
 * de carrito son 400 con `error` en texto y sin `codigo` (stock, variante,
 * cantidad mínima o múltiplo).
 *
 * Forma confirmada contra DEV (02/12):
 *   grupo: { comercio: { tipo, id, razon_social, pedido_minimo }, items, subtotal,
 *            alcanza_minimo, falta_para_minimo }
 *   ítem:  { id, producto_id, variante_id, nombre, variante, unidad_venta, precio_unitario,
 *            cantidad, subtotal, stock_disponible, imagen_url, disponible, cantidad_minima, multiplo }
 * Se siguen aceptando otros nombres por si cambia.
 */
const num = (v, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};

const primero = (...valores) => valores.find((v) => v !== undefined && v !== null && v !== '');

export function normalizarItem(i = {}) {
  const p = i.producto || {};
  const cantidad = num(i.cantidad, 1);
  const precio = num(primero(i.precio_unitario, i.precio, p.precio));
  return {
    id: primero(i.id, i.item_id),
    producto_id: primero(i.producto_id, p.id),
    variante_id: primero(i.variante_id, i.variante?.id) ?? null,
    variante: primero(i.variante_nombre, i.variante?.nombre, typeof i.variante === 'string' ? i.variante : undefined) || '',
    nombre: primero(i.nombre, i.producto_nombre, p.nombre) || 'Producto',
    imagen_url: primero(i.imagen_url, p.imagen_url) || '',
    // Confirmado contra DEV (02/12): stock_disponible, disponible, cantidad_minima, multiplo, unidad_venta
    stock: primero(i.stock_disponible, i.stock, p.stock),
    disponible: i.disponible !== false && i.disponible !== 'n',
    cantidad_minima: Math.max(1, num(i.cantidad_minima, 1)),
    multiplo: Math.max(1, num(i.multiplo, 1)),
    unidad_venta: i.unidad_venta || '',
    cantidad,
    precio,
    subtotal: num(primero(i.subtotal, i.total), precio * cantidad),
    mayorista_id: primero(i.mayorista_id, p.mayorista_id) ?? null,
    minorista_id: primero(i.minorista_id, p.minorista_id) ?? null,
  };
}

export function normalizarGrupo(g = {}) {
  const c = g.comercio || {};
  const tipo =
    primero(g.comercio_tipo, g.tipo, c.tipo) ||
    (g.mayorista_id != null ? 'mayorista' : g.minorista_id != null ? 'minorista' : 'mayorista');
  const items = (Array.isArray(g.items) ? g.items : []).map(normalizarItem);
  const subtotal = num(primero(g.subtotal, g.total), items.reduce((s, i) => s + i.subtotal, 0));
  const minimo = num(primero(g.pedido_minimo, c.pedido_minimo));
  const falta = num(primero(g.falta_para_minimo), Math.max(0, minimo - subtotal));
  return {
    comercio_tipo: tipo,
    comercio_id: primero(g.comercio_id, g.mayorista_id, g.minorista_id, c.id),
    nombre: primero(g.razon_social, g.comercio_nombre, g.nombre, c.razon_social) || '',
    retiro_en_local: primero(g.retiro_en_local, c.retiro_en_local),
    items,
    subtotal,
    pedido_minimo: minimo,
    falta_para_minimo: falta,
    alcanza_minimo: g.alcanza_minimo !== undefined ? Boolean(g.alcanza_minimo) && g.alcanza_minimo !== 'n' : falta <= 0,
  };
}

export function normalizarCarrito(resp) {
  const d = resp?.data ?? resp ?? {};
  const grupos = (Array.isArray(d.grupos) ? d.grupos : []).map(normalizarGrupo);
  const items = grupos.flatMap((g) => g.items);
  return {
    grupos,
    items,
    total: num(d.total, grupos.reduce((s, g) => s + g.subtotal, 0)),
    unidades: items.reduce((s, i) => s + i.cantidad, 0),
    cantidad_items: num(d.cantidad_items, items.length),
  };
}

const carritoService = {
  obtener: async () => normalizarCarrito((await httpClient.get('/carrito/')).data),

  agregar: async ({ producto_id, cantidad, variante_id }) => {
    const body = { producto_id: Number(producto_id), cantidad: Number(cantidad) };
    if (variante_id) body.variante_id = Number(variante_id);
    return normalizarCarrito((await httpClient.post('/carrito/items/', body)).data);
  },

  cambiarCantidad: async (itemId, cantidad) =>
    normalizarCarrito((await httpClient.put(`/carrito/items/${itemId}`, { cantidad: Number(cantidad) })).data),

  quitar: async (itemId) => normalizarCarrito((await httpClient.delete(`/carrito/items/${itemId}`)).data),

  vaciar: async () => normalizarCarrito((await httpClient.delete('/carrito/')).data),
};

export default carritoService;
