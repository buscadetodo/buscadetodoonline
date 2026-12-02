import React, { useState } from 'react';
import Modal from '../Modal/Modal';
import Icon from '../Icon/Icon';
import { ElegirEstrellas } from './Estrellas';
import resenasService, { RESENA_TEXTO_MAX } from '../../services/resenasService';
import mensajeDeError, { codigoDeError } from '../../api/mensajeDeError';
import './Resenas.css';

const MENSAJES = {
  resena_no_habilitada: 'Todavía no podés dejar reseña: el pedido tiene que estar entregado (o el flete, realizado).',
  resena_duplicada: 'Ya dejaste una reseña para esto.',
};

/**
 * Dejar una reseña de un pedido entregado o un flete realizado.
 * @param {{pedidoId?: number, solicitudFleteId?: number, nombre: string, onClose: Function, onListo: Function}} props
 */
function ModalResena({ pedidoId, solicitudFleteId, nombre, onClose, onListo }) {
  const [puntaje, setPuntaje] = useState(0);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const enviar = async (e) => {
    e.preventDefault();
    if (!puntaje) {
      setError('Elegí de 1 a 5 estrellas.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const datos = { puntaje, texto: texto.trim() || null };
      if (pedidoId) datos.pedido_id = Number(pedidoId);
      else datos.solicitud_flete_id = Number(solicitudFleteId);
      await resenasService.crear(datos);
      onListo();
    } catch (err) {
      const codigo = codigoDeError(err);
      setError(MENSAJES[codigo] || mensajeDeError(err, 'No pudimos guardar la reseña.'));
      if (codigo === 'resena_duplicada') onListo(true);
      setEnviando(false);
    }
  };

  return (
    <Modal onClose={onClose} titleId="resena-titulo" overlayClassName="tienda-modal-fondo" className="tienda-modal tienda-modal-izq">
      <button type="button" className="tienda-modal-cerrar" onClick={onClose} aria-label="Cerrar">
        <Icon name="close" />
      </button>
      <h2 id="resena-titulo">¿Cómo te fue con {nombre}?</h2>
      <p>Tu reseña la ve todo el mundo, con tu nombre de pila. Ayuda a que la comunidad sepa con quién trabajar.</p>
      <form onSubmit={enviar} className="denuncia-form">
        <ElegirEstrellas value={puntaje} onChange={setPuntaje} />
        <label htmlFor="resena-texto">Contá cómo fue (opcional)</label>
        <textarea
          id="resena-texto"
          value={texto}
          onChange={(e) => setTexto(e.target.value.slice(0, RESENA_TEXTO_MAX))}
          rows={4}
          placeholder="Llegó a tiempo, buena atención…"
        />
        <small className="estrellas-sin">{texto.length}/{RESENA_TEXTO_MAX}</small>
        {error && <p className="zona-error" role="alert"><Icon name="warning" /> {error}</p>}
        <div className="tienda-modal-acciones">
          <button type="button" className="tienda-btn tienda-btn-secundario" onClick={onClose}>Cancelar</button>
          <button type="submit" className="tienda-btn tienda-btn-primario" disabled={enviando}>
            {enviando ? 'Guardando…' : 'Publicar reseña'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default ModalResena;
