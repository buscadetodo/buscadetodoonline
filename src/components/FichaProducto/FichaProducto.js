import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../Modal/Modal';
import Icon from '../Icon/Icon';
import { formatearNumero, formatearPrecio } from '../../utils/formato';
import { guardarVisto } from '../../utils/vistos';
import productosService, { stockDisponible } from '../../services/productosService';
import mensajeDeError from '../../api/mensajeDeError';
import { FEATURE_IMAGENES, FEATURE_PEDIDOS, FEATURE_RESENAS } from '../../config/features';
import ModalDenuncia from '../Resenas/ModalDenuncia';
import './FichaProducto.css';

/**
 * Ficha flotante de un producto: se abre sobre el catálogo sin cambiar de
 * página. Muestra todo lo que la API tiene del producto y, al costado, el
 * selector de cantidad (− / +) con el subtotal y "Agregar al carrito".
 *
 * Qué pasa al agregar lo decide quien la abre (`onAgregar(cantidad)`): sin
 * sesión se pide ingresar; con sesión se guarda en el carrito.
 *
 * @param {Object}   props.producto        producto tal como lo devuelve /productos/
 * @param {string}   [props.comercio]      nombre del comercio que lo vende
 * @param {string}   [props.comercioUrl]   ruta a la tienda del comercio
 * @param {string}   [props.rubro]         nombre del rubro
 * @param {number}   [props.enCarrito]     unidades que ya tiene en el carrito
 * @param {number}   [props.cantidadInicial]
 * @param {string}   [props.aviso]         mensaje de confirmación para mostrar arriba del botón
 * @param {Function} props.onAgregar       recibe la cantidad elegida y la variante (o null);
 *                                         si devuelve una promesa que falla, se muestra el error
 *
 * R-005: con FEATURE_PEDIDOS o FEATURE_IMAGENES se pide el detalle del
 * producto (GET /productos/{id}) para tener la galería (`imagenes`) y las
 * variantes. Devolución 02/12: `variantes[]` = { id, tipo, nombre, sku, stock,
 * precio (null = el del producto), imagen_url, activo 'y'|'n' }; los tramos van
 * en `precios[]` = { desde_cantidad, precio } y cuentan la suma de todas las
 * variantes.
 * @param {Function} props.onClose
 */
function FichaProducto({
  producto,
  comercio,
  comercioUrl,
  rubro,
  enCarrito = 0,
  cantidadInicial = 1,
  aviso,
  onAgregar,
  onClose,
}) {
  const [detalle, setDetalle] = useState(null);
  const [varianteId, setVarianteId] = useState('');
  const [imagenActiva, setImagenActiva] = useState(0);
  const [agregando, setAgregando] = useState(false);
  const [errorAgregar, setErrorAgregar] = useState('');
  const [denunciar, setDenunciar] = useState(false);

  useEffect(() => {
    if (!FEATURE_PEDIDOS && !FEATURE_IMAGENES) return undefined;
    let vigente = true;
    productosService
      .getById(producto.id)
      .then((r) => vigente && setDetalle(r?.data ?? r))
      .catch(() => {}); // sin detalle se muestra lo que vino en el listado
    return () => {
      vigente = false;
    };
  }, [producto.id]);

  const datos = detalle?.id ? { ...producto, ...detalle } : producto;
  const variantes =
    FEATURE_PEDIDOS && Array.isArray(datos.variantes)
      ? datos.variantes.filter((v) => v && v.activo !== 'n' && v.activo !== false)
      : [];
  const tipoVariante = variantes.find((v) => v.tipo)?.tipo || '';
  const variante = variantes.find((v) => String(v.id) === String(varianteId)) || null;
  const imagenes = Array.isArray(datos.imagenes)
    ? datos.imagenes.map((i) => (typeof i === 'string' ? i : i?.url)).filter(Boolean)
    : [];
  if (datos.imagen_url && !imagenes.includes(datos.imagen_url)) imagenes.unshift(datos.imagen_url);
  const imagen = variante?.imagen_url || imagenes[Math.min(imagenActiva, imagenes.length - 1)] || '';
  const tramos = [datos.precios, datos.precios_por_cantidad, datos.tramos].find((t) => Array.isArray(t) && t.length > 0);

  // Sin opción elegida, el stock de un producto con opciones es la suma de las
  // visibles. El detalle trae todas las opciones (también las ocultas) pero no
  // `stock_total`: si las trae, se suma desde ahí aunque estén todas ocultas.
  const conOpciones = FEATURE_PEDIDOS && Array.isArray(datos.variantes) && datos.variantes.length > 0;
  const stock = variante
    ? Number(variante.stock) || 0
    : conOpciones
      ? variantes.reduce((s, v) => s + (Number(v.stock) || 0), 0)
      : stockDisponible(datos);
  // Con variantes, la API controla el stock de cada una (y suma el carrito): acá no se descuenta
  const disponible = variantes.length ? stock : Math.max(stock - enCarrito, 0);
  const precio = Number(variante?.precio ?? datos.precio) || 0;
  const minimo = Math.max(1, Number(datos.cantidad_minima) || 1);
  const multiplo = Math.max(1, Number(datos.multiplo) || 1);

  const acotar = (n) => Math.min(Math.max(Math.round(n) || 1, 1), Math.max(disponible, 1));
  const [cantidad, setCantidad] = useState(() => acotar(Math.max(cantidadInicial, minimo)));
  // El campo admite quedar vacío mientras se escribe; al salir se corrige.
  const [texto, setTexto] = useState(String(cantidad));

  // Precio por cantidad (R-006): rige el tramo más alto alcanzado. Como en el
  // carrito, cuenta lo que ya hay de este producto más lo que se suma, y el
  // tramo reemplaza el precio del producto o de la opción (informe de Joaquín
  // 15/12: la ficha mostraba 5000 con 12 u. y el carrito cobraba 4000).
  const escalones = (Array.isArray(tramos) ? tramos : [])
    .map((t) => ({ desde: Number(t.desde_cantidad ?? t.desde ?? t.cantidad_desde) || 0, precio: Number(t.precio) || 0 }))
    .filter((t) => t.desde > 0 && t.precio > 0)
    .sort((a, b) => a.desde - b.desde);
  const unidadesParaTramo = cantidad + (Number(enCarrito) || 0);
  const tramoActivo = [...escalones].reverse().find((t) => unidadesParaTramo >= t.desde) || null;
  const precioUnitario = tramoActivo ? tramoActivo.precio : precio;

  // Si piden más de lo que hay, se recorta al stock y se avisa (antes se recortaba en silencio)
  const [tope, setTope] = useState('');
  const avisarTope = (pedidas) => {
    if (!(pedidas > disponible) || disponible < 1) {
      setTope('');
      return;
    }
    const cuantas = `${formatearNumero(disponible)} ${disponible === 1 ? 'unidad' : 'unidades'}`;
    setTope(
      enCarrito > 0 && !variantes.length
        ? `Solo podés sumar ${cuantas} más (ya tenés ${formatearNumero(enCarrito)} en el carrito). Si necesitás más, consultale al vendedor por el faltante.`
        : `Solo se pueden pedir ${cuantas}: es el stock disponible. Si necesitás más, consultale al vendedor por el faltante.`
    );
  };

  const fijar = (n) => {
    const valor = acotar(n);
    avisarTope(Math.round(n) || 0);
    setCantidad(valor);
    setTexto(String(valor));
  };

  const alEscribir = (e) => {
    const limpio = e.target.value.replace(/\D/g, '').slice(0, 5);
    setTexto(limpio);
    if (limpio) {
      avisarTope(Number(limpio));
      setCantidad(acotar(Number(limpio)));
    }
  };

  // R-006: pausada sigue visible, pero la API no la deja sumar (400 producto_pausado)
  const pausado = datos.pausado === 'y' || datos.pausado === true;
  const sinStock = stock === 0;
  const todoEnCarrito = !sinStock && disponible === 0;
  const faltaVariante = variantes.length > 0 && !variante;
  const puedeAgregar = !pausado && !sinStock && !todoEnCarrito && !agregando;
  const titulo = `ficha-producto-titulo-${producto.id}`;

  // Para la fila "Vistos recientemente"
  useEffect(() => {
    guardarVisto(producto);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [producto.id]);

  const agregar = async (e) => {
    e.preventDefault();
    if (!puedeAgregar) return;
    if (faltaVariante) {
      setErrorAgregar('Elegí una opción antes de agregar.');
      return;
    }
    if (cantidad < minimo || cantidad % multiplo !== 0) {
      const deA = multiplo > 1 ? `Se vende de a ${formatearNumero(multiplo)} unidades` : '';
      const min = minimo > 1 ? `la compra mínima es de ${formatearNumero(minimo)}` : '';
      setErrorAgregar(`${[deA, min].filter(Boolean).join(' y ')}.`.replace(/^./, (c) => c.toUpperCase()));
      return;
    }
    setErrorAgregar('');
    setAgregando(true);
    try {
      await onAgregar(cantidad, variante ? variante.id : null);
      fijar(minimo); // si la ficha sigue abierta, se arranca de nuevo desde el mínimo
    } catch (err) {
      setErrorAgregar(mensajeDeError(err, 'No pudimos sumarlo al carrito. Probá de nuevo.'));
    } finally {
      setAgregando(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      titleId={titulo}
      overlayClassName="ficha-overlay"
      className="ficha-producto"
    >
      <button type="button" className="ficha-cerrar" onClick={onClose} aria-label="Cerrar">
        <Icon name="close" />
      </button>

      <div className="ficha-imagen">
        {imagen ? <img src={imagen} alt={producto.nombre} /> : <Icon name="package" />}
        {imagenes.length > 1 && (
          <div className="ficha-miniaturas" role="group" aria-label="Fotos del producto">
            {imagenes.map((url, n) => (
              <button
                key={url}
                type="button"
                className={n === imagenActiva ? 'activa' : ''}
                onClick={() => setImagenActiva(n)}
                aria-label={`Foto ${n + 1} de ${imagenes.length}`}
                aria-pressed={n === imagenActiva}
              >
                <img src={url} alt="" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="ficha-info">
        {(comercio || rubro) && (
          <p className="ficha-meta">
            {comercio && comercioUrl ? (
              <Link to={comercioUrl} className="ficha-comercio" onClick={onClose}>
                <Icon name="minorista" /> {comercio}
              </Link>
            ) : (
              comercio
            )}
            {comercio && rubro && ' · '}
            {rubro}
          </p>
        )}
        <h2 id={titulo} className="ficha-nombre">{producto.nombre}</h2>
        {(datos.marca || datos.modelo) && (
          <p className="ficha-minimo">{[datos.marca, datos.modelo].filter(Boolean).join(' · ')}</p>
        )}
        <p className="ficha-precio">
          {escalones.length > 0 ? (
            // Con tramos se muestra el precio de la cantidad elegida
            formatearPrecio(precioUnitario)
          ) : (
            <>
              {!variante && Number(datos.tiene_variantes) > 0 && datos.precio_desde != null ? 'Desde ' : ''}
              {formatearPrecio(!variante && Number(datos.tiene_variantes) > 0 && datos.precio_desde != null ? datos.precio_desde : precio)}
            </>
          )}
          <small className="ficha-unidad"> por {datos.unidad_venta || 'unidad'}</small>
        </p>
        {escalones.length > 0 && (
          <ul className="ficha-tramos" aria-label="Precio por cantidad">
            {escalones.map((t) => {
              const activo = tramoActivo?.desde === t.desde;
              return (
                <li key={t.desde} className={activo ? 'activo' : ''}>
                  Desde {formatearNumero(t.desde)} u.: <strong>{formatearPrecio(t.precio)}</strong>
                  {activo && <span className="ficha-tramo-tuyo"> · tu precio</span>}
                </li>
              );
            })}
          </ul>
        )}
        <p className={`ficha-stock ${sinStock || pausado ? 'sin-stock' : ''}`}>
          {pausado
            ? 'Publicación pausada: el comercio no la está vendiendo por ahora'
            : sinStock
              ? 'Sin stock por ahora'
              : `${formatearNumero(stock)} disponibles${datos.unidad_venta ? ` (${datos.unidad_venta})` : ''}`}
        </p>

        <div className="ficha-descripcion">
          <h3>Descripción</h3>
          {producto.descripcion ? (
            <p>{producto.descripcion}</p>
          ) : (
            <p className="ficha-sin-dato">El comercio todavía no cargó una descripción.</p>
          )}
        </div>

        <form className="ficha-compra" onSubmit={agregar}>
          {variantes.length > 0 && (
            <div className="ficha-variante">
              <label htmlFor={`ficha-variante-${producto.id}`}>
                {tipoVariante ? tipoVariante.charAt(0).toUpperCase() + tipoVariante.slice(1) : 'Opción'}
              </label>
              <select
                id={`ficha-variante-${producto.id}`}
                value={varianteId}
                onChange={(e) => {
                  setVarianteId(e.target.value);
                  setErrorAgregar('');
                }}
              >
                <option value="">Elegí una opción</option>
                {variantes.map((v) => {
                  const agotada = v.stock !== undefined && v.stock !== null && Number(v.stock) <= 0;
                  return (
                    <option key={v.id} value={v.id} disabled={agotada}>
                      {v.nombre || v.descripcion || v.valor || `Opción ${v.id}`}
                      {agotada ? ' (sin stock)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          )}
          {(minimo > 1 || multiplo > 1) && (
            <p className="ficha-minimo">
              {[
                multiplo > 1 && `Se vende de a ${formatearNumero(multiplo)} u.`,
                minimo > 1 && `Compra mínima ${formatearNumero(minimo)} u.`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
          {!pausado && !sinStock && !todoEnCarrito && (
            <div className="ficha-cantidad">
              <label htmlFor={`ficha-cantidad-${producto.id}`}>Cantidad</label>
              <div className="selector-cantidad">
                <button
                  type="button"
                  onClick={() => fijar(cantidad - multiplo)}
                  disabled={cantidad <= minimo}
                  aria-label="Quitar uno"
                >
                  <Icon name="minus" />
                </button>
                <input
                  id={`ficha-cantidad-${producto.id}`}
                  type="text"
                  inputMode="numeric"
                  value={texto}
                  onChange={alEscribir}
                  onBlur={() => fijar(cantidad)}
                  aria-describedby={`ficha-subtotal-${producto.id}`}
                />
                <button
                  type="button"
                  onClick={() => fijar(cantidad + multiplo)}
                  disabled={cantidad >= disponible}
                  aria-label="Agregar uno"
                >
                  <Icon name="add" />
                </button>
              </div>
              <p id={`ficha-subtotal-${producto.id}`} className="ficha-subtotal">
                Subtotal <strong>{formatearPrecio(precioUnitario * cantidad)}</strong>
                {tramoActivo && precioUnitario !== precio && (
                  <small> ({formatearNumero(cantidad)} × {formatearPrecio(precioUnitario)})</small>
                )}
              </p>
            </div>
          )}

          {tope && !sinStock && !todoEnCarrito && (
            <p className="ficha-tope" role="status">
              <Icon name="warning" /> {tope}
            </p>
          )}

          {enCarrito > 0 && (
            <p className="ficha-en-carrito">
              <Icon name="cart" /> Ya tenés {formatearNumero(enCarrito)} en tu carrito
              {todoEnCarrito && ': es todo el stock publicado'}.
            </p>
          )}

          {aviso && (
            <p className="ficha-aviso" role="status">
              <Icon name="success" /> {aviso}
            </p>
          )}

          {errorAgregar && (
            <p className="ficha-error" role="alert">
              <Icon name="warning" /> {errorAgregar}
            </p>
          )}

          <button type="submit" className="ficha-btn-agregar" disabled={!puedeAgregar}>
            <Icon name={agregando ? 'loading' : 'cart'} />{' '}
            {pausado ? 'Pausada' : sinStock ? 'Sin stock' : agregando ? 'Agregando…' : 'Agregar al carrito'}
          </button>
        </form>

        {FEATURE_RESENAS && (
          <button type="button" className="link-suave ficha-denunciar" onClick={() => setDenunciar(true)}>
            <Icon name="denunciar" /> Denunciar este producto
          </button>
        )}
        {denunciar && <ModalDenuncia tipo="producto" id={producto.id} onClose={() => setDenunciar(false)} />}
      </div>
    </Modal>
  );
}

export default FichaProducto;
