import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import pedidosService, { ESTADOS_PEDIDO, textoEntrega, textoFormaPago } from '../../services/pedidosService';
import solicitudesFleteService, { ESTADOS_FLETE } from '../../services/solicitudesFleteService';
import mayoristasService from '../../services/mayoristasService';
import minoristasService from '../../services/minoristasService';
import { useAuth, useMisComercios } from '../../hooks';
import Icon from '../../components/Icon/Icon';
import HiloMensajes from '../../components/Mensajes/HiloMensajes';
import ModalResena from '../../components/Resenas/ModalResena';
import { useToast } from '../../components/Toast/Toast';
import mensajeDeError, { codigoDeError } from '../../api/mensajeDeError';
import { FEATURE_FLETES, FEATURE_RESENAS } from '../../config/features';
import { formatearNumero, formatearPrecio } from '../../utils/formato';
import { formatearFechaHora } from '../../utils/fechas';
import { linkWhatsapp } from '../../utils/contacto';
import { EstadoBadge, ModalCambioEstado } from './comunes';
import { comercioDelPedido, nombreComprador } from './PedidosList';
import { recorrido } from '../Fletes/SolicitudesList';
import '../../components/Ubicacion/Ubicacion.css';
import './Operaciones.css';

const SERVICIOS = { mayorista: mayoristasService, minorista: minoristasService };

// Mientras haya una solicitud en estos estados no se puede pedir otro flete para el pedido
const FLETE_ACTIVO = ['pedida', 'aceptada'];

const nombreDelFletero = (s = {}) =>
  s.transportista_razon_social || s.transportista_nombre || s.fletero_nombre || (s.transportista_id ? `Fletero #${s.transportista_id}` : '');

const MENSAJES_ESTADO = {
  stock_insuficiente: 'No tenés stock suficiente para confirmarlo. Actualizá el stock o avisale al cliente por mensaje.',
  transicion_invalida: 'El pedido ya cambió de estado. Recargá la página.',
  transicion_no_autorizada: 'No podés hacer ese cambio en este pedido.',
};

// Acciones según quién mira y en qué estado está
const ACCIONES = {
  comercio: {
    enviado: [
      { estado: 'confirmado', boton: 'Confirmar pedido', titulo: '¿Confirmás el pedido?', texto: 'Se descuenta el stock de los productos y le avisamos al cliente.' },
      { estado: 'rechazado', boton: 'Rechazar', titulo: '¿Rechazás el pedido?', conMotivo: true, motivoObligatorio: true, peligro: true },
    ],
    confirmado: [
      { estado: 'entregado', boton: 'Marcar como entregado', titulo: '¿Ya lo entregaste?', texto: 'El pedido queda cerrado y el cliente puede dejarte una reseña.' },
    ],
  },
  comprador: {
    enviado: [{ estado: 'cancelado', boton: 'Cancelar pedido', titulo: '¿Cancelás el pedido?', conMotivo: true, peligro: true }],
    confirmado: [
      {
        estado: 'cancelado',
        boton: 'Cancelar pedido',
        titulo: '¿Cancelás el pedido?',
        texto: 'El comercio ya lo había confirmado: avisale el motivo.',
        conMotivo: true,
        peligro: true,
      },
    ],
  },
};

/**
 * Detalle de un pedido (/pedidos/:id). Es el link que llega en los mails.
 * Lo ven el comprador, el comercio y el admin; las acciones dependen de quién
 * mira. Los precios y nombres de los ítems quedan como estaban al pedir.
 */
function PedidoDetalle() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { opciones, isAdmin } = useMisComercios();
  const { user } = useAuth();
  const toast = useToast();

  const [pedido, setPedido] = useState(null);
  const [comercio, setComercio] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [accion, setAccion] = useState(null);
  const [resenar, setResenar] = useState(false);
  const [resenado, setResenado] = useState(false);
  const [fletes, setFletes] = useState([]);

  const cargar = useCallback(async () => {
    try {
      const p = await pedidosService.obtener(id);
      setPedido(p);
      setError('');
      return p;
    } catch (err) {
      setError(
        err?.response?.status === 404
          ? 'No encontramos este pedido.'
          : err?.response?.status === 403
            ? 'Este pedido es de otra cuenta. Revisá con qué usuario ingresaste.'
            : mensajeDeError(err, 'No pudimos cargar el pedido.')
      );
      return null;
    } finally {
      setCargando(false);
    }
  }, [id]);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    cargar().then((p) => {
      if (!p || !vigente) return;
      const c = comercioDelPedido(p);
      SERVICIOS[c.tipo]
        ?.getById(c.id)
        .then((r) => vigente && setComercio(r?.data ?? r))
        .catch(() => {});
    });
    return () => {
      vigente = false;
    };
  }, [cargar]);

  // Fletes pedidos para este pedido. La API no filtra por pedido: se traen
  // las solicitudes del comprador y se filtran acá.
  const pedidoId = pedido?.id;
  const compradorId = pedido?.comprador_user_id;
  useEffect(() => {
    if (!FEATURE_FLETES || !pedidoId) return undefined;
    if (compradorId != null && user?.id != null && String(compradorId) !== String(user.id)) return undefined;
    let vigente = true;
    solicitudesFleteService
      .listar({ como: 'solicitante', limit: 100 })
      .then((lista) => vigente && setFletes(lista.filter((s) => String(s.pedido_id) === String(pedidoId))))
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [pedidoId, compradorId, user?.id]);

  const cargarMensajes = useCallback(() => pedidosService.mensajes(id), [id]);
  const enviarMensaje = useCallback((texto) => pedidosService.enviarMensaje(id, texto), [id]);

  if (cargando) return <div className="loading"><Icon name="loading" /> Cargando pedido…</div>;

  if (error || !pedido) {
    return (
      <div className="op-pagina">
        <Link to="/pedidos" className="op-volver">← Mis pedidos</Link>
        <div className="op-vacio" role="alert">
          <Icon name="warning" />
          <p>{error || 'No encontramos este pedido.'}</p>
        </div>
      </div>
    );
  }

  const c = comercioDelPedido(pedido);
  // La API manda comercio_user_id (confirmado 02/12); si no, se compara con mis comercios
  const esComercio =
    (pedido.comercio_user_id != null && user?.id != null && String(pedido.comercio_user_id) === String(user.id)) ||
    opciones.some((o) => `${o.tipo}:${o.id}` === c.clave) ||
    (isAdmin && params.get('como') === 'comercio');
  const rol = esComercio ? 'comercio' : 'comprador';
  const acciones = ACCIONES[rol][pedido.estado] || [];
  const nombreComercio = pedido.comercio_razon_social || pedido.comercio_nombre || pedido.razon_social || comercio?.razon_social || 'el comercio';
  const items = Array.isArray(pedido.items) ? pedido.items : [];
  const cerrado = ['entregado', 'rechazado', 'cancelado'].includes(pedido.estado);
  const whatsapp = !esComercio && linkWhatsapp(comercio?.whatsapp, `Hola ${nombreComercio}, te escribo por el pedido #${pedido.id} de Buscádetodo.`);
  const fleteActivo = fletes.find((f) => FLETE_ACTIVO.includes(f.estado));
  const puedePedirFlete = FEATURE_FLETES && !esComercio && !cerrado && pedido.estado === 'confirmado' && !fleteActivo;
  const puedeResenar = FEATURE_RESENAS && !esComercio && pedido.estado === 'entregado' && !resenado && !pedido.resena_id && pedido.tiene_resena !== true;

  const cambiarEstado = async (a, motivo) => {
    try {
      await pedidosService.cambiarEstado(pedido.id, a.estado, motivo);
      setAccion(null);
      toast.success(`Pedido ${ESTADOS_PEDIDO[a.estado]?.texto.toLowerCase() || 'actualizado'}.`);
      await cargar();
    } catch (err) {
      throw new Error(MENSAJES_ESTADO[codigoDeError(err)] || mensajeDeError(err, 'No se pudo cambiar el estado.'));
    }
  };

  return (
    <div className="op-pagina">
      <Link to={`/pedidos${esComercio ? '?como=comercio' : ''}`} className="op-volver">← {esComercio ? 'Pedidos recibidos' : 'Mis pedidos'}</Link>

      <div className="op-cabecera">
        <h1>Pedido #{pedido.id}</h1>
        <EstadoBadge estado={pedido.estado} estados={ESTADOS_PEDIDO} />
      </div>
      <p className="op-ayuda" style={{ marginTop: 0 }}>
        {ESTADOS_PEDIDO[pedido.estado]?.descripcion}
        {pedido.motivo ? ` · Motivo: ${pedido.motivo}` : ''}
      </p>

      <div className="op-detalle">
        <div className="op-columna">
          <section className="op-tarjeta" aria-labelledby="pedido-items">
            <h2 id="pedido-items">Productos</h2>
            <table className="op-items">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Cant.</th>
                  <th>Precio</th>
                  <th>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i, n) => {
                  const precio = Number(i.precio_unitario ?? i.precio) || 0;
                  const cantidad = Number(i.cantidad) || 0;
                  return (
                    <tr key={i.id ?? n}>
                      <td>
                        {i.nombre || i.producto_nombre || `Producto #${i.producto_id}`}
                        {(i.variante_nombre || i.variante) && ` · ${i.variante_nombre || i.variante}`}
                      </td>
                      <td>{formatearNumero(cantidad)}</td>
                      <td>{formatearPrecio(precio)}</td>
                      <td>{formatearPrecio(i.subtotal ?? precio * cantidad)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3}>Total</td>
                  <td>{formatearPrecio(pedido.total)}</td>
                </tr>
              </tfoot>
            </table>
          </section>

          <HiloMensajes
            cargar={cargarMensajes}
            enviar={enviarMensaje}
            contraparte={esComercio ? 'el cliente' : nombreComercio}
          />
        </div>

        <div className="op-columna">
          <section className="op-tarjeta" aria-labelledby="pedido-datos">
            <h2 id="pedido-datos">Datos del pedido</h2>
            <dl className="op-datos">
              <div>
                <dt>{esComercio ? 'Cliente' : 'Comercio'}</dt>
                <dd>
                  {esComercio ? (
                    nombreComprador(pedido)
                  ) : (
                    <Link to={`/tienda/${c.tipo}/${c.id}`}>{nombreComercio}</Link>
                  )}
                </dd>
              </div>
              {pedido.creado && (
                <div>
                  <dt>Fecha</dt>
                  <dd>{formatearFechaHora(pedido.creado)}</dd>
                </div>
              )}
              <div>
                <dt>Entrega</dt>
                <dd>{textoEntrega(pedido.entrega)}</dd>
              </div>
              {pedido.direccion_entrega && (
                <div>
                  <dt>Dirección</dt>
                  <dd>{pedido.direccion_entrega}</dd>
                </div>
              )}
              <div>
                <dt>Pago</dt>
                <dd>{textoFormaPago(pedido.forma_pago)}</dd>
              </div>
            </dl>
            {pedido.nota && <p className="op-nota"><strong>Nota:</strong> {pedido.nota}</p>}
            <p className="op-ayuda">El pago se arregla entre comprador y comercio: Buscádetodo no cobra.</p>
          </section>

          {fletes.length > 0 && (
            <section className="op-tarjeta" aria-labelledby="pedido-flete">
              <h2 id="pedido-flete">Flete</h2>
              <ul className="op-fletes">
                {fletes.map((f) => {
                  const fletero = nombreDelFletero(f);
                  return (
                    <li key={f.id}>
                      <Link to={`/solicitudes-flete/${f.id}`}>Solicitud #{f.id}</Link>{' '}
                      <EstadoBadge estado={f.estado} estados={ESTADOS_FLETE} />
                      <p className="op-ayuda">
                        {f.estado === 'aceptada'
                          ? `${fletero || 'Un fletero'} aceptó el flete. Coordinen por mensaje en la solicitud.`
                          : f.estado === 'pedida'
                            ? fletero
                              ? `Esperando que ${fletero} la acepte.`
                              : 'Publicada: esperando que la acepte un fletero de la zona.'
                            : ESTADOS_FLETE[f.estado]?.descripcion}
                      </p>
                      <p className="op-ayuda">{recorrido(f)}</p>
                    </li>
                  );
                })}
              </ul>
              {fleteActivo && (
                <p className="op-ayuda">Mientras este flete siga en curso no podés pedir otro. Si no te sirve, cancelalo desde la solicitud.</p>
              )}
            </section>
          )}

          {(acciones.length > 0 || whatsapp || puedeResenar || puedePedirFlete) && (
            <section className="op-tarjeta" aria-labelledby="pedido-acciones">
              <h2 id="pedido-acciones">Acciones</h2>
              <div className="op-acciones">
                {acciones.map((a) => (
                  <button
                    key={a.estado}
                    type="button"
                    className={`tienda-btn ${a.peligro ? 'op-btn-peligro' : 'tienda-btn-primario'}`}
                    onClick={() => setAccion(a)}
                  >
                    {a.boton}
                  </button>
                ))}
                {puedeResenar && (
                  <button type="button" className="tienda-btn tienda-btn-primario" onClick={() => setResenar(true)}>
                    <Icon name="star" /> Dejar reseña
                  </button>
                )}
                {/* Solo el comprador (la API rechaza al comercio con pedido_invalido, 02/12) y si no hay otro flete en curso */}
                {puedePedirFlete && (
                  <Link to={`/solicitudes-flete/nueva?pedido=${pedido.id}`} className="tienda-btn tienda-btn-secundario">
                    <Icon name="flete" /> {fletes.length ? 'Pedir otro flete' : 'Pedir un flete'}
                  </Link>
                )}
                {whatsapp && (
                  <a className="btn-whatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer">
                    <Icon name="whatsapp" /> WhatsApp
                  </a>
                )}
              </div>
              {resenado && <p className="op-ayuda"><Icon name="success" /> Gracias por tu reseña.</p>}
            </section>
          )}
        </div>
      </div>

      {accion && (
        <ModalCambioEstado
          {...accion}
          onConfirmar={(motivo) => cambiarEstado(accion, motivo)}
          onClose={() => setAccion(null)}
        />
      )}

      {resenar && (
        <ModalResena
          pedidoId={pedido.id}
          nombre={nombreComercio}
          onClose={() => setResenar(false)}
          onListo={(yaEstaba) => {
            setResenar(false);
            setResenado(true);
            if (!yaEstaba) toast.success('¡Gracias! Publicamos tu reseña.');
          }}
        />
      )}
    </div>
  );
}

export default PedidoDetalle;
