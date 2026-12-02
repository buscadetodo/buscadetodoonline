import React, { useRef, useState } from 'react';
import imagenesService, { errorArchivoImagen, TIPOS_IMAGEN } from '../../services/imagenesService';
import { FEATURE_IMAGENES } from '../../config/features';
import mensajeDeError from '../../api/mensajeDeError';
import Icon from '../Icon/Icon';
import './SubirImagen.css';

/**
 * Una imagen (logo del comercio, imagen de un banner): vista previa, botón
 * para subir un archivo a /imagenes/ y quitarla. Sin FEATURE_IMAGENES queda
 * el campo de URL de siempre.
 *
 * @param {Object} props
 * @param {string} props.id id del campo
 * @param {string} props.etiqueta
 * @param {string} props.value URL actual
 * @param {(url: string) => void} props.onChange
 * @param {string} [props.ayuda]
 * @param {'cuadrada'|'ancha'} [props.forma] proporción de la vista previa
 * @param {(subiendo: boolean) => void} [props.onSubiendo]
 */
function SubirImagen({ id, etiqueta, value, onChange, ayuda, forma = 'cuadrada', onSubiendo }) {
  const input = useRef(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState('');

  if (!FEATURE_IMAGENES) {
    return (
      <div className="form-group">
        <label htmlFor={id}>{etiqueta}</label>
        <input
          id={id}
          type="url"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          className="form-input"
          placeholder="https://..."
        />
        {ayuda && <small className="form-help">{ayuda}</small>}
      </div>
    );
  }

  const elegir = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = ''; // para poder volver a elegir el mismo archivo
    if (!archivo) return;
    const problema = errorArchivoImagen(archivo);
    if (problema) {
      setError(problema);
      return;
    }
    setError('');
    setSubiendo(true);
    onSubiendo?.(true);
    try {
      const url = await imagenesService.subir(archivo);
      if (!url) throw new Error('sin url');
      onChange(url);
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos subir la imagen. Probá de nuevo.'));
    } finally {
      setSubiendo(false);
      onSubiendo?.(false);
    }
  };

  return (
    <div className="form-group subir-imagen">
      <span className="subir-imagen-etiqueta" id={`${id}-etiqueta`}>{etiqueta}</span>
      <div className="subir-imagen-cuerpo">
        <div className={`subir-imagen-vista subir-imagen-${forma}`}>
          {value ? <img src={value} alt="" /> : <Icon name="imagen" />}
        </div>
        <div className="subir-imagen-acciones">
          <input
            ref={input}
            id={id}
            type="file"
            accept={TIPOS_IMAGEN.join(',')}
            onChange={elegir}
            className="subir-imagen-input"
            aria-labelledby={`${id}-etiqueta`}
          />
          <button type="button" className="btn btn-secondary" onClick={() => input.current?.click()} disabled={subiendo}>
            <Icon name={subiendo ? 'loading' : 'upload'} /> {subiendo ? 'Subiendo…' : value ? 'Cambiar imagen' : 'Subir imagen'}
          </button>
          {value && !subiendo && (
            <button type="button" className="subir-imagen-quitar" onClick={() => onChange('')}>
              Quitar
            </button>
          )}
          <small className="form-help">{ayuda || 'JPG, PNG o WEBP de hasta 2 MB.'}</small>
        </div>
      </div>
      {error && <small className="form-help form-help-error" role="alert">{error}</small>}
    </div>
  );
}

export default SubirImagen;
