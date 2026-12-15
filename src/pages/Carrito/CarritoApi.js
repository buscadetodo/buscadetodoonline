import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { useCarrito } from '../../context/CarritoContext';
import mayoristasService from '../../services/mayoristasService';
import minoristasService from '../../services/minoristasService';
import pedidosService, { ENTREGAS, FORMAS_PAGO } from '../../services/pedidosService';
import mensajeDeError, { codigoDeError } from '../../api/mensajeDeError';
import { formatearNumero, formatearPrecio } from '../../utils/formato';
import Icon from '../../components/Icon/Icon';
import Modal from '../../components/Modal/Modal';
import { useToast } from '../../components/Toast/Toast';
import TiendaLayout from '../../components/Tienda/TiendaLayout';
import { SelectorCantidad } from './Carrito';
import compradoresService, { textoDireccion } from '../../services/compradoresService';
import {
  CamposDireccion,
  DIRECCION_VACIA,
  bodyDireccion,
  errorDireccion,
  formDireccion,
  useMisDirecciones,
} from '../../components/Direcciones/Direcciones';
import '../../components/FichaProducto/FichaProducto.css'; // selector − / +
import './Carrito.css';

const SERVICIOS = { mayorista: mayoristasService, minorista: minoristasService };
const claveDe = (g) => `${g.comercio_tipo}:${g.comercio_id}`;

const MENSAJES_PEDIDO = {
  carrito_vacio: 'No quedan productos de este comercio en tu carrito. Recargá la página.',
  item_no_disponible: 'Algún producto ya no tiene stock suficiente. Revisá las cantidades y probá de nuevo.',
  pedido_minimo_no_alcanzado: 'Todavía no llegás al pedido mínimo de este comercio.',
  retiro_no_permitido:
    'Tenés dos retiros en efectivo que no pasaste a buscar a tiempo, así que no podés pedir otro retiro pagando en efectivo. Elegí transferencia, débito o "a convenir", o pedilo con envío.',
  producto_pausado: 'Un producto de este pedido está pausado por el comercio. Sacalo del carrito para mandar el pedido.',
};

/**
 * Cantidad nueva respetando mínimo y múltiplo del producto, o null si no se
 * puede (bajar del mínimo). Los botones − / + mueven de a un múltiplo; lo que
 * se escribe a mano se redondea al múltiplo más cercano.
 */
function ajustarCantidad(item, n) {
  const { cantidad, multiplo, cantidad_minima: minimo } = item;
  let v = n;
  if (multiplo > 1) {
    if (n === cantidad + 1) v = cantidad + multiplo;
    else if (n === cantidad - 1) v = cantidad - multiplo;
    else v = Math.max(multiplo, Math.round(n / multiplo) * multiplo);
  }
  if (v < minimo || v < 1 || v === cantidad) return null;
  return v;
}

/**
 * Carrito guardado en la API (FEATURE_PEDIDOS). Agrupado por comercio: cada
 * grupo se manda como un pedido aparte, con forma de pago y entrega. La
 * plataforma no cobra: el pago lo arreglan comprador y comercio.
 */
function CarritoApi() {
  const { isAuthenticated } = useAuth();
  const carrito = useCarrito();
  const { grupos, unidades, total, cargando, error } = carrito;
  const navigate = useNavigate();
  const toast = useToast();
  const [comercios, setComercios] = useState({});
  const [enviando, setEnviando] = useState(null); // grupo con el formulario abierto
  const [ocupado, setOcupado] = useState(''); // id del ítem que se está cambiando
  const [errores, setErrores] = useState({}); // por ítem
  // Cantidades que se ven ya pero todavía no se mandaron: los − / + responden al
  // instante y se manda un solo cambio cuando se deja de tocar (antes cada clic
  // esperaba a la API y se sentía lento).
  const [pendientes, setPendientes] = useState({});
  const temporizadores = useRef({});
  useEffect(() => () => Object.values(temporizadores.current).forEach(clearTimeout), []);
  const [confirmarVaciar, setConfirmarVaciar] = useState(false);

  // Siempre se recarga al entrar: precios y stock actuales
  useEffect(() => {
    carrito.recargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Datos del comercio que el grupo no trae (nombre, retiro, WhatsApp)
  const claves = grupos.map(claveDe).join(',');
  useEffect(() => {
    let vigente = true;
    const faltan = claves.split(',').filter((k) => k && !comercios[k]);
    if (!faltan.length) return undefined;
    Promise.allSettled(
      faltan.map((k) => {
        const [tipo, id] = k.split(':');
        return SERVICIOS[tipo]?.getById(id);
      })
    ).then((res) => {
      if (!vigente) return;
      const nuevos = {};
      res.forEach((r, n) => {
        if (r.status === 'fulfilled') nuevos[faltan[n]] = r.value?.data ?? r.value;
      });
      setComercios((prev) => ({ ...prev, ...nuevos }));
    });
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claves]);

  const accion = async (itemId, fn, aviso = '') => {
    setOcupado(itemId);
    setErrores((e) => ({ ...e, [itemId]: aviso }));
    try {
      await fn();
    } catch (err) {
      setErrores((e) => ({ ...e, [itemId]: mensajeDeError(err, 'No pudimos cambiarlo.') }));
    } finally {
      setOcupado('');
    }
  };

  const cambiarCantidad = (item, n) => {
    const actual = pendientes[item.id] ?? item.cantidad;
    let v = ajustarCantidad({ ...item, cantidad: actual }, n);
    if (!v) return;
    const stock = Number(item.stock) || 0;
    let aviso = '';
    if (stock > 0 && v > stock) {
      v = stock;
      aviso = `Solo se pueden pedir ${formatearNumero(stock)} ${stock === 1 ? 'unidad' : 'unidades'}: es el stock disponible. Si necesitás más, consultale al vendedor por el faltante.`;
    }
    setErrores((e) => ({ ...e, [item.id]: aviso }));
    setPendientes((p) => ({ ...p, [item.id]: v }));
    clearTimeout(temporizadores.current[item.id]);
    temporizadores.current[item.id] = setTimeout(async () => {
      delete temporizadores.current[item.id];
      // Se manda siempre (aunque vuelva al valor de antes): si había otro cambio
      // en camino, la API tiene que quedar con este último.
      await accion(item.id, () => carrito.cambiarCantidad(item.id, v), aviso);
      // Si mientras tanto tocaron otra vez, queda la cantidad nueva
      setPendientes((p) => {
        if (p[item.id] !== v) return p;
        const { [item.id]: _, ...resto } = p;
        return resto;
      });
    }, 450);
  };

  if (!isAuthenticated) {
    return (
      <TiendaLayout>
        <div className="carrito-vacio">
          <Icon name="cart" />
          <h1>Tu carrito</h1>
          <p>Ingresá a tu cuenta para armar tu carrito y mandarle tus pedidos a los comercios.</p>
          <div className="carrito-vacio-acciones">
            <Link to="/login" className="tienda-btn tienda-btn-primario">Ingresar</Link>
            <Link to="/registro" className="tienda-btn tienda-btn-secundario">Crear cuenta</Link>
          </div>
        </div>
      </TiendaLayout>
    );
  }

  if (cargando && grupos.length === 0) {
    return (
      <TiendaLayout>
        <p className="carrito-actualizando" role="status"><Icon name="loading" /> Cargando tu carrito…</p>
      </TiendaLayout>
    );
  }

  if (grupos.length === 0) {
    return (
      <TiendaLayout>
        <div className="carrito-vacio">
          <Icon name={error ? 'warning' : 'cart'} />
          <h1>{error || 'Tu carrito está vacío'}</h1>
          <p>
            {error
              ? 'Revisá tu conexión y probá de nuevo.'
              : 'Abrí un producto y tocá “Agregar al carrito”. Lo ves desde cualquier dispositivo con tu cuenta.'}
          </p>
          <div className="carrito-vacio-acciones">
            {error ? (
              <button type="button" className="tienda-btn tienda-btn-primario" onClick={carrito.recargar}>Reintentar</button>
            ) : (
              <Link to="/buscar" className="tienda-btn tienda-btn-primario">Ver productos</Link>
            )}
            <Link to="/pedidos" className="tienda-btn tienda-btn-secundario">Mis pedidos</Link>
          </div>
        </div>
      </TiendaLayout>
    );
  }

  return (
    <TiendaLayout>
      <h1 className="carrito-titulo">Mi carrito</h1>
      <div className="carrito-columnas">
        <div className="carrito-grupos">
          {cargando && (
            <p className="carrito-actualizando" role="status">
              <Icon name="loading" /> Revisando precios y stock…
            </p>
          )}

          {grupos.map((g) => {
            const clave = claveDe(g);
            const datos = comercios[clave] || {};
            const nombre = g.nombre || datos.razon_social || (g.comercio_tipo === 'mayorista' ? 'Mayorista' : 'Minorista');
            const minimo = g.pedido_minimo || Number(datos.pedido_minimo) || 0;
            const falta = g.alcanza_minimo ? 0 : g.falta_para_minimo;
            const progreso = minimo > 0 ? Math.min(100, (g.subtotal / minimo) * 100) : 100;
            const retiro = (g.retiro_en_local ?? datos.retiro_en_local) === 'y';
            const hayNoDisponibles = g.items.some((i) => !i.disponible);
            return (
              <section key={clave} className="carrito-grupo" aria-label={`Productos de ${nombre}`}>
                <header className="carrito-grupo-cabecera">
                  <Link to={`/tienda/${g.comercio_tipo}/${g.comercio_id}`} className="carrito-grupo-nombre">
                    <Icon name={g.comercio_tipo} /> {nombre}
                  </Link>
                  {retiro && <span className="carrito-grupo-retiro"><Icon name="local" /> Retiro en el local</span>}
                </header>

                <ul className="carrito-items">
                  {g.items.map((i) => (
                    <li key={i.id} className={`carrito-item${i.disponible ? '' : ' carrito-item-no-disponible'}`}>
                      <span className="carrito-item-img">
                        {i.imagen_url ? <img src={i.imagen_url} alt="" /> : <Icon name="package" />}
                      </span>
                      <div className="carrito-item-datos">
                        <span className="carrito-item-nombre">
                          {i.nombre}
                          {i.variante ? ` · ${i.variante}` : ''}
                        </span>
                        <span className="carrito-item-unitario">
                          {formatearPrecio(i.precio)} {i.unidad_venta ? `por ${i.unidad_venta}` : 'c/u'}
                          {i.multiplo > 1 && ` · de a ${formatearNumero(i.multiplo)}`}
                          {i.cantidad_minima > 1 && ` · mínimo ${formatearNumero(i.cantidad_minima)}`}
                        </span>
                        {!i.disponible && (
                          <span className="carrito-aviso carrito-aviso-error">
                            <Icon name="warning" /> Ya no está disponible o no hay stock. Sacalo para mandar el pedido.
                          </span>
                        )}
                        {errores[i.id] && (
                          <span className="carrito-aviso carrito-aviso-error" role="alert">
                            <Icon name="warning" /> {errores[i.id]}
                          </span>
                        )}
                        <button
                          type="button"
                          className="carrito-quitar"
                          disabled={ocupado === i.id}
                          onClick={() => {
                            clearTimeout(temporizadores.current[i.id]);
                            delete temporizadores.current[i.id];
                            accion(i.id, () => carrito.quitar(i.id));
                          }}
                        >
                          Eliminar
                        </button>
                      </div>
                      {i.disponible ? (
                        <>
                          <SelectorCantidad
                            cantidad={pendientes[i.id] ?? i.cantidad}
                            max={Number(i.stock) || 0}
                            nombre={i.nombre}
                            onCambiar={(n) => cambiarCantidad(i, n)}
                          />
                          <span className="carrito-item-subtotal">
                            {formatearPrecio(pendientes[i.id] != null ? i.precio * pendientes[i.id] : i.subtotal)}
                          </span>
                        </>
                      ) : (
                        <span className="carrito-item-subtotal carrito-item-fuera">No disponible</span>
                      )}
                    </li>
                  ))}
                </ul>

                <footer className="carrito-grupo-pie">
                  {minimo > 0 && (
                    <div className={`carrito-minimo ${falta ? '' : 'ok'}`}>
                      <p>
                        {falta ? (
                          <>Te faltan <strong>{formatearPrecio(falta)}</strong> para el pedido mínimo de {nombre} ({formatearPrecio(minimo)}).</>
                        ) : (
                          <><Icon name="success" /> Llegaste al pedido mínimo de {nombre}.</>
                        )}
                      </p>
                      <div className="carrito-minimo-barra" aria-hidden="true">
                        <span style={{ width: `${progreso}%` }} />
                      </div>
                      {falta > 0 && (
                        <Link to={`/tienda/${g.comercio_tipo}/${g.comercio_id}`} className="carrito-link">
                          Ver más productos de {nombre}
                        </Link>
                      )}
                    </div>
                  )}
                  <div className="carrito-grupo-cierre">
                    <p className="carrito-grupo-subtotal">
                      Subtotal <strong>{formatearPrecio(g.subtotal)}</strong>
                    </p>
                    <button
                      type="button"
                      className="tienda-btn tienda-btn-primario carrito-copiar"
                      onClick={() =>
                        setEnviando({
                          ...g,
                          nombre,
                          retiro,
                          // Reglas del retiro del comercio (corte 15/12)
                          sena_porcentaje: Number(datos.sena_porcentaje) || 0,
                          retiro_horas: Number(datos.retiro_horas) || 0,
                        })
                      }
                      disabled={falta > 0 || cargando || hayNoDisponibles || g.items.some((i) => i.id in pendientes || ocupado === i.id)}
                      title={
                        falta > 0
                          ? 'Todavía no llegás al pedido mínimo'
                          : hayNoDisponibles
                            ? 'Sacá los productos que ya no están disponibles'
                            : undefined
                      }
                    >
                      <Icon name="enviar" /> Enviar pedido
                    </button>
                  </div>
                </footer>
              </section>
            );
          })}
        </div>

        <aside className="carrito-resumen" aria-labelledby="carrito-resumen-titulo">
          <h2 id="carrito-resumen-titulo">Resumen</h2>
          <p className="carrito-resumen-fila">
            <span>Productos ({formatearNumero(unidades)} u.)</span>
            <span>{formatearPrecio(total)}</span>
          </p>
          <p className="carrito-resumen-fila carrito-resumen-total">
            <span>Total</span>
            <strong>{formatearPrecio(total)}</strong>
          </p>
          <p className="carrito-resumen-nota">
            <Icon name="note" />
            <span>
              Cada comercio recibe su pedido por separado. Acá no se paga: elegís cómo pagar y el comercio te
              confirma. Seguís todo desde <Link to="/pedidos">Mis pedidos</Link>.
            </span>
          </p>
          <Link to="/buscar" className="tienda-btn tienda-btn-secundario carrito-seguir">Seguir comprando</Link>
          <button type="button" className="carrito-vaciar" onClick={() => setConfirmarVaciar(true)}>
            Vaciar carrito
          </button>
        </aside>
      </div>

      {enviando && (
        <ModalEnviarPedido
          grupo={enviando}
          onClose={() => setEnviando(null)}
          onEnviado={(pedido) => {
            setEnviando(null);
            carrito.recargar();
            toast.success(`Le mandamos tu pedido a ${enviando.nombre}.`);
            if (pedido?.id) navigate(`/pedidos/${pedido.id}`);
          }}
        />
      )}

      {confirmarVaciar && (
        <Modal onClose={() => setConfirmarVaciar(false)} titleId="vaciar-titulo" overlayClassName="tienda-modal-fondo" className="tienda-modal">
          <span className="tienda-modal-icono" aria-hidden="true"><Icon name="cart" /></span>
          <h2 id="vaciar-titulo">¿Vaciar el carrito?</h2>
          <p>Se quitan todos los productos. No se puede deshacer.</p>
          <div className="tienda-modal-acciones">
            <button
              type="button"
              className="tienda-btn carrito-btn-peligro"
              onClick={async () => {
                setConfirmarVaciar(false);
                try {
                  await carrito.vaciar();
                } catch (err) {
                  toast.error(mensajeDeError(err, 'No pudimos vaciar el carrito.'));
                }
              }}
            >
              Vaciar carrito
            </button>
            <button type="button" className="tienda-btn tienda-btn-secundario" onClick={() => setConfirmarVaciar(false)}>
              Cancelar
            </button>
          </div>
        </Modal>
      )}
    </TiendaLayout>
  );
}

/**
 * Forma de pago, entrega y nota de un pedido a un comercio. Con envío, el
 * pedido lleva una copia de la dirección (R-006): calle, localidad, CP y
 * partido. Se puede elegir de la libreta o escribir una y guardarla.
 */
function ModalEnviarPedido({ grupo, onClose, onEnviado }) {
  const [entrega, setEntrega] = useState(grupo.retiro ? 'retiro' : 'envio');
  const { compradorId, direcciones } = useMisDirecciones();
  const [elegida, setElegida] = useState(''); // id de la libreta, o '' = otra
  const [direccion, setDireccion] = useState(DIRECCION_VACIA);
  const [guardarEnLibreta, setGuardarEnLibreta] = useState(false);
  // Cuando llega la libreta, se arranca con la principal
  const primera = direcciones[0];
  useEffect(() => {
    if (!primera || elegida || direccion.direccion) return;
    setElegida(String(primera.id));
    setDireccion(formDireccion(primera));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primera?.id]);
  const elegir = (valor) => {
    setElegida(valor);
    const d = direcciones.find((x) => String(x.id) === valor);
    setDireccion(d ? formDireccion(d) : DIRECCION_VACIA);
    setError('');
  };
  const [formaPago, setFormaPago] = useState('a_convenir');
  const [nota, setNota] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const enviar = async (e) => {
    e.preventDefault();
    const esEnvio = entrega === 'envio';
    const problema = esEnvio ? errorDireccion(direccion) : '';
    if (problema) {
      setError(problema);
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const pedido = await pedidosService.crear({
        comercio_tipo: grupo.comercio_tipo,
        comercio_id: Number(grupo.comercio_id),
        forma_pago: formaPago,
        entrega,
        // Copia de la dirección: no se manda el id de la libreta
        direccion_entrega: esEnvio ? direccion.direccion.trim() : null,
        localidad: esEnvio ? direccion.localidad.trim() : null,
        codigo_postal: esEnvio ? direccion.codigo_postal.trim() || null : null,
        partido_id: esEnvio ? Number(direccion.partido_id) : null,
        nota: nota.trim() || null,
      });
      // Guardarla en la libreta no frena el pedido si falla
      if (esEnvio && !elegida && guardarEnLibreta && compradorId) {
        compradoresService
          .crearDireccion(compradorId, bodyDireccion({ ...direccion, predeterminada: direcciones.length ? 'n' : 'y' }))
          .catch(() => {});
      }
      onEnviado(pedido);
    } catch (err) {
      const partidoMal = err?.response?.status === 400 && /partido/i.test(err?.response?.data?.error || '');
      setError(
        partidoMal
          ? 'No encontramos ese partido. Elegilo de nuevo de la lista.'
          : MENSAJES_PEDIDO[codigoDeError(err)] || mensajeDeError(err, 'No pudimos mandar el pedido.')
      );
      setEnviando(false);
    }
  };

  return (
    <Modal onClose={onClose} titleId="enviar-pedido-titulo" overlayClassName="tienda-modal-fondo" className="tienda-modal tienda-modal-izq">
      <button type="button" className="tienda-modal-cerrar" onClick={onClose} aria-label="Cerrar">
        <Icon name="close" />
      </button>
      <h2 id="enviar-pedido-titulo">Pedido a {grupo.nombre}</h2>
      <p>
        {formatearNumero(grupo.items.length)} {grupo.items.length === 1 ? 'producto' : 'productos'} ·{' '}
        <strong>{formatearPrecio(grupo.subtotal)}</strong>
      </p>
      <form onSubmit={enviar} className="pedido-form">
        <fieldset>
          <legend>¿Cómo lo recibís?</legend>
          {ENTREGAS.map((op) => {
            const deshabilitada = op.valor === 'retiro' && !grupo.retiro;
            return (
              <label key={op.valor} className={`pedido-opcion${deshabilitada ? ' deshabilitada' : ''}`}>
                <input
                  type="radio"
                  name="entrega"
                  value={op.valor}
                  checked={entrega === op.valor}
                  disabled={deshabilitada}
                  onChange={() => setEntrega(op.valor)}
                />
                {op.texto}
                {deshabilitada && <small> (este comercio no tiene retiro)</small>}
              </label>
            );
          })}
        </fieldset>

        {entrega === 'envio' && (
          <fieldset className="pedido-direccion">
            <legend>Dirección de entrega</legend>
            {direcciones.length > 0 && (
              <div className="pedido-campo">
                <label htmlFor="pedido-libreta">Mis direcciones</label>
                <select id="pedido-libreta" className="form-input" value={elegida} onChange={(e) => elegir(e.target.value)}>
                  {direcciones.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.etiqueta ? `${d.etiqueta}: ` : ''}{textoDireccion(d)}
                    </option>
                  ))}
                  <option value="">Otra dirección…</option>
                </select>
              </div>
            )}
            {!elegida && (
              <>
                <CamposDireccion valor={direccion} onChange={setDireccion} idBase="pedido-dir" />
                {compradorId && (
                  <label className="pedido-opcion">
                    <input type="checkbox" checked={guardarEnLibreta} onChange={(e) => setGuardarEnLibreta(e.target.checked)} />
                    Guardarla en mis direcciones
                  </label>
                )}
              </>
            )}
            <small>El comercio te confirma si llega a tu zona y el costo del envío.</small>
          </fieldset>
        )}

        <fieldset>
          <legend>¿Cómo pagás?</legend>
          {FORMAS_PAGO.map((op) => (
            <label key={op.valor} className="pedido-opcion">
              <input
                type="radio"
                name="forma_pago"
                value={op.valor}
                checked={formaPago === op.valor}
                onChange={() => setFormaPago(op.valor)}
              />
              {op.texto}
            </label>
          ))}
          <small>El pago lo arreglás directamente con el comercio: Buscádetodo no cobra.</small>
        </fieldset>

        {entrega === 'retiro' && (grupo.sena_porcentaje > 0 || (grupo.retiro_horas > 0 && formaPago === 'efectivo')) && (
          <p className="pedido-aviso-retiro" role="note">
            <Icon name="warning" />{' '}
            <span>
              {grupo.sena_porcentaje > 0 && (
                <>
                  {grupo.nombre} pide una seña del <strong>{grupo.sena_porcentaje}%</strong>
                  {' '}({formatearPrecio((grupo.subtotal * grupo.sena_porcentaje) / 100)} aprox.) para preparar el retiro. Después de
                  mandar el pedido, subí el comprobante desde el pedido.{' '}
                </>
              )}
              {grupo.retiro_horas > 0 && formaPago === 'efectivo' && (
                <>
                  Pagando en efectivo tenés <strong>{formatearNumero(grupo.retiro_horas)} h</strong> para retirarlo desde que esté listo; si
                  no, se cancela solo.
                </>
              )}
            </span>
          </p>
        )}

        <div className="pedido-campo">
          <label htmlFor="pedido-nota">Nota para el comercio</label>
          <textarea
            id="pedido-nota"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="Horario para recibir, aclaraciones…"
          />
        </div>

        {error && <p className="zona-error" role="alert"><Icon name="warning" /> {error}</p>}

        <div className="tienda-modal-acciones">
          <button type="button" className="tienda-btn tienda-btn-secundario" onClick={onClose}>Cancelar</button>
          <button type="submit" className="tienda-btn tienda-btn-primario" disabled={enviando}>
            <Icon name={enviando ? 'loading' : 'enviar'} /> {enviando ? 'Enviando…' : 'Enviar pedido'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default CarritoApi;
