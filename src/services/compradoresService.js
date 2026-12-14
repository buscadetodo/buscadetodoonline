import httpClient from '../api/httpClient';

const compradoresService = {
  /**
   * Obtener lista de compradores con filtros
   * @param {Object} filters - { id_usuario, limit, offset }
   * @returns {Promise}
   */
  getAll: async (filters = {}) => {
    const params = {};
    if (filters.id_usuario) params.id_usuario = filters.id_usuario;
    if (filters.limit) params.limit = filters.limit;
    if (filters.offset) params.offset = filters.offset;
    
    const response = await httpClient.get('/comprador/', { params });
    return response.data;
  },

  /**
   * Obtener un comprador por ID
   * @param {number} id 
   * @returns {Promise}
   */
  getById: async (id) => {
    const response = await httpClient.get(`/comprador/${id}`);
    return response.data;
  },

  /**
   * Crear un nuevo comprador
   * @param {Object} data - { id_usuario, nombre, apellido }
   * @returns {Promise}
   */
  create: async (data) => {
    const response = await httpClient.post('/comprador/', data);
    return response.data;
  },

  /**
   * Actualizar un comprador
   * @param {number} id 
   * @param {Object} data - { id_usuario, nombre, apellido }
   * @returns {Promise}
   */
  update: async (id, data) => {
    const response = await httpClient.put(`/comprador/${id}`, data);
    return response.data;
  },

  /**
   * Eliminar un comprador
   * @param {number} id 
   * @returns {Promise}
   */
  delete: async (id) => {
    const response = await httpClient.delete(`/comprador/${id}`);
    return response.data;
  },

  /**
   * Libreta de direcciones (R-006, aviso 12/12). GET /comprador/{id} trae
   * `direcciones` solo para el dueño de la ficha o un admin (otro → 403); el
   * listado no la trae. Alta, edición y baja piden email verificado.
   *   { etiqueta, direccion, localidad, codigo_postal?, partido_id, predeterminada: 'y'|'n' }
   * `partido_id` inexistente → 400. Marcar una como predeterminada desmarca la anterior.
   * @returns {Promise<Array>} las direcciones (la predeterminada primero)
   */
  getDirecciones: async (compradorId) => {
    const response = await httpClient.get(`/comprador/${compradorId}`);
    const d = response.data?.data ?? response.data;
    const lista = Array.isArray(d?.direcciones) ? d.direcciones : [];
    return [...lista].sort((a, b) => (b.predeterminada === 'y') - (a.predeterminada === 'y'));
  },

  crearDireccion: async (compradorId, datos) =>
    (await httpClient.post(`/comprador/${compradorId}/direcciones/`, datos)).data?.data,

  editarDireccion: async (compradorId, direccionId, datos) =>
    (await httpClient.put(`/comprador/${compradorId}/direcciones/${direccionId}`, datos)).data?.data,

  borrarDireccion: async (compradorId, direccionId) =>
    (await httpClient.delete(`/comprador/${compradorId}/direcciones/${direccionId}`)).data,
};

/** Provincia de un partido: en Georef el código del partido empieza con el de la provincia (6490 → 6). */
export const provinciaDelPartido = (partidoId) => (partidoId ? Math.floor(Number(partidoId) / 1000) : '');

/** "Maure 3912, Villa Ortúzar (1427)" */
export const textoDireccion = (d = {}) => {
  const calle = d.direccion ?? d.direccion_entrega ?? '';
  const cp = d.codigo_postal ? ` (${d.codigo_postal})` : '';
  return [calle, d.localidad].filter(Boolean).join(', ') + cp;
};

export default compradoresService;
