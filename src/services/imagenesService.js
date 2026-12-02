import httpClient from '../api/httpClient';

/**
 * Imágenes (R-005, bloque 4).
 *
 *   POST /imagenes/  multipart, campo `archivo` (jpg, png o webp, hasta 2 MB) → { url }
 *
 * Galería de un producto (hasta 10):
 *   GET    /productos/{id}/imagenes/
 *   POST   /productos/{id}/imagenes/           multipart `archivo`
 *   PUT    /productos/{id}/imagenes/orden      { ids: [..] }
 *   DELETE /productos/{id}/imagenes/{imagen_id}
 */
export const TIPOS_IMAGEN = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGEN_MB = 2;
export const MAX_IMAGENES_PRODUCTO = 10;

/** Texto de error si el archivo no se puede subir, o '' si está bien. */
export function errorArchivoImagen(archivo) {
  if (!archivo) return 'Elegí una imagen.';
  if (!TIPOS_IMAGEN.includes(archivo.type)) return 'La imagen tiene que ser JPG, PNG o WEBP.';
  if (archivo.size > MAX_IMAGEN_MB * 1024 * 1024) return `La imagen pesa más de ${MAX_IMAGEN_MB} MB. Achicala y probá de nuevo.`;
  if (archivo.size === 0) return 'El archivo está vacío.';
  return '';
}

const formulario = (archivo) => {
  const datos = new FormData();
  datos.append('archivo', archivo);
  return datos;
};

// Con 'multipart/form-data' axios no convierte el FormData a JSON, y en el
// navegador borra la cabecera para que el boundary lo ponga el navegador.
const multipart = { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 };

const dato = (resp) => resp?.data ?? resp;

const imagenesService = {
  /** Sube una imagen suelta (logo, banner) y devuelve su URL pública. */
  subir: async (archivo) => {
    const response = await httpClient.post('/imagenes/', formulario(archivo), multipart);
    const d = dato(response.data);
    return d?.url || '';
  },

  listarDeProducto: async (productoId) => {
    const response = await httpClient.get(`/productos/${productoId}/imagenes/`);
    const d = dato(response.data);
    return Array.isArray(d) ? d : [];
  },

  subirAProducto: async (productoId, archivo) => {
    const response = await httpClient.post(`/productos/${productoId}/imagenes/`, formulario(archivo), multipart);
    return dato(response.data);
  },

  ordenarDeProducto: async (productoId, ids) => {
    const response = await httpClient.put(`/productos/${productoId}/imagenes/orden`, { ids });
    return dato(response.data);
  },

  borrarDeProducto: async (productoId, imagenId) => {
    const response = await httpClient.delete(`/productos/${productoId}/imagenes/${imagenId}`);
    return response.data;
  },
};

export default imagenesService;
