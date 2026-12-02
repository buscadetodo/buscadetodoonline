import React, { useEffect, useRef, useState } from 'react';
import useAuth from '../../hooks/useAuth';
import { useCarrito } from '../../context/CarritoContext';
import { tomarCompraPendiente } from '../../utils/carrito';
import { formatearNumero } from '../../utils/formato';
import mensajeDeError from '../../api/mensajeDeError';
import FichaConCarrito from './FichaConCarrito';

/**
 * Retoma lo que alguien eligió en el catálogo antes de tener sesión.
 *
 * En la home pública, "Agregar al carrito" sin sesión guarda el producto y la
 * cantidad y pide ingresar o registrarse. Después del login (o del registro)
 * se suma esa selección al carrito y se vuelve a abrir la ficha
 * confirmándolo, para que no tenga que buscar el producto de nuevo. Si no se
 * pudo sumar (p. ej. email sin verificar o un producto con variantes), la
 * ficha se abre igual con el motivo, para que lo agregue desde ahí.
 */
function RetomarCompra() {
  const { user } = useAuth();
  const { agregar } = useCarrito();
  const [retomada, setRetomada] = useState(null);
  const revisada = useRef(false);

  // Se revisa una sola vez, cuando ya se sabe quién es el usuario. El ref
  // evita sumar dos veces si el efecto corre de nuevo (StrictMode en dev).
  useEffect(() => {
    if (!user?.id || revisada.current) return;
    revisada.current = true;
    const pendiente = tomarCompraPendiente();
    if (!pendiente) return;
    agregar(pendiente.producto, pendiente.cantidad)
      .then((total) => {
        if (total > 0) setRetomada({ ...pendiente, aviso: `Listo: sumamos ${formatearNumero(pendiente.cantidad)} a tu carrito.` });
      })
      .catch((err) =>
        setRetomada({ ...pendiente, aviso: `No lo pudimos sumar solo: ${mensajeDeError(err, 'probá de nuevo desde acá.')}` })
      );
  }, [user?.id, agregar]);

  if (!retomada) return null;
  return <FichaConCarrito producto={retomada.producto} avisoInicial={retomada.aviso} onClose={() => setRetomada(null)} />;
}

export default RetomarCompra;
