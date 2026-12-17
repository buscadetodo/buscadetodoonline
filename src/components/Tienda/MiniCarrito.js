import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../Icon/Icon';
import useAuth from '../../hooks/useAuth';
import { useCarrito } from '../../context/CarritoContext';
import { formatearNumero, formatearPrecio } from '../../utils/formato';
import './Tienda.css';

/**
 * Ícono del carrito con la cantidad de productos distintos (no de unidades:
 * en un pedido mayorista se satura enseguida) y un desplegable con lo que
 * tiene guardado. El carrito viene de CarritoContext (API o navegador).
 */
function MiniCarrito() {
  const { isAuthenticated } = useAuth();
  const [abierto, setAbierto] = useState(false);
  const caja = useRef(null);
  const { items, unidades, total } = useCarrito();
  const productos = items.length;

  // Cerrar con Escape o clic afuera
  useEffect(() => {
    if (!abierto) return undefined;
    const afuera = (e) => caja.current && !caja.current.contains(e.target) && setAbierto(false);
    const tecla = (e) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('mousedown', afuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', afuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);


  return (
    <div className="mini-carrito" ref={caja}>
      <button
        type="button"
        className="encabezado-icono-btn"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        aria-haspopup="dialog"
        aria-label={
          productos
            ? `Carrito: ${productos} ${productos === 1 ? 'producto' : 'productos'} (${unidades} ${unidades === 1 ? 'unidad' : 'unidades'})`
            : 'Carrito vacío'
        }
      >
        <Icon name="cart" />
        {productos > 0 && <span className="mini-carrito-contador">{productos > 99 ? '99+' : productos}</span>}
      </button>

      {abierto && (
        <div className="mini-carrito-panel" role="dialog" aria-label="Tu carrito">
          {!isAuthenticated ? (
            <div className="mini-carrito-vacio">
              <p><strong>Tu carrito</strong></p>
              <p>Ingresá a tu cuenta para armar tu carrito y verlo desde cualquier pantalla.</p>
              <Link to="/login" className="tienda-btn tienda-btn-primario" onClick={() => setAbierto(false)}>Ingresar</Link>
            </div>
          ) : items.length === 0 ? (
            <div className="mini-carrito-vacio">
              <p><strong>Tu carrito está vacío</strong></p>
              <p>Abrí un producto y tocá "Agregar al carrito".</p>
              <Link to="/buscar" className="tienda-btn tienda-btn-secundario" onClick={() => setAbierto(false)}>Ver productos</Link>
            </div>
          ) : (
            <>
              <ul className="mini-carrito-lista">
                {items.map((i) => (
                  <li key={i.id}>
                    <span className="mini-carrito-img">
                      {i.imagen_url ? <img src={i.imagen_url} alt="" /> : <Icon name="package" />}
                    </span>
                    <span className="mini-carrito-dato">
                      <span className="mini-carrito-nombre">
                        {i.nombre}
                        {i.variante ? ` (${i.variante})` : ''}
                      </span>
                      <span className="mini-carrito-cant">
                        {formatearNumero(i.cantidad)} × {formatearPrecio(i.precio)}
                      </span>
                    </span>
                    <span className="mini-carrito-sub">{formatearPrecio(i.subtotal)}</span>
                  </li>
                ))}
              </ul>
              <p className="mini-carrito-total">
                Total <strong>{formatearPrecio(total)}</strong>
              </p>
              <Link to="/carrito" className="tienda-btn tienda-btn-primario mini-carrito-ver" onClick={() => setAbierto(false)}>
                Ver carrito
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default MiniCarrito;
