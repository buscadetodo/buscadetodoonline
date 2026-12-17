import React, { useState } from 'react';
import Modal from '../Modal/Modal';
import Icon from '../Icon/Icon';
import SelectorZona from '../Ubicacion/SelectorZona';
import ubicacionService from '../../services/ubicacionService';
import { FEATURE_CONTACTO_UBICACION } from '../../config/features';
import { borrarUbicacion, detectarZona, guardarUbicacion, idsDesdeNombres, leerUbicacion } from '../../utils/ubicacion';
import './Tienda.css';

/**
 * Elegir la zona del visitante. Queda guardada en el navegador.
 *
 * Con FEATURE_CONTACTO_UBICACION se elige provincia y partido del catálogo de
 * la API, y la búsqueda muestra los productos de comercios que llegan ahí.
 * Sin el flag, queda el texto libre de antes (código postal, ciudad).
 */
function ModalZona({ onClose }) {
  const guardada = leerUbicacion();
  const [texto, setTexto] = useState(() => guardada?.texto || '');
  const [zona, setZona] = useState(() => ({
    provincia_id: guardada?.provincia_id ? String(guardada.provincia_id) : '',
    partido_id: guardada?.partido_id ? String(guardada.partido_id) : '',
    provincia: guardada?.provincia,
    partido: guardada?.partido,
  }));
  const [detectando, setDetectando] = useState(false);
  const [error, setError] = useState('');

  const guardarTexto = (e) => {
    e.preventDefault();
    guardarUbicacion({ texto, origen: 'manual' });
    onClose();
  };

  const guardarZona = (e) => {
    e.preventDefault();
    if (!zona.partido_id) {
      setError('Elegí la provincia y el partido.');
      return;
    }
    guardarUbicacion({
      texto: zona.partido || zona.provincia,
      partido: zona.partido,
      provincia: zona.provincia,
      provincia_id: Number(zona.provincia_id),
      partido_id: Number(zona.partido_id),
      origen: 'manual',
    });
    onClose();
  };

  const detectar = async () => {
    setError('');
    setDetectando(true);
    try {
      const detectada = await detectarZona();
      const ids = FEATURE_CONTACTO_UBICACION ? await idsDesdeNombres(detectada, ubicacionService) : {};
      if (FEATURE_CONTACTO_UBICACION && !ids.partido_id) {
        // No se pudo traducir a un partido del catálogo: se deja elegido lo que se pudo
        setZona({ provincia_id: ids.provincia_id ? String(ids.provincia_id) : '', partido_id: '', provincia: detectada.provincia });
        setError(`Te ubicamos en ${detectada.partido || detectada.ciudad || detectada.provincia || 'una zona'}, pero no la encontramos en la lista. Elegí el partido a mano.`);
        return;
      }
      guardarUbicacion({ ...detectada, ...ids, texto: FEATURE_CONTACTO_UBICACION ? detectada.partido || detectada.texto : detectada.texto });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setDetectando(false);
    }
  };

  return (
    <Modal onClose={onClose} titleId="modal-zona-titulo" overlayClassName="tienda-modal-fondo" className="tienda-modal tienda-modal-izq">
      <button type="button" className="tienda-modal-cerrar" onClick={onClose} aria-label="Cerrar">
        <Icon name="close" />
      </button>
      <h2 id="modal-zona-titulo">Elegí tu zona</h2>

      {FEATURE_CONTACTO_UBICACION ? (
        <>
          <p>Siempre ves los productos de todo el país. Con tu zona, en la búsqueda podés quedarte solo con los comercios que reparten en tu partido o tienen local ahí.</p>
          <form onSubmit={guardarZona} className="zona-form zona-form-catalogo">
            <SelectorZona
              idBase="zona-visitante"
              provinciaId={zona.provincia_id}
              partidoId={zona.partido_id}
              onChange={(cambio) => {
                setError('');
                setZona(cambio);
              }}
              enFila={false}
              claseInput="zona-select"
            />
            <button type="submit" className="tienda-btn tienda-btn-primario">Usar esta zona</button>
          </form>
        </>
      ) : (
        <>
          <p>Así, cuando los comercios carguen hasta dónde llegan, te mostramos primero los que reparten cerca tuyo.</p>
          <form onSubmit={guardarTexto} className="zona-form">
            <label htmlFor="zona-texto">Código postal, ciudad o partido</label>
            <div className="zona-fila">
              <input
                id="zona-texto"
                type="text"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Ej.: 1708 o Morón"
                autoComplete="postal-code"
                maxLength={120}
              />
              <button type="submit" className="tienda-btn tienda-btn-primario">Usar</button>
            </div>
          </form>
        </>
      )}

      <button type="button" className="zona-detectar" onClick={detectar} disabled={detectando}>
        <Icon name={detectando ? 'loading' : 'location'} /> {detectando ? 'Detectando…' : 'Usar mi ubicación actual'}
      </button>
      {error && <p className="zona-error" role="alert"><Icon name="warning" /> {error}</p>}
      {guardada && (
        <button
          type="button"
          className="zona-borrar-link"
          onClick={() => {
            borrarUbicacion();
            onClose();
          }}
        >
          Borrar mi zona guardada
        </button>
      )}
    </Modal>
  );
}

export default ModalZona;
