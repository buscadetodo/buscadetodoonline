import httpClient from '../api/httpClient';

const minoristasService = {
  /**
   * Obtener lista de minoristas con filtros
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
    
    const response = await httpClient.get('/minorista/', { params });
    return response.data;
  },

  /**
   * Obtener un minorista por ID
   * @param {number} id 
   * @returns {Promise}
   */
  getById: async (id) => {
    const response = await httpClient.get(`/minorista/${id}`);
    return response.data;
  },

  /**
   * Crear un nuevo minorista
   * @param {Object} data 
   * @returns {Promise}
   */
  create: async (data) => {
    const response = await httpClient.post('/minorista/', data);
    return response.data;
  },

  /**
   * Actualizar un minorista
   * @param {number} id 
   * @param {Object} data 
   * @returns {Promise}
   */
  update: async (id, data) => {
    const response = await httpClient.put(`/minorista/${id}`, data);
    return response.data;
  },

  /**
   * Zonas de reparto (R-005): partidos adonde el comercio lleva pedidos.
   * @returns {Promise} { success, data: [{ id, partido_id, provincia_id, partido }] }
   */
  getZonas: async (id) => {
    const response = await httpClient.get(`/minorista/${id}/zonas`);
    return response.data;
  },

  /** Reemplaza todas las zonas de reparto del comercio. */
  setZonas: async (id, partidosIds) => {
    const response = await httpClient.put(`/minorista/${id}/zonas`, { partidos_ids: partidosIds });
    return response.data;
  },

  /**
   * Eliminar un minorista
   * @param {number} id 
   * @returns {Promise}
   */
  delete: async (id) => {
    const response = await httpClient.delete(`/minorista/${id}`);
    return response.data;
  },
};

export default minoristasService;
