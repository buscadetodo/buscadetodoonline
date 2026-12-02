import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import transportistasService from '../../services/transportistasService';
import ubicacionService from '../../services/ubicacionService';
import TiendaLayout from '../../components/Tienda/TiendaLayout';
import SelectorZona from '../../components/Ubicacion/SelectorZona';
import Icon from '../../components/Icon/Icon';
import { Estrellas } from '../../components/Resenas/Estrellas';
import ListaResenas from '../../components/Resenas/ListaResenas';
import Modal from '../../components/Modal/Modal';
import { FEATURE_FLETES, FEATURE_RESENAS } from '../../config/features';
import useZonaVisitante from '../../hooks/useZonaVisitante';
import { linkWhatsapp } from '../../utils/contacto';
import { formatearPrecio } from '../../utils/formato';
import mensajeDeError from '../../api/mensajeDeError';
import '../../components/Ubicacion/Ubicacion.css';
import './Fletes.css';

const POR_PAGINA = 20;
const MAX_ZONAS = 4;

const lista = (resp) => {
  const d = resp?.data ?? resp;
  return Array.isArray(d) ? d : [];
};

/** Nombre para mostrar: el fletero no tiene razón social en la API. */
export const nombreFletero = (t) => t?.nombre || t?.razon_social || `Fletero #${t?.id}`;

/**
 * Directorio público de fleteros (/fletes), R-005 bloque 1.
 *
 * Filtra por provincia y partido (arranca con la zona del visitante) y por
 * refrigerado. La API no devuelve la patente ni el usuario: solo los datos de
 * contacto que el fletero cargó y los partidos que cubre.
 */
function FletesDirectorio() {
  const zonaVisitante = useZonaVisitante();
  const [params, setParams] = useSearchParams();
  const provinciaId = params.get('provincia') ?? (zonaVisitante?.provincia_id ? String(zonaVisitante.provincia_id) : '');
  const partidoId = params.get('partido') ?? (zonaVisitante?.partido_id ? String(zonaVisitante.partido_id) : '');
  const refrigerado = params.get('refrigerado') === 'y';

  const [fleteros, setFleteros] = useState([]);
  const [nombresPartidos, setNombresPartidos] = useState(new Map());
  const [hayMas, setHayMas] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [offset, setOffset] = useState(0);
  const [resenasDe, setResenasDe] = useState(null);

  const filtros = useMemo(
    () => ({
      provincia_id: provinciaId || undefined,
      partido_id: partidoId || undefined,
      refrigerado: refrigerado ? 'y' : undefined,
    }),
    [provinciaId, partidoId, refrigerado]
  );

  useEffect(() => {
    setOffset(0);
  }, [filtros]);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError('');
    transportistasService
      .getAll({ ...filtros, limit: POR_PAGINA + 1, offset })
      .then(async (resp) => {
        const datos = lista(resp);
        if (!vigente) return;
        const pagina = datos.slice(0, POR_PAGINA);
        setFleteros((prev) => (offset ? [...prev, ...pagina] : pagina));
        setHayMas(datos.length > POR_PAGINA);
        const ids = pagina.flatMap((t) => (Array.isArray(t.partidos_ids) ? t.partidos_ids.slice(0, MAX_ZONAS) : []));
        const partidos = await ubicacionService.partidosPorIds(ids);
        if (vigente) {
          setNombresPartidos((prev) => {
            const nuevo = new Map(prev);
            partidos.forEach((p) => nuevo.set(p.partido_id, p.partido));
            return nuevo;
          });
        }
      })
      .catch((err) => {
        if (!vigente) return;
        if (!offset) setFleteros([]);
        setError(mensajeDeError(err, 'No pudimos cargar los fleteros.'));
      })
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [filtros, offset]);

  const cambiar = (cambios) => {
    const nuevos = new URLSearchParams(params);
    Object.entries(cambios).forEach(([k, v]) => {
      nuevos.set(k, v ?? ''); // vacío = "todas", distinto de no haber elegido (usa la zona guardada)
      if (k === 'refrigerado' && !v) nuevos.delete(k);
    });
    setParams(nuevos, { replace: true });
  };

  return (
    <TiendaLayout>
      <div className="fletes">
        <header className="fletes-cabecera">
          <h1><Icon name="transportista" /> Fletes</h1>
          <p>
            Fleteros que trabajan en tu zona. Contactalos directo
            {FEATURE_FLETES ? ' o mandales una solicitud con lo que necesitás llevar.' : '.'}
          </p>
        </header>

        <section className="fletes-filtros" aria-label="Filtros">
          <SelectorZona
            idBase="fletes-zona"
            provinciaId={provinciaId}
            partidoId={partidoId}
            onChange={({ provincia_id, partido_id }) => cambiar({ provincia: provincia_id, partido: partido_id })}
            claseInput="form-input"
          />
          <label className="fletes-check">
            <input
              type="checkbox"
              checked={refrigerado}
              onChange={(e) => cambiar({ refrigerado: e.target.checked ? 'y' : '' })}
            />
            <Icon name="cold" /> Solo con caja refrigerada
          </label>
          {FEATURE_FLETES && (
            <Link to="/solicitudes-flete/nueva" className="tienda-btn tienda-btn-primario fletes-abierta">
              <Icon name="flete" /> Publicar un pedido de flete a todos
            </Link>
          )}
        </section>

        {error && (
          <p className="fletes-error" role="alert">
            <Icon name="warning" /> {error}
          </p>
        )}

        {!cargando && !error && fleteros.length === 0 && (
          <div className="fletes-vacio">
            <Icon name="transportista" />
            <p>No encontramos fleteros {partidoId ? 'que cubran ese partido' : 'con esos filtros'}.</p>
            {partidoId && (
              <button type="button" className="tienda-btn tienda-btn-secundario" onClick={() => cambiar({ partido: '' })}>
                Ver toda la provincia
              </button>
            )}
          </div>
        )}

        <ul className="fletes-lista">
          {fleteros.map((t) => {
            const zonas = (t.partidos_ids || []).map((id) => nombresPartidos.get(Number(id))).filter(Boolean);
            const resto = (t.partidos_ids || []).length - Math.min(zonas.length, MAX_ZONAS);
            const whatsapp = linkWhatsapp(t.whatsapp, 'Hola, te encontré en Buscádetodo y quería consultarte por un flete.');
            return (
              <li key={t.id} className="flete-tarjeta">
                <div className="flete-cabecera">
                  <span className="flete-icono" aria-hidden="true">
                    <Icon name="transportista" />
                  </span>
                  <div>
                    <h2>{nombreFletero(t)}</h2>
                    <p className="flete-vehiculo">
                      {t.tipo_vehiculo || 'Vehículo'}
                      {t.capacidad_carga ? ` · ${t.capacidad_carga}` : ''}
                      {t.refrigerado === 'y' && (
                        <span className="flete-frio"><Icon name="cold" /> Refrigerado</span>
                      )}
                    </p>
                    {FEATURE_RESENAS && (
                      <button type="button" className="flete-puntaje" onClick={() => setResenasDe(t)}>
                        <Estrellas puntaje={t.puntaje_promedio} cantidad={t.cantidad_resenas ?? 0} chico />
                      </button>
                    )}
                  </div>
                </div>

                <dl className="flete-datos">
                  <div>
                    <dt>Precio base</dt>
                    <dd>{Number(t.precio_base) > 0 ? formatearPrecio(t.precio_base) : 'A convenir'}</dd>
                  </div>
                  <div>
                    <dt>Por km</dt>
                    <dd>{Number(t.precio_por_km) > 0 ? formatearPrecio(t.precio_por_km) : 'A convenir'}</dd>
                  </div>
                </dl>

                {zonas.length > 0 && (
                  <p className="flete-zonas">
                    <Icon name="location" /> {zonas.slice(0, MAX_ZONAS).join(', ')}
                    {resto > 0 && ` y ${resto} más`}
                  </p>
                )}

                {t.descripcion && <p className="flete-descripcion">{t.descripcion}</p>}

                <div className="contacto-acciones">
                  {FEATURE_FLETES && (
                    <Link to={`/solicitudes-flete/nueva?transportista=${t.id}`} className="tienda-btn tienda-btn-primario">
                      <Icon name="flete" /> Pedir flete
                    </Link>
                  )}
                  {whatsapp && (
                    <a className="btn-whatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer">
                      <Icon name="whatsapp" /> WhatsApp
                    </a>
                  )}
                  {t.email_contacto && (
                    <a className="tienda-btn tienda-btn-secundario" href={`mailto:${t.email_contacto}`}>
                      <Icon name="mail" /> Email
                    </a>
                  )}
                </div>
              </li>
            );
          })}
          {cargando &&
            [0, 1, 2].map((i) => (
              <li key={`esq-${i}`} className="flete-tarjeta" aria-hidden="true">
                <span className="esqueleto esqueleto-linea" style={{ width: '50%' }} />
                <span className="esqueleto esqueleto-linea" style={{ width: '80%' }} />
              </li>
            ))}
        </ul>

        {hayMas && !cargando && (
          <button type="button" className="tienda-btn tienda-btn-secundario fletes-mas" onClick={() => setOffset(offset + POR_PAGINA)}>
            Ver más fleteros
          </button>
        )}
      </div>

      {resenasDe && (
        <Modal
          onClose={() => setResenasDe(null)}
          titleId="resenas-fletero-titulo"
          overlayClassName="tienda-modal-fondo"
          className="tienda-modal tienda-modal-izq"
        >
          <button type="button" className="tienda-modal-cerrar" onClick={() => setResenasDe(null)} aria-label="Cerrar">
            <Icon name="close" />
          </button>
          <ListaResenas
            tipo="transportista"
            id={resenasDe.id}
            titulo={`Reseñas de ${nombreFletero(resenasDe)}`}
            tituloId="resenas-fletero-titulo"
            promedio={resenasDe.puntaje_promedio}
            cantidad={resenasDe.cantidad_resenas}
          />
        </Modal>
      )}
    </TiendaLayout>
  );
}

export default FletesDirectorio;
