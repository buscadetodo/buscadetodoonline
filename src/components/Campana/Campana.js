import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import notificacionesService, { estaLeida } from '../../services/notificacionesService';
import mensajeDeError from '../../api/mensajeDeError';
import { formatearFechaHora } from '../../utils/fechas';
import Icon from '../Icon/Icon';
import './Campana.css';

// Cada cuánto se pregunta el contador mientras la pestaña está a la vista
const INTERVALO_MS = 60 * 1000;

const ICONO_TIPO = {
  pedido_nuevo: 'receipt',
  pedido_estado: 'package',
  pedido_mensaje: 'mensajes',
  flete_nuevo: 'van',
  flete_aceptado: 'flete',
  flete_estado: 'flete',
  flete_mensaje: 'mensajes',
  pedido_voy_en_camino: 'car',
};

/**
 * Campana del header (R-006): contador de no leídas y las últimas 20. Al
 * abrir una, se marca leída y se va al link (p. ej. /pedidos/10).
 */
function Campana() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [noLeidas, setNoLeidas] = useState(0);
  const [abierta, setAbierta] = useState(false);
  const [lista, setLista] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const caja = useRef(null);
  const boton = useRef(null);

  const actualizarContador = useCallback(() => {
    if (typeof document !== 'undefined' && document.hidden) return;
    notificacionesService.contador().then(setNoLeidas).catch(() => {});
  }, []);

  // Al entrar, cada minuto, al volver a la pestaña y al cambiar de página
  useEffect(() => {
    actualizarContador();
    const t = setInterval(actualizarContador, INTERVALO_MS);
    document.addEventListener('visibilitychange', actualizarContador);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', actualizarContador);
    };
  }, [actualizarContador]);
  useEffect(() => {
    actualizarContador();
    setAbierta(false);
  }, [pathname, actualizarContador]);

  const cargarLista = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      setLista(await notificacionesService.listar({ limit: 20 }));
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos cargar las notificaciones.'));
    } finally {
      setCargando(false);
    }
  }, []);

  const alternar = () => {
    if (!abierta) cargarLista();
    setAbierta(!abierta);
  };

  // Cerrar con Escape o tocando afuera
  useEffect(() => {
    if (!abierta) return undefined;
    const alTocar = (e) => {
      if (caja.current && !caja.current.contains(e.target)) setAbierta(false);
    };
    const alTeclear = (e) => {
      if (e.key === 'Escape') {
        setAbierta(false);
        boton.current?.focus();
      }
    };
    document.addEventListener('mousedown', alTocar);
    document.addEventListener('keydown', alTeclear);
    return () => {
      document.removeEventListener('mousedown', alTocar);
      document.removeEventListener('keydown', alTeclear);
    };
  }, [abierta]);

  const abrir = (n) => {
    if (!estaLeida(n)) {
      setLista((prev) => prev.map((x) => (x.id === n.id ? { ...x, leida: 'y' } : x)));
      setNoLeidas((c) => Math.max(0, c - 1));
      notificacionesService.marcarLeida(n.id).catch(() => {});
    }
    setAbierta(false);
    if (typeof n.link === 'string' && n.link.startsWith('/')) navigate(n.link);
  };

  const marcarTodas = async () => {
    try {
      await notificacionesService.marcarTodas();
      setLista((prev) => prev.map((x) => ({ ...x, leida: 'y' })));
      setNoLeidas(0);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudieron marcar como leídas.'));
    }
  };

  const etiqueta = noLeidas ? `Notificaciones: ${noLeidas} sin leer` : 'Notificaciones';

  return (
    <div className="campana" ref={caja}>
      <button
        ref={boton}
        type="button"
        className="campana-boton"
        onClick={alternar}
        aria-label={etiqueta}
        title={etiqueta}
        aria-expanded={abierta}
        aria-haspopup="true"
      >
        <Icon name="campana" />
        {noLeidas > 0 && <span className="campana-contador" aria-hidden="true">{noLeidas > 99 ? '99+' : noLeidas}</span>}
      </button>

      {abierta && (
        <div className="campana-panel" role="region" aria-label="Notificaciones">
          <div className="campana-cabecera">
            <strong>Notificaciones</strong>
            {lista.some((n) => !estaLeida(n)) && (
              <button type="button" className="campana-todas" onClick={marcarTodas}>
                Marcar todas como leídas
              </button>
            )}
          </div>
          {cargando && <p className="campana-vacio"><Icon name="loading" /> Cargando…</p>}
          {error && <p className="campana-vacio" role="alert"><Icon name="warning" /> {error}</p>}
          {!cargando && !error && lista.length === 0 && <p className="campana-vacio">No tenés notificaciones.</p>}
          {lista.length > 0 && (
            <ul className="campana-lista">
              {lista.map((n) => (
                <li key={n.id}>
                  <button type="button" className={`campana-item${estaLeida(n) ? '' : ' no-leida'}`} onClick={() => abrir(n)}>
                    <Icon name={ICONO_TIPO[n.tipo] || 'campana'} />
                    <span className="campana-texto">
                      {n.texto}
                      {(n.creado || n.fecha) && <small>{formatearFechaHora(n.creado || n.fecha)}</small>}
                    </span>
                    {!estaLeida(n) && <span className="solo-lectores">(sin leer)</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default Campana;
