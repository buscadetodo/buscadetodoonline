import httpClient from '../api/httpClient';

const mayoristasService = {
  /**
   * Obtener lista de mayoristas con filtros
   * @param {Object} filters - { id_usuario, rubro_id, limit, offset }
   * @returns {Promise}
   */
  getAll: async (filters = {}) => {
    const params = {};
    if (filters.id_usuario) params.id_usuario = filters.id_usuario;
    if (filters.rubro_id) params.rubro_id = filters.rubro_id;
    // R-005: comercios que llegan a esa zona (reparten o tienen retiro ahí)
    if (filters.provincia_id) params.provincia_id = filters.provincia_id;
    if (filters.partido_id) params.partido_id = filters.partido_id;
    if (filters.limit) params.limit = filters.limit;
    if (filters.offset) params.offset = filters.offset;
    
    const response = await httpClient.get('/mayoristas/', { params });
    return response.data;
  },

  /**
   * Obtener un mayorista por ID
   * @param {number} id 
   * @returns {Promise}
   */
  getById: async (id) => {
    const response = await httpClient.get(`/mayoristas/${id}`);
    return response.data;
  },

  /**
   * Crear un nuevo mayorista
   * @param {Object} data 
   * @returns {Promise}
   */
  create: async (data) => {
    const response = await httpClient.post('/mayoristas/', data);
    return response.data;
  },

  /**
   * Actualizar un mayorista
   * @param {number} id 
   * @param {Object} data 
   * @returns {Promise}
   */
  update: async (id, data) => {
    const response = await httpClient.put(`/mayoristas/${id}`, data);
    return response.data;
  },

  /**
   * Zonas de reparto (R-005): partidos adonde el comercio lleva pedidos.
   * @returns {Promise} { success, data: [{ id, partido_id, provincia_id, partido }] }
   */
  getZonas: async (id) => {
    const response = await httpClient.get(`/mayoristas/${id}/zonas`);
    return response.data;
  },

  /**
   * Reglas del retiro en el local (R-006, corte 15/12). Reemplaza las dos
   * juntas; null apaga cada una. Fuera de rango → 422.
   *   sena_porcentaje: 1..100 (100 = el total) · retiro_horas: 1..8760 (solo retiro en efectivo)
   * GET /{tipo}/{id} las devuelve.
   */
  setRetiro: async (id, { sena_porcentaje, retiro_horas }) => {
    const response = await httpClient.put(`/mayoristas/${id}/retiro`, { sena_porcentaje, retiro_horas });
    return response.data;
  },

  /** Reemplaza todas las zonas de reparto del comercio. */
  setZonas: async (id, partidosIds) => {
    const response = await httpClient.put(`/mayoristas/${id}/zonas`, { partidos_ids: partidosIds });
    return response.data;
  },

  /**
   * Eliminar un mayorista
   * @param {number} id 
   * @returns {Promise}
   */
  delete: async (id) => {
    const response = await httpClient.delete(`/mayoristas/${id}`);
    return response.data;
  },
};

export default mayoristasService;
