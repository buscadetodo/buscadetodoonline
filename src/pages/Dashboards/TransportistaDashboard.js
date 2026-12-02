import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, useFichaComercial } from '../../hooks';
import { usePerfilActivo } from '../../context/PerfilContext';
import AvisoFichaComercial from '../../components/AvisoFichaComercial/AvisoFichaComercial';
import Icon from '../../components/Icon/Icon';
import { Estrellas } from '../../components/Resenas/Estrellas';
import solicitudesFleteService, { ESTADOS_FLETE } from '../../services/solicitudesFleteService';
import ubicacionService from '../../services/ubicacionService';
import { FEATURE_CONTACTO_UBICACION, FEATURE_FLETES, FEATURE_RESENAS } from '../../config/features';
import { formatearPrecio } from '../../utils/formato';
import { formatearFechaCorta } from '../../utils/fechas';
import { EstadoBadge } from '../Pedidos/comunes';
import { recorrido } from '../Fletes/SolicitudesList';
import '../Dashboard/Dashboard.css';
import '../Pedidos/Operaciones.css';
import './Paneles.css';

const ULTIMAS = 5;

/**
 * Panel del transportista (fletero).
 *
 * Muestra los datos de su vehículo (la patente solo la ve él), sus zonas, su
 * puntaje y, con FEATURE_FLETES, los fletes para hacer: los que le pidieron
 * y los abiertos de su zona.
 */
function TransportistaDashboard() {
  const { user } = useAuth();
  const { tiposFaltantes } = useFichaComercial();
  const { transportistas = [], loadingComercios } = usePerfilActivo();
  const sinFicha = tiposFaltantes.includes('transportista');
  const ficha = transportistas.find((t) => String(t.id_usuario) === String(user?.id));

  const [solicitudes, setSolicitudes] = useState([]);
  const [cargandoSolicitudes, setCargandoSolicitudes] = useState(FEATURE_FLETES);
  const [zonas, setZonas] = useState([]);

  useEffect(() => {
    if (!FEATURE_FLETES || sinFicha) return undefined;
    let vigente = true;
    solicitudesFleteService
      .listar({ como: 'fletero', limit: 50 })
      .then((lista) => vigente && setSolicitudes(lista))
      .catch(() => vigente && setSolicitudes([]))
      .finally(() => vigente && setCargandoSolicitudes(false));
    return () => {
      vigente = false;
    };
  }, [sinFicha]);

  const idsZonas = (ficha?.partidos_ids || []).join(',');
  useEffect(() => {
    if (!FEATURE_CONTACTO_UBICACION || !idsZonas) return undefined;
    let vigente = true;
    ubicacionService.partidosPorIds(idsZonas.split(',')).then((l) => vigente && setZonas(l.map((p) => p.partido)));
    return () => {
      vigente = false;
    };
  }, [idsZonas]);

  const datos = ficha
    ? [
        ['Vehículo', ficha.tipo_vehiculo || '—'],
        ['Patente (privada)', ficha.patente || '—'],
        ['Capacidad de carga', ficha.capacidad_carga || '—'],
        ['Refrigerado', ficha.refrigerado === 'y' ? 'Sí' : 'No'],
        ['Precio base', ficha.precio_base != null ? formatearPrecio(ficha.precio_base) : '—'],
        ['Precio por km', ficha.precio_por_km != null ? formatearPrecio(ficha.precio_por_km) : '—'],
      ]
    : [];

  const nuevas = solicitudes.filter((s) => s.estado === 'pedida').length;
  const enCurso = solicitudes.filter((s) => s.estado === 'aceptada').length;
  const ultimas = solicitudes.filter((s) => ['pedida', 'aceptada'].includes(s.estado)).slice(0, ULTIMAS);

  return (
    <div className="dashboard">
      <header className="panel-encabezado">
        <h1><Icon name="transportista" /> Panel transportista</h1>
        <p>Tus fletes, tu vehículo y las zonas donde trabajás.</p>
      </header>

      <AvisoFichaComercial tipo="transportista" />

      {FEATURE_FLETES && !sinFicha && (
        <section className="panel-metricas" aria-label="Resumen de tus fletes">
          <div className="panel-metrica">
            <p className="panel-metrica-titulo"><Icon name="flete" /> Para aceptar</p>
            <p className={`panel-metrica-valor ${nuevas > 0 ? 'alerta' : ''}`}>{cargandoSolicitudes ? '…' : nuevas}</p>
          </div>
          <div className="panel-metrica">
            <p className="panel-metrica-titulo"><Icon name="transportista" /> En curso</p>
            <p className="panel-metrica-valor">{cargandoSolicitudes ? '…' : enCurso}</p>
          </div>
          {FEATURE_RESENAS && ficha && (
            <div className="panel-metrica">
              <p className="panel-metrica-titulo"><Icon name="star" /> Tu puntaje</p>
              <p className="panel-metrica-valor">
                <Estrellas puntaje={ficha.puntaje_promedio} cantidad={ficha.cantidad_resenas ?? 0} />
              </p>
            </div>
          )}
        </section>
      )}

      {FEATURE_FLETES && !sinFicha && (
        <section className="dashboard-section" aria-labelledby="transportista-fletes">
          <div className="panel-seccion-cabecera">
            <h2 id="transportista-fletes">Fletes para hacer</h2>
            <Link to="/solicitudes-flete?como=fletero" className="panel-link">Ver todos →</Link>
          </div>
          {!cargandoSolicitudes && ultimas.length === 0 ? (
            <div className="panel-tarjeta">
              <p className="op-ayuda" style={{ margin: 0 }}>
                No tenés fletes pendientes. Te avisamos por mail cuando alguien te pida uno; los abiertos de tus zonas
                aparecen acá.
              </p>
            </div>
          ) : (
            <ul className="op-lista">
              {ultimas.map((s) => (
                <li key={s.id}>
                  <Link to={`/solicitudes-flete/${s.id}?como=fletero`} className="op-item">
                    <span className="op-item-titulo">#{s.id} · {recorrido(s)}</span>
                    <EstadoBadge estado={s.estado} estados={ESTADOS_FLETE} />
                    <span className="op-item-detalle">
                      {s.carga}
                      {s.fecha ? ` · Para el ${formatearFechaCorta(s.fecha)}` : ''}
                      {!s.transportista_id ? ' · Abierta' : ''}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {!sinFicha && (
        <section className="dashboard-section" aria-labelledby="transportista-datos">
          <div className="panel-seccion-cabecera">
            <h2 id="transportista-datos">Tu vehículo</h2>
            {ficha && (
              <Link to={`/transportistas/${ficha.id}/editar`} className="panel-link">Editar mis datos →</Link>
            )}
          </div>
          <div className="panel-tarjeta">
            {loadingComercios ? (
              <div className="panel-datos" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="esqueleto esqueleto-linea" style={{ display: 'block' }} />
                ))}
              </div>
            ) : (
              <dl className="panel-datos">
                {datos.map(([etiqueta, valor]) => (
                  <div key={etiqueta}>
                    <dt>{etiqueta}</dt>
                    <dd>{valor}</dd>
                  </div>
                ))}
              </dl>
            )}
            {FEATURE_CONTACTO_UBICACION && ficha && (
              <p className="op-ayuda">
                <Icon name="location" />{' '}
                {zonas.length
                  ? `Trabajás en: ${zonas.join(', ')}.`
                  : 'Todavía no cargaste tus zonas: sin ellas no aparecés en el directorio de fletes.'}
              </p>
            )}
          </div>
        </section>
      )}

      {!FEATURE_FLETES && (
        <div className="panel-aviso">
          <Icon name="transportista" />
          <span>
            <strong>Solicitudes de flete, próximamente.</strong> Cuando los compradores puedan pedir
            fletes, las solicitudes y tus viajes van a aparecer en este panel.
          </span>
        </div>
      )}
    </div>
  );
}

export default TransportistaDashboard;
