// Funcionalidades del sitio.
//
// Hasta el 15/12/2026 cada bloque se prendía por ambiente con variables
// REACT_APP_FEATURE_* en .env.development y .env.production. Todos los bloques
// ya están en la API y en uso, así que quedan prendidos en el código y no
// dependen de ninguna variable de entorno: lo que está en main es lo que se ve
// en Render.
//
// Se dejan las constantes para poder apagar un bloque a mano (cambiando el
// true por false) si un recurso de la API se cae, sin borrar código.

// CRUD de /productos/.
export const FEATURE_PRODUCTOS = true;

// Verificación de email y recuperación/cambio de contraseña (R-004).
export const FEATURE_CUENTA_EMAIL = true;

// Banners del carrusel de la home desde la API (/banners/). Apagado, la home
// usa config/banners.js.
export const FEATURE_BANNERS_API = true;

// R-005: WhatsApp, email de contacto, provincia/partido, zonas de reparto,
// zona del visitante y directorio público de fleteros (/fletes).
export const FEATURE_CONTACTO_UBICACION = true;

// R-005 y R-006: carrito en la API, pedidos con estados, historial, PIN,
// direcciones, seña y retiro; productos con unidad, mínimo, tramos, opciones
// y pausa.
export const FEATURE_PEDIDOS = true;

// R-005: solicitudes de flete (/solicitudes-flete).
export const FEATURE_FLETES = true;

// R-005: reseñas y denuncias.
export const FEATURE_RESENAS = true;

// R-005: subir imágenes a /imagenes/ en vez de pegar una URL.
export const FEATURE_IMAGENES = true;

// R-006: campana de notificaciones (/notificaciones/).
export const FEATURE_NOTIFICACIONES = true;
