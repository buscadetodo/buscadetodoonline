/**
 * Traduce un error de axios al mensaje que corresponde mostrar.
 *
 * La API mezcla dos formatos (confirmado contra la colección del backend):
 *  - Errores de negocio  → { success: false, error: "Mayorista no encontrado" }
 *  - Errores de FastAPI  → { detail: "Not authenticated" }  (401)
 *                        → { detail: [ { loc, msg, type } ] } (422 validación)
 *
 * El 422 es el caso que más ensucia: `detail` es un ARRAY de objetos, así que
 * mostrarlo tal cual termina en "[object Object]".
 *
 * Sin respuesta (informe QA 30/09: el alta de comercio "volvía con estado 0")
 * axios solo trae "Network Error" o "timeout of …ms exceeded", que no le dicen
 * nada a quien usa la app. Pasa cuando no hay conexión, cuando el servidor no
 * contesta a tiempo o cuando responde un error interno sin cabeceras CORS (el
 * navegador lo bloquea y lo informa como estado 0).
 *
 * @param {Error} err - error de axios
 * @param {string} fallback - mensaje si no se puede extraer nada
 * @returns {string}
 */
export const MENSAJE_SIN_CONEXION = 'No hay conexión a internet. Revisá tu red y volvé a intentar.';
export const MENSAJE_TIMEOUT = 'El servidor tardó demasiado en responder. Probá de nuevo en unos minutos.';
export const MENSAJE_SIN_RESPUESTA =
  'No se pudo completar la operación porque el servidor no respondió correctamente. Puede ser un error interno: si se repite, avisanos.';

/** true si la petición salió pero no llegó ninguna respuesta legible (estado 0). */
export const esErrorSinRespuesta = (err) => Boolean(err?.request) && !err?.response;

const mensajeSinRespuesta = (err) => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return MENSAJE_SIN_CONEXION;
  if (err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT') return MENSAJE_TIMEOUT;
  return MENSAJE_SIN_RESPUESTA;
};

/**
 * Código fijo del error de negocio ({ success:false, error, codigo }), o null.
 * Lo usan las pantallas de cuenta (token_vencido, token_usado, etc.) para
 * decidir qué mostrar sin depender del texto.
 */
export const codigoDeError = (err) => {
  const codigo = err?.response?.data?.codigo;
  return typeof codigo === 'string' ? codigo : null;
};

/** Segundos de espera que pide un 429 (cabecera Retry-After), o null. */
export const segundosDeEspera = (err) => {
  if (err?.response?.status !== 429) return null;
  const valor = Number(err.response.headers?.['retry-after']);
  return Number.isFinite(valor) && valor > 0 ? Math.ceil(valor) : 60;
};

/**
 * Espera legible para mostrar ("45 s", "3 min", "2 h"). El reenvío del mail
 * de verificación tiene tope diario, así que un 429 puede pedir horas.
 */
export const textoEspera = (segundos) => {
  if (segundos < 60) return `${segundos} s`;
  if (segundos < 3600) return `${Math.ceil(segundos / 60)} min`;
  return `${Math.ceil(segundos / 3600)} h`;
};

/**
 * Datos únicos que la API rechaza si ya están en uso (registro, perfil, alta de
 * comercio). La API no manda un `codigo` para esto, así que se reconoce por el
 * texto, en castellano o en inglés. Así el usuario ve "Ya hay una cuenta con
 * ese email" en lugar de "Request failed with status code 400".
 */
const DATOS_UNICOS = [
  { campo: 'email', patron: /e-?mail|correo/i, texto: 'Ya hay una cuenta registrada con ese email.' },
  { campo: 'dni', patron: /\bdni\b|documento/i, texto: 'Ya hay una cuenta registrada con ese DNI.' },
  { campo: 'cuit', patron: /\bcuit\b/i, texto: 'Ya hay un comercio registrado con ese CUIT.' },
];
const PATRON_REPETIDO = /exist|registrad|en uso|already|duplicad|duplicate|unique|taken/i;
const PATRON_NO_EXISTE = /no exist|not exist|inexistente|no encontrad|not found/i;

const textoDeLaApi = (err) => {
  const data = err?.response?.data;
  if (!data || typeof data !== 'object') return '';
  if (typeof data.error === 'string') return data.error;
  if (typeof data.detail === 'string') return data.detail;
  if (Array.isArray(data.detail)) return data.detail.map((d) => `${(d.loc || []).join('.')} ${d.msg || ''}`).join(' ');
  return typeof data.message === 'string' ? data.message : '';
};

/**
 * Si el error es por un dato único ya usado, devuelve { campo, texto }
 * (campo: 'email' | 'dni' | 'cuit'); si no, null.
 */
export const datoRepetido = (err) => {
  const status = err?.response?.status;
  if (![400, 409, 422].includes(status)) return null;
  if (codigoDeError(err) === 'email_ya_verificado') return null;
  const texto = textoDeLaApi(err);
  if (!PATRON_REPETIDO.test(texto) || PATRON_NO_EXISTE.test(texto)) return null;
  return DATOS_UNICOS.find((d) => d.patron.test(texto)) || null;
};

const MENSAJE_EMAIL_NO_VERIFICADO =
  'Verificá tu email para continuar. Te enviamos un enlace; si no te llegó, podés reenviarlo desde el aviso de arriba.';

const mensajeDeError = (err, fallback = 'Ocurrió un error inesperado') => {
  if (esErrorSinRespuesta(err)) return mensajeSinRespuesta(err);
  // Cualquier acción que exija email verificado (pedidos, publicar) responde así
  if (codigoDeError(err) === 'email_no_verificado') return MENSAJE_EMAIL_NO_VERIFICADO;
  const repetido = datoRepetido(err);
  if (repetido) return repetido.texto;

  const data = err?.response?.data;
  const status = err?.response?.status;

  // Respuesta sin cuerpo JSON (p. ej. una página HTML de error 500)
  if (!data || typeof data !== 'object') {
    if (status >= 500) return `Error interno del servidor (${status}). Probá de nuevo más tarde.`;
    // Un Error armado en el front (sin respuesta HTTP) trae su propio texto
    return err?.response ? fallback : err?.message || fallback;
  }

  if (Array.isArray(data.detail) && data.detail.length > 0) {
    const primero = data.detail[0];
    const campo = Array.isArray(primero.loc) ? primero.loc[primero.loc.length - 1] : null;
    const msg = primero.msg?.replace(/^Value error,\s*/, '') || 'dato inválido';
    return campo ? `${campo}: ${msg}` : msg;
  }

  // Nunca el texto técnico de axios ("Request failed with status code 400")
  const texto = [data.error, data.detail, data.message].find((v) => typeof v === 'string' && v.trim());
  return texto || fallback;
};

/**
 * Igual que mensajeDeError, pero si la API frenó por límite (429) y dice
 * cuánto falta, lo muestra. Lo usa el registro (V-001: tope de altas por IP).
 * Sin una cabecera Retry-After legible no se inventa un tiempo.
 */
export const mensajeConEspera = (err, fallback) => {
  const hayEspera = Number(err?.response?.headers?.['retry-after']) > 0;
  const espera = hayEspera ? segundosDeEspera(err) : null;
  if (espera) return `Demasiados intentos. Probá de nuevo en ${textoEspera(espera)}.`;
  return mensajeDeError(err, fallback);
};

export default mensajeDeError;
