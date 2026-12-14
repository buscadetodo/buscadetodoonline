import httpClient from '../api/httpClient';

/**
 * Contrato del recurso Producto (confirmado contra la colección del backend):
 *   { id, mayorista_id, minorista_id, rubro_id, sku, nombre, descripcion,
 *     precio, stock, imagen_url, modificado, creado }
 *
 * Reglas del backend:
 *  - Exactamente UN oferente: mayorista_id o minorista_id (nunca los dos, nunca ninguno).
 *    Si se envían ambos la API responde 422.
 *  - El comercio indicado debe pertenecer al usuario del token, si no responde 403.
 *  - `precio` vuelve como string ("4500.00"); `stock` como number.
 *  - No existe `unidad_medida` en el contrato: no se envía.
 *
 * R-006 (aviso 12/12): alta y edición aceptan `unidad_venta`, `cantidad_minima`
 * y `multiplo` (≥ 1; si no vienen quedan en 1; el stock se cuenta en esa
 * unidad). La edición acepta `pausado` 'y'|'n' (si no viene, se conserva). Los
 * tramos de precio van aparte (PUT /productos/{id}/precios, reemplaza la lista)
 * y las variantes tienen su ABM (/productos/{id}/variantes/). El PUT del
 * producto es el body completo: para pausar desde el listado se lee el detalle
 * antes, así no se pierden mínimo, múltiplo ni unidad.
 */

/**
 * Normaliza el body de alta/modificación al contrato de la API.
 * @param {Object} form - estado del formulario
 * @returns {Object} body listo para POST/PUT
 */
export const buildProductoPayload = (form) => {
  const esMayorista = form.oferente_tipo === 'mayorista';
  const oferenteId = Number(form.oferente_id);

  return {
    // Un solo oferente: el otro va explícitamente en null.
    mayorista_id: esMayorista ? oferenteId : null,
    minorista_id: esMayorista ? null : oferenteId,
    rubro_id: Number(form.rubro_id),
    sku: form.sku?.trim() || null,
    nombre: form.nombre?.trim() || '',
    descripcion: form.descripcion?.trim() || null,
    precio: Number(form.precio),
    stock: Number(form.stock),
    imagen_url: form.imagen_url?.trim() || null,
    unidad_venta: form.unidad_venta?.trim() || null,
    cantidad_minima: Math.max(1, Math.round(Number(form.cantidad_minima)) || 1),
    multiplo: Math.max(1, Math.round(Number(form.multiplo)) || 1),
    // Solo en la edición: en un alta queda en 'n'
    ...(form.pausado === 'y' || form.pausado === 'n' ? { pausado: form.pausado } : {}),
  };
};

/**
 * Stock que se puede comprar. Con opciones, el `stock` del producto no cuenta:
 * vale `stock_total` (la suma de las opciones visibles), que manda el listado.
 * Ej. jugo con su única opción oculta: stock 60, stock_total 0.
 */
export const stockDisponible = (p) =>
  Number(p?.tiene_variantes) > 0 && p?.stock_total != null ? Number(p.stock_total) || 0 : Number(p?.stock) || 0;

/** true si la publicación está pausada (sigue visible, pero no se puede comprar). */
export const estaPausado = (p) => p?.pausado === 'y' || p?.pausado === true;

/** Estado del formulario a partir del detalle del producto (GET /productos/{id}). */
export const formDesdeProducto = (p = {}) => {
  const esMayorista = p.mayorista_id != null;
  return {
    oferente_tipo: esMayorista ? 'mayorista' : 'minorista',
    oferente_id: String(esMayorista ? p.mayorista_id : p.minorista_id ?? ''),
    sku: p.sku ?? '',
    nombre: p.nombre ?? '',
    descripcion: p.descripcion ?? '',
    precio: p.precio ?? '',
    stock: p.stock ?? '',
    rubro_id: p.rubro_id ?? '',
    imagen_url: p.imagen_url ?? '',
    unidad_venta: p.unidad_venta ?? '',
    cantidad_minima: p.cantidad_minima != null ? String(p.cantidad_minima) : '1',
    multiplo: p.multiplo != null ? String(p.multiplo) : '1',
    pausado: estaPausado(p) ? 'y' : 'n',
  };
};

const productosService = {
  /**
   * Obtener lista de productos con filtros y paginación
   * @param {Object} filters - { mayorista_id, minorista_id, rubro_id, search, limit, offset }
   * @returns {Promise} - { success, data: [] }  (la API todavía no devuelve `total`)
   */
  getAll: async (filters = {}) => {
    const params = {};
    if (filters.mayorista_id) params.mayorista_id = filters.mayorista_id;
    if (filters.minorista_id) params.minorista_id = filters.minorista_id;
    if (filters.rubro_id) params.rubro_id = filters.rubro_id;
    if (filters.search) params.search = filters.search;
    // R-005: productos de comercios que llegan a esa zona
    if (filters.provincia_id) params.provincia_id = filters.provincia_id;
    if (filters.partido_id) params.partido_id = filters.partido_id;
    if (filters.limit) params.limit = filters.limit;
    if (filters.offset) params.offset = filters.offset;

    const response = await httpClient.get('/productos/', { params });
    return response.data;
  },

  /**
   * Obtener un producto por ID
   * @param {number} id
   * @returns {Promise}
   */
  getById: async (id) => {
    const response = await httpClient.get(`/productos/${id}`);
    return response.data;
  },

  /**
   * Productos de un mayorista.
   * No existe GET /mayoristas/{id}/productos/: se resuelve con el filtro del listado.
   * @param {number} mayoristaId
   * @param {Object} filters - { rubro_id, search, limit, offset }
   * @returns {Promise}
   */
  getByMayorista: async (mayoristaId, filters = {}) => {
    return productosService.getAll({ ...filters, mayorista_id: mayoristaId });
  },

  /**
   * Productos de un minorista.
   * @param {number} minoristaId
   * @param {Object} filters - { rubro_id, search, limit, offset }
   * @returns {Promise}
   */
  getByMinorista: async (minoristaId, filters = {}) => {
    return productosService.getAll({ ...filters, minorista_id: minoristaId });
  },

  /**
   * Crear un nuevo producto
   * @param {Object} data - body ya normalizado (ver buildProductoPayload)
   * @returns {Promise} - { success, data: { id } }
   */
  create: async (data) => {
    const response = await httpClient.post('/productos/', data);
    return response.data;
  },

  /**
   * Actualizar un producto
   * @param {number} id
   * @param {Object} data - body ya normalizado (ver buildProductoPayload)
   * @returns {Promise} - { success, data: { filas_afectadas } }
   */
  update: async (id, data) => {
    const response = await httpClient.put(`/productos/${id}`, data);
    return response.data;
  },

  /**
   * Eliminar un producto
   * @param {number} id
   * @returns {Promise} - { success, data: { filas_afectadas } }
   */
  delete: async (id) => {
    const response = await httpClient.delete(`/productos/${id}`);
    return response.data;
  },

  /**
   * Pausar o reanudar. El PUT pide el body completo: se lee el detalle y se
   * manda igual, cambiando solo `pausado`.
   * @param {number} id
   * @param {boolean} pausar
   */
  setPausado: async (id, pausar) => {
    const r = await httpClient.get(`/productos/${id}`);
    const p = r.data?.data ?? r.data;
    const body = buildProductoPayload({ ...formDesdeProducto(p), pausado: pausar ? 'y' : 'n' });
    return (await httpClient.put(`/productos/${id}`, body)).data;
  },

  /**
   * Tramos de precio por cantidad. Reemplaza la lista entera (vacía = sin tramos).
   * Un tramo no puede ser más caro que el anterior (422).
   * @param {number} id
   * @param {Array<{desde_cantidad: number, precio: number}>} precios
   * @returns {Promise<Array>} los tramos guardados
   */
  setPrecios: async (id, precios) => {
    const r = await httpClient.put(`/productos/${id}/precios`, { precios });
    const d = r.data?.data ?? r.data;
    return Array.isArray(d) ? d : [];
  },

  /**
   * Variantes: una fila por opción que elige el comprador (color y talle juntos
   * van en una fila: tipo "color/talle", nombre "Azul / M").
   * Body: { tipo, nombre, sku?, stock, precio (null = el del producto), imagen_url?, activo? }
   */
  crearVariante: async (id, datos) => (await httpClient.post(`/productos/${id}/variantes/`, datos)).data,
  editarVariante: async (id, varianteId, datos) =>
    (await httpClient.put(`/productos/${id}/variantes/${varianteId}`, datos)).data,
  borrarVariante: async (id, varianteId) => (await httpClient.delete(`/productos/${id}/variantes/${varianteId}`)).data,
};

export default productosService;
