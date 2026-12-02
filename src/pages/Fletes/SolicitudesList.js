import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import solicitudesFleteService, { ESTADOS_FLETE, nombreFleteroAsignado } from '../../services/solicitudesFleteService';
import useMiFletero from '../../hooks/useMiFletero';
import Icon from '../../components/Icon/Icon';
import mensajeDeError from '../../api/mensajeDeError';
import { formatearFechaCorta, formatearFechaHora } from '../../utils/fechas';
import { EstadoBadge } from '../Pedidos/comunes';
import '../Pedidos/Operaciones.css';

const POR_PAGINA = 20;

/** "Lomas → Morón", con lo que la API traiga. */
export const recorrido = (s = {}) =>
  `${s.partido_origen || s.origen || 'Origen'} → ${s.partido_destino || s.destino || 'Destino'}`;

/**
 * Fletes (/solicitudes-flete): "Mis pedidos de flete" para todos y, para el
 * fletero, "Para hacer" (las que le mandaron y las abiertas de su zona).
 * ?como=fletero abre la segunda.
 */
function SolicitudesList() {
  const [params, setParams] = useSearchParams();
  const { fletero } = useMiFletero();
  const como = fletero && params.get('como') === 'fletero' ? 'fletero' : 'solicitante';
  const estado = params.get('estado') || '';

  const [solicitudes, setSolicitudes] = useState([]);
  const [offset, setOffset] = useState(0);
  const [hayMas, setHayMas] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => setOffset(0), [como, estado]);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError('');
    solicitudesFleteService
      .listar({ como, estado, limit: POR_PAGINA + 1, offset })
      .then((datos) => {
        if (!vigente) return;
        setSolicitudes((prev) => (offset ? [...prev, ...datos.slice(0, POR_PAGINA)] : datos.slice(0, POR_PAGINA)));
        setHayMas(datos.length > POR_PAGINA);
      })
      .catch((err) => vigente && setError(mensajeDeError(err, 'No pudimos cargar los fletes.')))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [como, estado, offset]);

  const cambiar = (cambios) => {
    const nuevos = new URLSearchParams(params);
    Object.entries(cambios).forEach(([k, v]) => (v ? nuevos.set(k, v) : nuevos.delete(k)));
    setParams(nuevos, { replace: true });
  };

  return (
    <div className="op-pagina">
      <header className="op-encabezado">
        <h1><Icon name="flete" /> Fletes</h1>
        <p>
          {como === 'fletero'
            ? 'Los fletes que te pidieron y los abiertos de tu zona. Aceptalos y coordiná por mensaje.'
            : 'Los fletes que pediste y en qué estado están.'}
        </p>
      </header>

      {fletero && (
        <div className="op-pestanas" role="tablist">
          <button type="button" role="tab" aria-selected={como === 'solicitante'} onClick={() => cambiar({ como: null })}>
            Mis pedidos de flete
          </button>
          <button type="button" role="tab" aria-selected={como === 'fletero'} onClick={() => cambiar({ como: 'fletero' })}>
            Para hacer
          </button>
        </div>
      )}

      <div className="op-filtros">
        <label>
          Estado{' '}
          <select value={estado} onChange={(e) => cambiar({ estado: e.target.value })}>
            <option value="">Todos</option>
            {Object.entries(ESTADOS_FLETE).map(([valor, e]) => (
              <option key={valor} value={valor}>{e.texto}</option>
            ))}
          </select>
        </label>
        {como === 'solicitante' && (
          <Link to="/solicitudes-flete/nueva" className="tienda-btn tienda-btn-primario">
            <Icon name="add" /> Pedir un flete
          </Link>
        )}
      </div>

      {error && <p className="op-error" role="alert"><Icon name="warning" /> {error}</p>}

      {!cargando && !error && solicitudes.length === 0 && (
        <div className="op-vacio">
          <Icon name="flete" />
          {como === 'fletero' ? (
            <p>No hay fletes para vos{estado ? ' en ese estado' : ''}. Revisá que tengas cargadas tus zonas en tus datos.</p>
          ) : (
            <>
              <p>Todavía no pediste fletes{estado ? ' en ese estado' : ''}.</p>
              <Link to="/fletes" className="tienda-btn tienda-btn-secundario">Ver fleteros</Link>
            </>
          )}
        </div>
      )}

      <ul className="op-lista">
        {solicitudes.map((s) => {
          const abierta = !s.transportista_id;
          return (
            <li key={s.id}>
              <Link to={`/solicitudes-flete/${s.id}${como === 'fletero' ? '?como=fletero' : ''}`} className="op-item">
                <span className="op-item-titulo">
                  #{s.id} · {recorrido(s)}
                </span>
                <EstadoBadge estado={s.estado} estados={ESTADOS_FLETE} />
                <span className="op-item-detalle">
                  {s.carga}
                  {s.refrigerado === 'y' ? ' · Refrigerado' : ''}
                  {s.fecha ? ` · Para el ${formatearFechaCorta(s.fecha)}` : ''}
                  {abierta && s.estado === 'pedida' ? ' · Abierta a todos' : ''}
                  {como === 'solicitante' && nombreFleteroAsignado(s) ? ` · Fletero: ${nombreFleteroAsignado(s)}` : ''}
                  {s.creado ? ` · ${formatearFechaHora(s.creado)}` : ''}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {cargando && <p className="op-ayuda"><Icon name="loading" /> Cargando…</p>}
      {hayMas && !cargando && (
        <button type="button" className="tienda-btn tienda-btn-secundario" onClick={() => setOffset(offset + POR_PAGINA)}>
          Ver más
        </button>
      )}
    </div>
  );
}

export default SolicitudesList;
