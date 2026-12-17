import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../Icon/Icon';
import Logo from '../Marca/Logo';
import { NOMBRE_SITIO } from '../../config/sitio';
import useAuth from '../../hooks/useAuth';
import { useRubrosPublicos } from '../../hooks/useRubrosPublicos';
import { usePerfilActivo } from '../../context/PerfilContext';
import PerfilSelector from '../PerfilSelector/PerfilSelector';
import { EVENTO_UBICACION, leerUbicacion } from '../../utils/ubicacion';
import BuscadorInteligente from './BuscadorInteligente';
import MiniCarrito from './MiniCarrito';
import Campana from '../Campana/Campana';
import { FEATURE_CONTACTO_UBICACION, FEATURE_NOTIFICACIONES, FEATURE_PEDIDOS } from '../../config/features';
import ModalZona from './ModalZona';
import './Tienda.css';

const RUBROS_EN_BARRA = 6;

// Mismo corte que en Tienda.css: debajo, los íconos van en la fila 1
const CONSULTA_MOVIL = '(max-width: 640px)';

/**
 * true en el celular. La campana va en un solo lugar (fila 1 o fila 2) para
 * que no haya dos copias preguntando el contador a la vez.
 */
function useEsMovil() {
  const [movil, setMovil] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(CONSULTA_MOVIL).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(CONSULTA_MOVIL);
    if (!mq) return undefined;
    const cambio = () => setMovil(mq.matches);
    mq.addEventListener?.('change', cambio);
    return () => mq.removeEventListener?.('change', cambio);
  }, []);
  return Boolean(movil);
}

/** Acceso directo a "Mis pedidos", al lado del carrito, para seguir lo que se compró. */
function AccesoMisPedidos() {
  return (
    <Link to="/pedidos" className="encabezado-icono-btn encabezado-pedidos" title="Mis pedidos">
      <Icon name="receipt" />
      <span className="encabezado-pedidos-texto">Mis pedidos</span>
    </Link>
  );
}

/**
 * Encabezado de la tienda (home pública, búsqueda y pantallas del comprador).
 *
 * Sigue la estructura de los marketplaces grandes:
 *  - fila 1: marca · buscador grande · (escritorio) acceso a la cuenta
 *  - fila 2: zona · rubros · cuenta y carrito
 * En el celular: marca y carrito arriba, el buscador a todo el ancho y la
 * zona debajo; los rubros se eligen desde los filtros de la búsqueda.
 */
function EncabezadoTienda() {
  const { isAuthenticated } = useAuth();
  const { panelUrl } = usePerfilActivo();
  const { rubros } = useRubrosPublicos();

  const [zona, setZona] = useState(() => leerUbicacion()?.texto || '');
  const [eligiendoZona, setEligiendoZona] = useState(false);
  useEffect(() => {
    const actualizar = () => setZona(leerUbicacion()?.texto || '');
    window.addEventListener(EVENTO_UBICACION, actualizar);
    return () => window.removeEventListener(EVENTO_UBICACION, actualizar);
  }, []);

  const inicio = isAuthenticated ? panelUrl : '/';
  const verPedidos = isAuthenticated && FEATURE_PEDIDOS;
  // La campana también para el comprador (reporte de Joaquín, 17/12)
  const verCampana = isAuthenticated && FEATURE_NOTIFICACIONES;
  const esMovil = useEsMovil();

  return (
    <header className="encabezado-tienda">
      <div className="encabezado-fila encabezado-fila-1">
        <Link to={inicio} className="encabezado-marca" aria-label={`${NOMBRE_SITIO}, inicio`}>
          <Logo fondo="oscuro" tamano={34} />
        </Link>

        <BuscadorInteligente />

        <div className="encabezado-carrito-movil">
          {verPedidos && <AccesoMisPedidos />}
          {verCampana && esMovil && <Campana />}
          <MiniCarrito />
        </div>
      </div>

      <div className="encabezado-fila encabezado-fila-2">
        <button type="button" className="encabezado-zona" onClick={() => setEligiendoZona(true)}>
          <Icon name="location" />
          <span>
            <small>{zona ? 'Tu zona' : 'Elegí tu zona'}</small>
            <strong>{zona || 'Ver comercios cercanos'}</strong>
          </span>
        </button>

        <nav className="encabezado-rubros" aria-label="Rubros">
          <Link to="/buscar">Todos los productos</Link>
          {rubros.slice(0, RUBROS_EN_BARRA).map((r) => (
            <Link key={r.id} to={`/buscar?rubro=${r.id}`}>{r.nombre}</Link>
          ))}
          {isAuthenticated && <Link to="/mayoristas">Mayoristas</Link>}
          {FEATURE_CONTACTO_UBICACION && <Link to="/fletes">Fletes</Link>}
        </nav>

        <div className="encabezado-cuenta">
          {isAuthenticated ? (
            <PerfilSelector />
          ) : (
            <>
              <Link to="/registro">Creá tu cuenta</Link>
              <Link to="/login">Ingresá</Link>
            </>
          )}
          <div className="encabezado-carrito-escritorio">
            {verPedidos && <AccesoMisPedidos />}
            {verCampana && !esMovil && <Campana />}
            <MiniCarrito />
          </div>
        </div>
      </div>

      {eligiendoZona && <ModalZona onClose={() => setEligiendoZona(false)} />}
    </header>
  );
}

export default EncabezadoTienda;
