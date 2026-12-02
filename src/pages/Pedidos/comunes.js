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
