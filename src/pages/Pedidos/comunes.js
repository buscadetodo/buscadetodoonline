import React, { useState } from 'react';
import Icon from '../../components/Icon/Icon';
import Modal from '../../components/Modal/Modal';

/** Píldora de estado. `estados` = { valor: { texto, descripcion, clase } }. */
export function EstadoBadge({ estado, estados }) {
  const e = estados[estado] || { texto: estado || '—', clase: 'pendiente' };
  return (
    <span className={`op-estado op-estado-${e.clase}`} title={e.descripcion}>
      {e.texto}
    </span>
  );
}

/**
 * Confirmar un cambio de estado, con motivo opcional u obligatorio.
 * @param {{titulo: string, texto?: string, boton: string, conMotivo?: boolean, motivoObligatorio?: boolean,
 *          peligro?: boolean, onConfirmar: (motivo: string) => Promise<void>, onClose: Function}} props
 */
export function ModalCambioEstado({ titulo, texto, boton, conMotivo, motivoObligatorio, peligro, onConfirmar, onClose }) {
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const confirmar = async (e) => {
    e.preventDefault();
    if (motivoObligatorio && !motivo.trim()) {
      setError('Contá el motivo así la otra parte sabe qué pasó.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      await onConfirmar(motivo.trim());
    } catch (err) {
      setError(err?.message || 'No se pudo cambiar el estado.');
      setEnviando(false);
    }
  };

  return (
    <Modal onClose={onClose} titleId="cambio-estado-titulo" overlayClassName="tienda-modal-fondo" className="tienda-modal tienda-modal-izq">
      <h2 id="cambio-estado-titulo">{titulo}</h2>
      {texto && <p>{texto}</p>}
      <form onSubmit={confirmar} className="op-motivo">
        {conMotivo && (
          <>
            <label htmlFor="cambio-estado-motivo">Motivo{motivoObligatorio ? ' *' : ' (opcional)'}</label>
            <textarea
              id="cambio-estado-motivo"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value.slice(0, 300))}
              rows={3}
            />
          </>
        )}
        {error && <p className="zona-error" role="alert"><Icon name="warning" /> {error}</p>}
        <div className="tienda-modal-acciones">
          <button type="button" className="tienda-btn tienda-btn-secundario" onClick={onClose}>Volver</button>
          <button type="submit" className={`tienda-btn ${peligro ? 'op-btn-peligro' : 'tienda-btn-primario'}`} disabled={enviando}>
            {enviando ? 'Guardando…' : boton}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Errores de cambio de estado de un pedido (R-005 y R-006), por `codigo`. */
export const MENSAJES_ESTADO_PEDIDO = {
  stock_insuficiente: 'No tenés stock suficiente para confirmarlo. Actualizá el stock o avisale al cliente por mensaje.',
  transicion_invalida: 'El pedido ya cambió de estado o ese paso no corresponde a este tipo de entrega. Recargá la página.',
  transicion_no_autorizada: 'No podés hacer ese cambio en este pedido.',
  pin_incorrecto: 'El código no coincide. Pedíselo de nuevo a quien recibe el pedido.',
  pin_bloqueado: 'Hubo demasiados códigos incorrectos y la entrega quedó bloqueada. Escribile al cliente por mensaje.',
  pago_no_confirmado: 'Confirmá que recibiste el pago para cerrar la entrega.',
  sena_requerida: 'Pediste seña para los retiros y el cliente todavía no mandó el comprobante. Esperalo, o escribile por mensaje.',
};

/** Motivo legible (el vencimiento automático guarda `vencido`). */
export const textoMotivo = (motivo) => (motivo === 'vencido' ? 'Venció el plazo para retirarlo' : motivo);

/**
 * Cerrar la entrega con el código de 4 dígitos que tiene el comprador
 * (R-006). Si el pago era en efectivo o transferencia, hay que confirmar que
 * se cobró. `formaPago` puede no saberse (el fletero no siempre ve el pedido):
 * entonces se ofrece la confirmación igual.
 * @param {{formaPago?: string, onConfirmar: (datos: {pin: string, pago_recibido?: boolean}) => Promise<void>, onClose: Function}} props
 */
export function ModalEntrega({ formaPago, onConfirmar, onClose }) {
  const [pin, setPin] = useState('');
  const [pago, setPago] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const pideCobro = formaPago !== 'a_convenir';
  const cobroObligatorio = ['efectivo', 'transferencia', 'debito'].includes(formaPago);

  const confirmar = async (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin)) {
      setError('El código tiene 4 números.');
      return;
    }
    if (cobroObligatorio && !pago) {
      setError('Confirmá que recibiste el pago para cerrar la entrega.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      await onConfirmar(pideCobro ? { pin, pago_recibido: pago } : { pin });
    } catch (err) {
      setError(err?.message || 'No se pudo cerrar la entrega.');
      setEnviando(false);
    }
  };

  return (
    <Modal onClose={onClose} titleId="entrega-titulo" overlayClassName="tienda-modal-fondo" className="tienda-modal tienda-modal-izq">
      <h2 id="entrega-titulo">Entregar el pedido</h2>
      <p>Pedile a quien recibe el <strong>código de entrega</strong> de 4 números. Lo ve en su pedido, en Buscádetodo.</p>
      <form onSubmit={confirmar} className="op-motivo" noValidate>
        <label htmlFor="entrega-pin">Código de entrega *</label>
        <input
          id="entrega-pin"
          className="op-pin-input"
          value={pin}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
            setError('');
          }}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={4}
          placeholder="••••"
          autoFocus
        />
        {pideCobro && (
          <label className="op-check">
            <input type="checkbox" checked={pago} onChange={(e) => setPago(e.target.checked)} />
            {formaPago === 'efectivo'
              ? 'Cobré el pago en efectivo'
              : formaPago === 'transferencia'
                ? 'Recibí la transferencia'
                : formaPago === 'debito'
                  ? 'Cobré con tarjeta de débito'
                  : 'Recibí el pago (si era en efectivo, transferencia o débito)'}
          </label>
        )}
        {error && <p className="zona-error" role="alert"><Icon name="warning" /> {error}</p>}
        <div className="tienda-modal-acciones">
          <button type="button" className="tienda-btn tienda-btn-secundario" onClick={onClose}>Volver</button>
          <button type="submit" className="tienda-btn tienda-btn-primario" disabled={enviando}>
            {enviando ? 'Guardando…' : 'Confirmar entrega'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Historial del pedido: una fila por cambio de estado, la primera es `enviado`.
 * @param {{historial: Array<{estado: string, fecha?: string, usuario_id?: number, motivo?: string}>,
 *          estados: Object, quien?: (usuarioId: number) => string, formatearFecha: Function}} props
 */
export function HistorialEstados({ historial, estados, quien, formatearFecha }) {
  if (!Array.isArray(historial) || historial.length === 0) return null;
  return (
    <ol className="op-historial">
      {historial.map((h, n) => (
        // eslint-disable-next-line react/no-array-index-key
        <li key={n} className={n === historial.length - 1 ? 'actual' : ''}>
          <span className="op-historial-estado">{estados[h.estado]?.texto || h.estado}</span>
          <span className="op-historial-meta">
            {[h.fecha && formatearFecha(h.fecha), quien?.(h.usuario_id)].filter(Boolean).join(' · ')}
          </span>
          {h.motivo && <span className="op-historial-motivo">“{textoMotivo(h.motivo)}”</span>}
        </li>
      ))}
    </ol>
  );
}
