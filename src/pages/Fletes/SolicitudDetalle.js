import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import solicitudesFleteService, { nombreFleteroAsignado, ESTADOS_FLETE } from '../../services/solicitudesFleteService';
import transportistasService from '../../services/transportistasService';
import ubicacionService from '../../services/ubicacionService';
import useMiFletero from '../../hooks/useMiFletero';
import useAuth from '../../hooks/useAuth';
import Icon from '../../components/Icon/Icon';
import HiloMensajes from '../../components/Mensajes/HiloMensajes';
import ModalResena from '../../components/Resenas/ModalResena';
import { useToast } from '../../components/Toast/Toast';
import mensajeDeError, { codigoDeError } from '../../api/mensajeDeError';
import { FEATURE_PEDIDOS, FEATURE_RESENAS } from '../../config/features';
import { formatearFechaCorta, formatearFechaHora } from '../../utils/fechas';
import { linkWhatsapp } from '../../utils/contacto';
import { EstadoBadge, MENSAJES_ESTADO_PEDIDO, ModalCambioEstado, ModalEntrega } from '../Pedidos/comunes';
import pedidosService from '../../services/pedidosService';
import { nombreFletero } from './FletesDirectorio';
import '../../components/Ubicacion/Ubicacion.css';
import '../Pedidos/Operaciones.css';

const MENSAJES_ESTADO = {
  transicion_invalida: 'La solicitud ya cambió de estado (quizás otro fletero la aceptó). Recargá la página.',
  transicion_no_autorizada: 'No podés hacer ese cambio: revisá que el origen esté en tus zonas.',
};

const ACEPTAR = {
  estado: 'aceptada',
  boton: 'Aceptar flete',
  titulo: '¿Aceptás este flete?',
  texto: 'Le avisamos a quien lo pidió. Coordinen el horario y el precio por mensaje.',
};
const ACCIONES = {
  fletero: {
    pedida: [ACEPTAR, { estado: 'rechazada', boton: 'No puedo', titulo: '¿Rechazás el flete?', conMotivo: true, peligro: true }],
    aceptada: [{ estado: 'realizada', boton: 'Marcar como realizado', titulo: '¿Ya hiciste el flete?', texto: 'Queda cerrado y te pueden dejar una reseña.' }],
  },
  elegible: { pedida: [ACEPTAR] },
  solicitante: {
    pedida: [{ estado: 'cancelada', boton: 'Cancelar', titulo: '¿Cancelás el pedido de flete?', conMotivo: true, peligro: true }],
    aceptada: [
      { estado: 'cancelada', boton: 'Cancelar', titulo: '¿Cancelás el flete?', texto: 'El fletero ya lo había aceptado: contale el motivo.', conMotivo: true, peligro: true },
    ],
  },
};

/** Detalle de una solicitud de flete (/solicitudes-flete/:id), link de los mails. */
function SolicitudDetalle() {
  const { id } = useParams();
  const { user } = useAuth();
  const { fletero } = useMiFletero();
  const toast = useToast();

  const [s, setS] = useState(null);
  const [transportista, setTransportista] = useState(null);
  const [partidos, setPartidos] = useState({});
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [accion, setAccion] = useState(null);
  const [resenar, setResenar] = useState(false);
  const [entregando, setEntregando] = useState(false);
  const [resenado, setResenado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const datos = await solicitudesFleteService.obtener(id);
      setS(datos);
      setError('');
      return datos;
    } catch (err) {
      const status = err?.response?.status;
      setError(
        status === 404
          ? 'No encontramos esta solicitud.'
          : status === 403
            ? 'No podés ver esta solicitud: puede que ya la haya tomado otro fletero.'
            : mensajeDeError(err, 'No pudimos cargar la solicitud.')
      );
      return null;
    } finally {
      setCargando(false);
    }
  }, [id]);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    cargar().then((datos) => {
      if (!datos || !vigente) return;
      ubicacionService
        .partidosPorIds([datos.partido_origen_id, datos.partido_destino_id])
        .then((lista) => vigente && setPartidos(Object.fromEntries(lista.map((p) => [p.partido_id, p.partido]))));
      if (datos.transportista_id) {
        transportistasService
          .getById(datos.transportista_id)
          .then((r) => vigente && setTransportista(r?.data ?? r))
          .catch(() => {});
      }
    });
    return () => {
      vigente = false;
    };
  }, [cargar]);

  const cargarMensajes = useCallback(() => solicitudesFleteService.mensajes(id), [id]);
  const enviarMensaje = useCallback((texto) => solicitudesFleteService.enviarMensaje(id, texto), [id]);

  if (cargando) return <div className="loading"><Icon name="loading" /> Cargando…</div>;

  if (error || !s) {
    return (
      <div className="op-pagina">
        <Link to="/solicitudes-flete" className="op-volver">← Fletes</Link>
        <div className="op-vacio" role="alert">
          <Icon name="warning" />
          <p>{error || 'No encontramos esta solicitud.'}</p>
        </div>
      </div>
    );
  }

  const asignado = fletero && s.transportista_id != null && String(s.transportista_id) === String(fletero.id);
  const esSolicitante =
    [s.solicitante_user_id, s.id_usuario, s.solicitante_id, s.usuario_id].some((v) => v != null && String(v) === String(user?.id)) ||
    (!asignado && !fletero);
  const elegible = fletero && !s.transportista_id && !esSolicitante;
  const rol = asignado ? 'fletero' : elegible ? 'elegible' : 'solicitante';
  const acciones = (ACCIONES[rol][s.estado] || []).filter(
    // Una abierta no se rechaza; el admin mira pero no opera como parte
    (a) => !(a.estado === 'rechazada' && !s.transportista_id)
  );
  const cerrada = ['realizada', 'rechazada', 'cancelada'].includes(s.estado);
  const parte = asignado || esSolicitante;
  const whatsapp =
    esSolicitante && transportista && linkWhatsapp(transportista.whatsapp, `Hola, te escribo por el flete #${s.id} de Buscádetodo.`);
  const puedeResenar = FEATURE_RESENAS && esSolicitante && s.estado === 'realizada' && !resenado && !s.resena_id && s.tiene_resena !== true;
  // La API ya manda partido_origen / partido_destino con el nombre (02/12); si no, se busca en el catálogo
  const textoPartido = (pid, texto, nombre) => [texto, nombre || partidos[Number(pid)]].filter(Boolean).join(' · ');

  // R-006: el fletero con el flete aceptado también cierra la entrega del pedido con el código del comprador
  const puedeEntregarPedido = FEATURE_PEDIDOS && asignado && s.estado === 'aceptada' && s.pedido_id != null;
  const entregarPedido = async (datos) => {
    try {
      await pedidosService.cambiarEstado(s.pedido_id, 'entregado', datos);
      setEntregando(false);
      toast.success(`Pedido #${s.pedido_id} entregado.`);
    } catch (err) {
      throw new Error(MENSAJES_ESTADO_PEDIDO[codigoDeError(err)] || mensajeDeError(err, 'No se pudo cerrar la entrega.'));
    }
  };

  const cambiarEstado = async (a, motivo) => {
    try {
      await solicitudesFleteService.cambiarEstado(s.id, a.estado, motivo);
      setAccion(null);
      toast.success(`Flete ${ESTADOS_FLETE[a.estado]?.texto.toLowerCase() || 'actualizado'}.`);
      await cargar();
    } catch (err) {
      throw new Error(MENSAJES_ESTADO[codigoDeError(err)] || mensajeDeError(err, 'No se pudo cambiar el estado.'));
    }
  };

  return (
    <div className="op-pagina">
      <Link to={`/solicitudes-flete${rol !== 'solicitante' ? '?como=fletero' : ''}`} className="op-volver">← Fletes</Link>

      <div className="op-cabecera">
        <h1>Flete #{s.id}</h1>
        <EstadoBadge estado={s.estado} estados={ESTADOS_FLETE} />
      </div>
      <p className="op-ayuda" style={{ marginTop: 0 }}>
        {ESTADOS_FLETE[s.estado]?.descripcion}
        {!s.transportista_id && s.estado === 'pedida' ? ' · Abierta a los fleteros de la zona de origen' : ''}
        {s.motivo ? ` · Motivo: ${s.motivo}` : ''}
      </p>

      <div className="op-detalle">
        <div className="op-columna">
          <section className="op-tarjeta" aria-labelledby="flete-datos">
            <h2 id="flete-datos">Qué hay que llevar</h2>
            <dl className="op-datos">
              <div>
                <dt>Origen</dt>
                <dd>{textoPartido(s.partido_origen_id, s.origen, s.partido_origen)}</dd>
              </div>
              <div>
                <dt>Destino</dt>
                <dd>{textoPartido(s.partido_destino_id, s.destino, s.partido_destino)}</dd>
              </div>
              <div>
                <dt>Carga</dt>
                <dd>{s.carga}</dd>
              </div>
              <div>
                <dt>Refrigerado</dt>
                <dd>{s.refrigerado === 'y' ? 'Sí' : 'No'}</dd>
              </div>
              {s.fecha && (
                <div>
                  <dt>Para el</dt>
                  <dd>{formatearFechaCorta(s.fecha)}</dd>
                </div>
              )}
              {s.creado && (
                <div>
                  <dt>Pedido el</dt>
                  <dd>{formatearFechaHora(s.creado)}</dd>
                </div>
              )}
              {s.pedido_id && FEATURE_PEDIDOS && esSolicitante && (
                <div>
                  <dt>Pedido</dt>
                  <dd><Link to={`/pedidos/${s.pedido_id}`}>#{s.pedido_id}</Link></dd>
                </div>
              )}
            </dl>
            {s.nota && <p className="op-nota"><strong>Nota:</strong> {s.nota}</p>}
          </section>

          {parte ? (
            <HiloMensajes
              cargar={cargarMensajes}
              enviar={enviarMensaje}
              contraparte={asignado ? 'quien pidió el flete' : 'el fletero'}
            />
          ) : (
            elegible && (
              <p className="op-ayuda">Cuando la aceptes vas a poder escribirle a quien la pidió.</p>
            )
          )}
        </div>

        <div className="op-columna">
          <section className="op-tarjeta" aria-labelledby="flete-fletero">
            <h2 id="flete-fletero">Fletero</h2>
            {transportista || nombreFleteroAsignado(s) ? (
              <p style={{ margin: 0 }}>
                <strong>{nombreFleteroAsignado(s) || nombreFletero(transportista)}</strong>
                <br />
                {transportista?.tipo_vehiculo}
                {transportista?.capacidad_carga ? ` · ${transportista.capacidad_carga}` : ''}
              </p>
            ) : (
              <p className="op-ayuda" style={{ margin: 0 }}>
                {s.transportista_id ? 'Cargando…' : 'Todavía nadie la tomó.'}
              </p>
            )}
          </section>

          {(acciones.length > 0 || whatsapp || puedeResenar || resenado || puedeEntregarPedido) && (
            <section className="op-tarjeta" aria-labelledby="flete-acciones">
              <h2 id="flete-acciones">Acciones</h2>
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
                {puedeEntregarPedido && (
                  <button type="button" className="tienda-btn tienda-btn-primario" onClick={() => setEntregando(true)}>
                    <Icon name="package" /> Entregar pedido #{s.pedido_id}
                  </button>
                )}
                {puedeResenar && (
                  <button type="button" className="tienda-btn tienda-btn-primario" onClick={() => setResenar(true)}>
                    <Icon name="star" /> Dejar reseña
                  </button>
                )}
                {whatsapp && !cerrada && (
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
        <ModalCambioEstado {...accion} onConfirmar={(motivo) => cambiarEstado(accion, motivo)} onClose={() => setAccion(null)} />
      )}

      {entregando && (
        <ModalEntrega
          formaPago={s.pedido_forma_pago ?? s.forma_pago}
          onConfirmar={entregarPedido}
          onClose={() => setEntregando(false)}
        />
      )}

      {resenar && (
        <ModalResena
          solicitudFleteId={s.id}
          nombre={nombreFleteroAsignado(s) || (transportista ? nombreFletero(transportista) : 'el fletero')}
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

export default SolicitudDetalle;
