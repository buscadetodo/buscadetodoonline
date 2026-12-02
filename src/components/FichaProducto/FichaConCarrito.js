import React, { useState } from 'react';
import { useCatalogoComercios, useRubrosAutoload } from '../../hooks';
import { useCarrito } from '../../context/CarritoContext';
import { formatearNumero } from '../../utils/formato';
import FichaProducto from './FichaProducto';
import { urlTiendaDe } from '../Tienda/urlTienda';

/**
 * Ficha de producto para quien ya tiene sesión: "Agregar al carrito" guarda
 * en el carrito del usuario (en la API o en el navegador, según
 * FEATURE_PEDIDOS) y lo confirma dentro de la misma ficha.
 *
 * @param {Object}   props.producto
 * @param {string}   [props.avisoInicial]  confirmación a mostrar al abrir (p. ej. al retomar tras el login)
 * @param {Function} props.onClose
 */
function FichaConCarrito({ producto, avisoInicial, onClose }) {
  const { nombreDe } = useCatalogoComercios();
  const { rubros } = useRubrosAutoload(50, 0);
  const { agregar: agregarAlCarrito, cantidadDe } = useCarrito();
  const [aviso, setAviso] = useState(avisoInicial || '');

  // Si falla, la ficha muestra el error (stock, variante, email sin verificar)
  const agregar = async (cantidad, varianteId) => {
    setAviso('');
    await agregarAlCarrito(producto, cantidad, varianteId);
    setAviso(`Sumaste ${formatearNumero(cantidad)} al carrito.`);
  };

  const rubro = (rubros || []).find((r) => r.id === producto.rubro_id)?.rubro || '';

  return (
    <FichaProducto
      producto={producto}
      comercio={nombreDe(producto)}
      comercioUrl={urlTiendaDe(producto)}
      rubro={rubro}
      enCarrito={cantidadDe(producto.id)}
      aviso={aviso}
      onAgregar={agregar}
      onClose={onClose}
    />
  );
}

export default FichaConCarrito;
