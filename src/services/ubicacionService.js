import httpClient from '../api/httpClient';

/**
 * Catálogo de provincias y partidos (R-005, bloque 1). Los IDs son los de
 * Georef como enteros: Buenos Aires = 6, Lomas de Zamora = 6490.
 *
 *   GET /provincias/                       → [{ id, provincia }]
 *   GET /partidos/?provincia_id=6          → [{ id, provincia_id, partido }]
 *
 * No cambia casi nunca: se guarda en memoria mientras dure la visita, y
 * también la promesa, para que dos selectores que se montan juntos hagan un
 * solo pedido.
 */
const lista = (resp) => {
  const data = resp?.data ?? resp;
  return Array.isArray(data) ? data : [];
};

let provincias = null;
const partidosPorProvincia = new Map();

const porNombre = (campo) => (a, b) => String(a[campo]).localeCompare(String(b[campo]), 'es');

const ubicacionService = {
  getProvincias: () => {
    if (!provincias) {
      provincias = httpClient
        .get('/provincias/')
        .then((r) => lista(r.data).sort(porNombre('provincia')))
        .catch((err) => {
          provincias = null; // que el próximo intento vuelva a pedir
          throw err;
        });
    }
    return provincias;
  },

  getPartidos: (provinciaId) => {
    const clave = String(provinciaId || '');
    if (!clave) return Promise.resolve([]);
    if (!partidosPorProvincia.has(clave)) {
      partidosPorProvincia.set(
        clave,
        httpClient
          .get('/partidos/', { params: { provincia_id: clave } })
          .then((r) => lista(r.data).sort(porNombre('partido')))
          .catch((err) => {
            partidosPorProvincia.delete(clave);
            throw err;
          })
      );
    }
    return partidosPorProvincia.get(clave);
  },

  /**
   * Partidos completos a partir de sus IDs (p. ej. los `partidos_ids` de un
   * fletero). En Georef el código del partido empieza con el de la provincia
   * (06490 → provincia 06), así que se piden solo esas provincias.
   * @returns {Promise<Array<{partido_id: number, partido: string, provincia_id: number}>>}
   */
  partidosPorIds: async (ids = []) => {
    const numeros = [...new Set(ids.map(Number).filter(Boolean))];
    const provinciasIds = [...new Set(numeros.map((n) => Math.floor(n / 1000)))];
    const listas = await Promise.all(provinciasIds.map((p) => ubicacionService.getPartidos(p).catch(() => [])));
    const porId = new Map(listas.flat().map((p) => [Number(p.id), p]));
    return numeros.map((n) => ({
      partido_id: n,
      partido: porId.get(n)?.partido || `Partido ${n}`,
      provincia_id: Number(porId.get(n)?.provincia_id) || Math.floor(n / 1000),
    }));
  },
};

export default ubicacionService;
