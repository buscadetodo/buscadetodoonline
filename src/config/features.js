// Flags de funcionalidades.
// Permiten activar/desactivar secciones sin borrar código.
//
// FEATURE_PRODUCTOS: el backend ya expone el CRUD de /productos/
// (GET/POST/PUT/DELETE, con filtros mayorista_id, minorista_id, rubro_id,
// search, limit, offset). La sección está integrada contra ese contrato.
// Se deja el flag para poder apagarla rápido si el recurso se cae en un ambiente.
export const FEATURE_PRODUCTOS = true;

// FEATURE_CUENTA_EMAIL: verificación de email y recuperación/cambio de
// contraseña (R-004 del backend). Prendido en .env.development y en
// .env.production (el build de Render, que hoy usa la API de dev y es adonde
// llevan los links de los mails). Se apaga por ambiente con
// REACT_APP_FEATURE_CUENTA_EMAIL=false (sin tocar código).
export const FEATURE_CUENTA_EMAIL = process.env.REACT_APP_FEATURE_CUENTA_EMAIL === 'true';

// FEATURE_BANNERS_API: banners del carrusel de la home desde el backend
// (GET/POST/PUT/DELETE /banners/, contrato en services/bannersService.js).
// Apagado: la home usa config/banners.js y la pantalla de banners del
// administrador funciona en modo prueba (los cambios quedan solo en ese
// navegador). Se prende con REACT_APP_FEATURE_BANNERS_API=true cuando la API
// tenga el recurso.
export const FEATURE_BANNERS_API = process.env.REACT_APP_FEATURE_BANNERS_API === 'true';

// R-005 del backend (pedido de lanzamiento). Cada bloque se prende por
// ambiente, en .env.development y .env.production (el build de Render usa la
// API de dev). Apagados, el front sigue como antes del R-005.
//
// FEATURE_CONTACTO_UBICACION: WhatsApp, email de contacto, provincia/partido
// de comercios y fleteros, zonas de reparto, zona del visitante con filtro y
// directorio público de fleteros (/fletes).
export const FEATURE_CONTACTO_UBICACION = process.env.REACT_APP_FEATURE_CONTACTO_UBICACION === 'true';

// FEATURE_PEDIDOS: carrito guardado en la API (/carrito/) y pedidos sin pago
// (/pedidos/) con estados y mensajes. Apagado, el carrito queda en el
// navegador y el pedido se manda por WhatsApp o copiando el texto.
export const FEATURE_PEDIDOS = process.env.REACT_APP_FEATURE_PEDIDOS === 'true';

// FEATURE_FLETES: solicitudes de flete (/solicitudes-flete) entre quien
// necesita llevar algo y los fleteros.
export const FEATURE_FLETES = process.env.REACT_APP_FEATURE_FLETES === 'true';

// FEATURE_RESENAS: reseñas (solo después de un pedido entregado o un flete
// realizado) y denuncias de contenido.
export const FEATURE_RESENAS = process.env.REACT_APP_FEATURE_RESENAS === 'true';

// FEATURE_IMAGENES: subir imágenes (logo del comercio, galería de producto,
// imagen de banner) a /imagenes/ en vez de pegar una URL.
export const FEATURE_IMAGENES = process.env.REACT_APP_FEATURE_IMAGENES === 'true';

// R-006 del backend (venta mayorista, seguimiento y entrega). Los cambios de
// productos, direcciones, estados y PIN van detrás de FEATURE_PEDIDOS (son
// parte del mismo circuito). La campana tiene su propio flag para poder
// apagarla si /notificaciones/ falla en un ambiente.
//
// FEATURE_NOTIFICACIONES: campana del header (/notificaciones/).
export const FEATURE_NOTIFICACIONES = process.env.REACT_APP_FEATURE_NOTIFICACIONES === 'true';
