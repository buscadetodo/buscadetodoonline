import React, { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '../Icon/Icon';
import useAuth from '../../hooks/useAuth';
import mensajeDeError, { segundosDeEspera, textoEspera } from '../../api/mensajeDeError';
import { formatearFechaHora } from '../../utils/fechas';
import './HiloMensajes.css';

const MAX = 1000;

/** ¿Lo escribió quien está mirando? La API puede nombrar al autor de varias formas. */
const esMio = (m, usuarioId) =>
  [m.autor_user_id, m.id_usuario, m.autor_id, m.usuario_id, m.remitente_id].some((v) => v != null && String(v) === String(usuarioId));

/**
 * Mensajes de un pedido o de una solicitud de flete (R-005). No son en tiempo
 * real: se cargan al abrir, después de mandar uno y con "Actualizar".
 *
 * @param {Object} props
 * @param {() => Promise<Array>} props.cargar
 * @param {(texto: string) => Promise<any>} props.enviar
 * @param {boolean} [props.cerrado] sin caja para escribir (pedido cerrado)
 * @param {string} [props.contraparte] "el comercio", "el fletero"…
 */
function HiloMensajes({ cargar, enviar, cerrado = false, contraparte = 'la otra parte' }) {
  const { user } = useAuth();
  const [mensajes, setMensajes] = useState([]);
  const [texto, setTexto] = useState('');
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const lista = useRef(null);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const datos = await cargar();
      setMensajes(
        [...datos].sort((a, b) => String(a.creado || '').localeCompare(String(b.creado || '')) || a.id - b.id)
      );
      setError('');
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos cargar los mensajes.'));
    } finally {
      setCargando(false);
    }
  }, [cargar]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  useEffect(() => {
    if (lista.current) lista.current.scrollTop = lista.current.scrollHeight;
  }, [mensajes.length]);

  const mandar = async (e) => {
    e.preventDefault();
    const limpio = texto.trim();
    if (!limpio) return;
    setEnviando(true);
    setError('');
    try {
      await enviar(limpio);
      setTexto('');
      await recargar();
    } catch (err) {
      const espera = segundosDeEspera(err);
      setError(espera ? `Mandaste muchos mensajes seguidos. Esperá ${textoEspera(espera)}.` : mensajeDeError(err, 'No pudimos mandar el mensaje.'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section className="hilo" aria-labelledby="hilo-titulo">
      <div className="hilo-cabecera">
        <h2 id="hilo-titulo"><Icon name="mensajes" /> Mensajes</h2>
        <button type="button" className="link-suave" onClick={recargar} disabled={cargando}>
          <Icon name={cargando ? 'loading' : 'refresh'} /> Actualizar
        </button>
      </div>

      <ol className="hilo-lista" ref={lista} aria-live="polite">
        {!cargando && mensajes.length === 0 && (
          <li className="hilo-vacio">Todavía no hay mensajes. Escribile a {contraparte} si tenés alguna duda.</li>
        )}
        {mensajes.map((m) => {
          const mio = esMio(m, user?.id);
          return (
            <li key={m.id} className={`hilo-mensaje${mio ? ' mio' : ''}`}>
              <span className="hilo-autor">{mio ? 'Vos' : m.autor_nombre || m.nombre || contraparte}</span>
              <p>{m.mensaje ?? m.texto}</p>
              {m.creado && <time dateTime={m.creado}>{formatearFechaHora(m.creado)}</time>}
            </li>
          );
        })}
      </ol>

      {error && <p className="zona-error" role="alert"><Icon name="warning" /> {error}</p>}

      {cerrado ? (
        <p className="hilo-cerrado">Esta conversación está cerrada.</p>
      ) : (
        <form onSubmit={mandar} className="hilo-form">
          <label htmlFor="hilo-texto" className="hilo-etiqueta">Escribí un mensaje</label>
          <textarea
            id="hilo-texto"
            value={texto}
            onChange={(e) => setTexto(e.target.value.slice(0, MAX))}
            rows={2}
            placeholder={`Mensaje para ${contraparte}`}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) mandar(e);
            }}
          />
          <button type="submit" className="tienda-btn tienda-btn-primario" disabled={enviando || !texto.trim()}>
            <Icon name={enviando ? 'loading' : 'enviar'} /> Enviar
          </button>
        </form>
      )}
    </section>
  );
}

export default HiloMensajes;
