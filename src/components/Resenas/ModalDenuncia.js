import React, { useState } from 'react';
import Modal from '../Modal/Modal';
import Icon from '../Icon/Icon';
import { useToast } from '../Toast/Toast';
import resenasService from '../../services/resenasService';
import mensajeDeError, { codigoDeError, segundosDeEspera, textoEspera } from '../../api/mensajeDeError';
import './Resenas.css';
import useAuth from '../../hooks/useAuth';
import { Link } from 'react-router-dom';

const MOTIVOS = [
  'Es falso o engañoso',
  'Contenido ofensivo',
  'Es una estafa',
  'Producto prohibido',
  'Otro',
];

const NOMBRES = {
  resena: 'esta reseña',
  mayorista: 'este comercio',
  minorista: 'este comercio',
  transportista: 'este fletero',
  producto: 'este producto',
};

/**
 * Denunciar contenido (R-005, bloque 4). Hace falta estar logueado.
 * @param {{tipo: 'resena'|'mayorista'|'minorista'|'transportista'|'producto', id: number, onClose: Function}} props
 */
function ModalDenuncia({ tipo, id, onClose }) {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const [motivo, setMotivo] = useState('');
  const [detalle, setDetalle] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const enviar = async (e) => {
    e.preventDefault();
    if (!motivo) {
      setError('Elegí un motivo.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const texto = [motivo, detalle.trim()].filter(Boolean).join(': ').slice(0, 500);
      await resenasService.denunciar({ tipo, id, motivo: texto });
      toast.success('Gracias por avisar. Lo vamos a revisar.');
      onClose();
    } catch (err) {
      const espera = segundosDeEspera(err);
      if (espera) setError(`Mandaste muchas denuncias seguidas. Probá de nuevo en ${textoEspera(espera)}.`);
      else if (codigoDeError(err) === 'objetivo_no_encontrado') setError('Eso ya no existe: puede que lo hayan borrado.');
      else setError(mensajeDeError(err, 'No pudimos mandar la denuncia.'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal onClose={onClose} titleId="denuncia-titulo" overlayClassName="tienda-modal-fondo" className="tienda-modal tienda-modal-izq">
      <button type="button" className="tienda-modal-cerrar" onClick={onClose} aria-label="Cerrar">
        <Icon name="close" />
      </button>
      <h2 id="denuncia-titulo">Denunciar {NOMBRES[tipo] || 'contenido'}</h2>
      {!isAuthenticated ? (
        <>
          <p>Para denunciar tenés que ingresar con tu cuenta.</p>
          <Link to="/login" className="tienda-btn tienda-btn-primario">Ingresar</Link>
        </>
      ) : (
        <form onSubmit={enviar} className="denuncia-form">
          <fieldset>
            <legend>¿Qué pasa?</legend>
            {MOTIVOS.map((m) => (
              <label key={m} className="denuncia-opcion">
                <input type="radio" name="motivo" value={m} checked={motivo === m} onChange={() => setMotivo(m)} /> {m}
              </label>
            ))}
          </fieldset>
          <label htmlFor="denuncia-detalle">Contanos más (opcional)</label>
          <textarea
            id="denuncia-detalle"
            value={detalle}
            onChange={(e) => setDetalle(e.target.value)}
            rows={3}
            maxLength={400}
          />
          {error && <p className="zona-error" role="alert"><Icon name="warning" /> {error}</p>}
          <div className="tienda-modal-acciones">
            <button type="button" className="tienda-btn tienda-btn-secundario" onClick={onClose}>Cancelar</button>
            <button type="submit" className="tienda-btn tienda-btn-primario" disabled={enviando}>
              {enviando ? 'Enviando…' : 'Denunciar'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export default ModalDenuncia;
