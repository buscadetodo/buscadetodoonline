import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import pedidosService, {
  ESTADOS_CERRADOS,
  ESTADOS_PARA_FLETE,
  ESTADOS_PEDIDO,
  textoEntrega,
  textoFormaPago,
} from '../../services/pedidosService';
import { ESTADOS_FLETE, nombreFleteroAsignado } from '../../services/solicitudesFleteService';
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
import { direccionLocal, linkComoLlegar, linkWhatsapp } from '../../utils/contacto';
import { textoDias, textoHorario } from '../../utils/atencion';
import { EstadoBadge, HistorialEstados, MENSAJES_ESTADO_PEDIDO, ModalCambioEstado, ModalEntrega, textoMotivo } from './comunes';
import SubirImagen from '../../components/SubirImagen/SubirImagen';
import { NombrePartido } from '../../components/Direcciones/Direcciones';
import { textoDireccion } from '../../services/compradoresService';
import { comercioDelPedido, nombreComprador } from './PedidosList';
import '../../components/Ubicacion/Ubicacion.css';
import './Operaciones.css';

const SERVICIOS = { mayorista: mayoristasService, minorista: minoristasService };

// Mientras el flete esté en estos estados no se puede pedir otro (la API responde 409 flete_en_curso)
const FLETE_ACTIVO = ['pedida', 'aceptada'];

const CANCELAR_COMERCIO = {
  estado: 'cancelado',
  boton: 'Cancelar pedido',
  titulo: '¿Cancelás el pedido?',
  texto: 'Si ya descontaste el stock, vuelve a sumarse. Contale al cliente qué pasó.',
  conMotivo: true,
  motivoObligatorio: true,
  peligro: true,
};

const ENTREGAR = { estado: 'entregado', boton: 'Entregar con código', entrega: true };

/**
 * Acciones según quién mira, el estado y el tipo de entrega (R-006):
 * el comercio avanza la preparación; el comprador cancela solo antes de que
 * se empiece a preparar; `entregado` pide el código del comprador.
 */
const accionesDe = (rol, estado, entrega) => {
  if (rol === 'comercio') {
    switch (estado) {
      case 'enviado':
        return [
          { estado: 'confirmado', boton: 'Confirmar pedido', titulo: '¿Confirmás el pedido?', texto: 'Se descuenta el stock de los productos y le avisamos al cliente.' },
          { estado: 'rechazado', boton: 'Rechazar', titulo: '¿Rechazás el pedido?', conMotivo: true, motivoObligatorio: true, peligro: true },
        ];
      case 'confirmado':
        return [{ estado: 'en_preparacion', boton: 'Empezar a prepararlo', titulo: '¿Empezás a preparar el pedido?', texto: 'Le avisamos al cliente. Desde acá ya no lo puede cancelar.' }];
      case 'en_preparacion':
        return [
          entrega === 'retiro'
            ? { estado: 'listo_para_retirar', boton: 'Listo para retirar', titulo: '¿Ya lo puede pasar a buscar?', texto: 'Le avisamos al cliente que está listo en el local.' }
            : { estado: 'en_camino', boton: 'Salió a entregar', titulo: '¿El pedido ya salió?', texto: 'Le avisamos al cliente que está en camino.' },
          CANCELAR_COMERCIO,
        ];
      case 'en_camino':
      case 'listo_para_retirar':
        return [ENTREGAR, CANCELAR_COMERCIO];
      default:
        return [];
    }
  }
  if (estado === 'enviado') {
    return [{ estado: 'cancelado', boton: 'Cancelar pedido', titulo: '¿Cancelás el pedido?', conMotivo: true, peligro: true }];
  }
  if (estado === 'confirmado') {
    return [
      {
        estado: 'cancelado',
        boton: 'Cancelar pedido',
        titulo: '¿Cancelás el pedido?',
        texto: 'El comercio ya lo había confirmado: avisale el motivo.',
        conMotivo: true,
        peligro: true,
      },
    ];
  }
  return [];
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
  const [comprobante, setComprobante] = useState('');
  const [mandandoComprobante, setMandandoComprobante] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [avisando, setAvisando] = useState(false);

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
  const acciones = accionesDe(rol, pedido.estado, pedido.entrega);
  const nombreComercio = pedido.comercio_razon_social || pedido.comercio_nombre || pedido.razon_social || comercio?.razon_social || 'el comercio';
  const items = Array.isArray(pedido.items) ? pedido.items : [];
  const cerrado = ESTADOS_CERRADOS.includes(pedido.estado);
  // El código de entrega solo le llega al comprador (R-006)
  const pin = !esComercio && !cerrado && pedido.pin ? String(pedido.pin) : '';
  const historial = Array.isArray(pedido.historial) ? pedido.historial : [];
  const quien = (usuarioId) => {
    if (usuarioId == null) return '';
    if (user?.id != null && String(usuarioId) === String(user.id)) return 'Vos';
    if (pedido.comprador_user_id != null && String(usuarioId) === String(pedido.comprador_user_id)) return 'Cliente';
    if (pedido.comercio_user_id != null && String(usuarioId) === String(pedido.comercio_user_id)) return 'Comercio';
    return 'Fletero';
  };
  const whatsapp = !esComercio && linkWhatsapp(comercio?.whatsapp, `Hola ${nombreComercio}, te escribo por el pedido #${pedido.id} de Buscádetodo.`);
  // GET /pedidos/{id} trae `flete` (la solicitud más reciente) o null (devolución 02/12)
  const flete = FEATURE_FLETES && pedido.flete ? pedido.flete : null;
  const fleteActivo = Boolean(flete && FLETE_ACTIVO.includes(flete.estado));
  const puedePedirFlete = FEATURE_FLETES && ESTADOS_PARA_FLETE.includes(pedido.estado) && !fleteActivo;
  // Retiro en el local (corte 15/12): seña con comprobante, vencimiento y "voy en camino"
  const esRetiro = pedido.entrega === 'retiro';
  const senaPct = esRetiro ? Number(pedido.sena_porcentaje) || 0 : 0;
  const montoSena = senaPct ? (Number(pedido.total) * senaPct) / 100 : 0;
  const puedeMandarComprobante = !esComercio && senaPct > 0 && ['enviado', 'confirmado'].includes(pedido.estado);
  const puedeAvisarVoy = !esComercio && esRetiro && pedido.estado === 'confirmado';
  // Dónde se retira (R-008, S.1): la API manda la ficha actual del comercio con prefijo comercio_
  const local = esRetiro ? direccionLocal(pedido, 'comercio_') : null;
  const atencionLocal = esRetiro
    ? {
        hora_desde_id: pedido.comercio_hora_desde_id,
        hora_hasta_id: pedido.comercio_hora_hasta_id,
        atencion_dia_desde_id: pedido.comercio_atencion_dia_desde_id,
        atencion_dia_hasta_id: pedido.comercio_atencion_dia_hasta_id,
      }
    : null;
  const horarioLocal = atencionLocal
    ? [textoDias(atencionLocal, null), textoHorario(atencionLocal, null)].filter(Boolean).join(', de ')
    : '';

  const mandarComprobante = async () => {
    if (!comprobante) return;
    setMandandoComprobante(true);
    try {
      await pedidosService.enviarComprobante(pedido.id, comprobante);
      setComprobante('');
      toast.success('Le mandamos el comprobante al comercio.');
      await cargar();
    } catch (err) {
      toast.error(mensajeDeError(err, 'No se pudo mandar el comprobante.'));
    } finally {
      setMandandoComprobante(false);
    }
  };

  const avisarVoy = async () => {
    setAvisando(true);
    try {
      await pedidosService.voyEnCamino(pedido.id);
      toast.success(`Le avisamos a ${nombreComercio} que vas a buscar el pedido.`);
    } catch (err) {
      toast.error(
        codigoDeError(err) === 'voy_no_disponible'
          ? 'Este aviso es solo para retiros confirmados. Recargá la página.'
          : mensajeDeError(err, 'No se pudo mandar el aviso.')
      );
    } finally {
      setAvisando(false);
    }
  };

  const puedeResenar = FEATURE_RESENAS && !esComercio && pedido.estado === 'entregado' && !resenado && !pedido.resena_id && pedido.tiene_resena !== true;

  const cambiarEstado = async (a, extra) => {
    try {
      await pedidosService.cambiarEstado(pedido.id, a.estado, extra);
      setAccion(null);
      toast.success(`Pedido ${ESTADOS_PEDIDO[a.estado]?.texto.toLowerCase() || 'actualizado'}.`);
      await cargar();
    } catch (err) {
      throw new Error(MENSAJES_ESTADO_PEDIDO[codigoDeError(err)] || mensajeDeError(err, 'No se pudo cambiar el estado.'));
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
        {pedido.motivo ? ` · Motivo: ${textoMotivo(pedido.motivo)}` : ''}
      </p>

      {pin && (
        <section className="op-tarjeta op-pin" aria-labelledby="pedido-pin">
          <h2 id="pedido-pin">Tu código de entrega</h2>
          <span className="op-pin-codigo">{pin}</span>
          <p className="op-ayuda" style={{ margin: 0 }}>
            Dáselo a quien te entrega el pedido (el comercio o el fletero) <strong>recién cuando lo tengas en la mano</strong>.
            Con ese código se cierra la entrega. No lo compartas antes ni por mensaje.
          </p>
        </section>
      )}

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
                  <dd>
                    {textoDireccion(pedido)}
                    {pedido.partido_id ? <> · <NombrePartido partidoId={pedido.partido_id} /></> : null}
                  </dd>
                </div>
              )}
              {esRetiro && (
                <div>
                  <dt>Retirar en</dt>
                  <dd>
                    {local ? (
                      <>
                        {local.calle}
                        {local.zona && <> · {local.zona}</>}
                        {local.referencia && <span className="op-dato-extra">{local.referencia}</span>}
                      </>
                    ) : esComercio ? (
                      <>
                        Cargá la dirección del local en <Link to={`/${c.tipo === 'minorista' ? 'minoristas' : 'mayoristas'}/${c.id}/editar`}>los datos de tu comercio</Link> para que el cliente la vea acá.
                      </>
                    ) : (
                      'El comercio todavía no cargó la dirección. Preguntásela por mensaje.'
                    )}
                  </dd>
                </div>
              )}
              {esRetiro && horarioLocal && (
                <div>
                  <dt>Horario</dt>
                  <dd>{horarioLocal}</dd>
                </div>
              )}
              <div>
                <dt>Pago</dt>
                <dd>{textoFormaPago(pedido.forma_pago)}</dd>
              </div>
            </dl>
            {local && !esComercio && (
              <a className="tienda-btn tienda-btn-secundario op-como-llegar" href={linkComoLlegar(local)} target="_blank" rel="noopener noreferrer">
                <Icon name="location" /> Cómo llegar
              </a>
            )}
            {pedido.retiro_vence && !cerrado && (
              <p className="op-nota">
                <Icon name="clock" /> <strong>Retirar antes de:</strong> {formatearFechaHora(pedido.retiro_vence)}.
                {!esComercio && ' Si no lo pasás a buscar a tiempo, se cancela solo.'}
              </p>
            )}
            {pedido.nota && <p className="op-nota"><strong>Nota:</strong> {pedido.nota}</p>}
            <p className="op-ayuda">El pago se arregla entre comprador y comercio: Buscádetodo no cobra.</p>
          </section>

          {senaPct > 0 && (
            <section className="op-tarjeta" aria-labelledby="pedido-sena">
              <h2 id="pedido-sena">Seña</h2>
              <p style={{ marginTop: 0 }}>
                {esComercio ? 'Pediste' : `${nombreComercio} pide`} una seña del <strong>{senaPct}%</strong>
                {montoSena > 0 && <> ({formatearPrecio(montoSena)})</>} para preparar el retiro.
              </p>
              {pedido.comprobante_url ? (
                <p className="op-ayuda">
                  <Icon name="success" />{' '}
                  <a href={pedido.comprobante_url} target="_blank" rel="noopener noreferrer">Ver comprobante</a>
                </p>
              ) : (
                <p className="op-ayuda">
                  {esComercio
                    ? 'Todavía no llegó el comprobante: hasta que llegue no lo podés empezar a preparar.'
                    : 'Pagá la seña como acuerdes con el comercio y subí el comprobante (foto o captura).'}
                </p>
              )}
              {puedeMandarComprobante && (
                <div className="op-comprobante">
                  <SubirImagen
                    id="pedido-comprobante"
                    etiqueta={pedido.comprobante_url ? 'Cambiar comprobante' : 'Comprobante'}
                    value={comprobante}
                    onChange={setComprobante}
                    onSubiendo={setSubiendo}
                    ayuda="JPG, PNG o WEBP de hasta 2 MB."
                  />
                  <button
                    type="button"
                    className="tienda-btn tienda-btn-primario"
                    onClick={mandarComprobante}
                    disabled={!comprobante || subiendo || mandandoComprobante}
                  >
                    <Icon name={mandandoComprobante ? 'loading' : 'enviar'} /> Mandar comprobante
                  </button>
                </div>
              )}
            </section>
          )}

          {historial.length > 0 && (
            <section className="op-tarjeta" aria-labelledby="pedido-historial">
              <h2 id="pedido-historial">Seguimiento</h2>
              <HistorialEstados historial={historial} estados={ESTADOS_PEDIDO} quien={quien} formatearFecha={formatearFechaHora} />
            </section>
          )}

          {flete && (
            <section className="op-tarjeta" aria-labelledby="pedido-flete">
              <h2 id="pedido-flete">Flete</h2>
              <p style={{ margin: 0 }}>
                <Link to={`/solicitudes-flete/${flete.id}`}>Solicitud #{flete.id}</Link>{' '}
                <EstadoBadge estado={flete.estado} estados={ESTADOS_FLETE} />
              </p>
              <p className="op-ayuda">
                {flete.estado === 'aceptada'
                  ? `${nombreFleteroAsignado(flete) || 'Un fletero'} aceptó el flete. Coordinen por mensaje en la solicitud.`
                  : flete.estado === 'pedida'
                    ? nombreFleteroAsignado(flete)
                      ? `Esperando que ${nombreFleteroAsignado(flete)} la acepte.`
                      : 'Esperando que la acepte un fletero de la zona.'
                    : ESTADOS_FLETE[flete.estado]?.descripcion}
              </p>
              {fleteActivo && (
                <p className="op-ayuda">Mientras este flete siga en curso no se puede pedir otro. Si no sirve, quien lo pidió lo cancela desde la solicitud.</p>
              )}
            </section>
          )}

          {(acciones.length > 0 || whatsapp || puedeResenar || puedePedirFlete || puedeAvisarVoy) && (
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
                {puedeAvisarVoy && (
                  <button type="button" className="tienda-btn tienda-btn-secundario" onClick={avisarVoy} disabled={avisando}>
                    <Icon name={avisando ? 'loading' : 'car'} /> Voy en camino a retirarlo
                  </button>
                )}
                {puedeResenar && (
                  <button type="button" className="tienda-btn tienda-btn-primario" onClick={() => setResenar(true)}>
                    <Icon name="star" /> Dejar reseña
                  </button>
                )}
                {/* Comprador o comercio, si no hay otro flete en curso */}
                {puedePedirFlete && (
                  <Link to={`/solicitudes-flete/nueva?pedido=${pedido.id}`} className="tienda-btn tienda-btn-secundario">
                    <Icon name="flete" /> {flete ? 'Pedir otro flete' : 'Pedir un flete'}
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

      {accion && accion.entrega && (
        <ModalEntrega
          formaPago={pedido.forma_pago}
          onConfirmar={(datos) => cambiarEstado(accion, datos)}
          onClose={() => setAccion(null)}
        />
      )}
      {accion && !accion.entrega && (
        <ModalCambioEstado
          {...accion}
          onConfirmar={(motivo) => cambiarEstado(accion, { motivo })}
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
