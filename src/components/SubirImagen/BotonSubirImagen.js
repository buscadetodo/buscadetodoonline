import React, { useRef, useState } from 'react';
import imagenesService, { errorArchivoImagen, TIPOS_IMAGEN } from '../../services/imagenesService';
import mensajeDeError from '../../api/mensajeDeError';
import Icon from '../Icon/Icon';
import './SubirImagen.css';

/**
 * Botón que sube un archivo a /imagenes/ y devuelve la URL (para completar un
 * campo de URL que ya existe, como las fotos de los banners).
 *
 * @param {{texto: string, onSubida: (url: string) => void, onError?: (mensaje: string) => void}} props
 */
function BotonSubirImagen({ texto, onSubida, onError }) {
  const input = useRef(null);
  const [subiendo, setSubiendo] = useState(false);

  const elegir = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    const problema = errorArchivoImagen(archivo);
    if (problema) {
      onError?.(problema);
      return;
    }
    setSubiendo(true);
    try {
      const url = await imagenesService.subir(archivo);
      if (url) onSubida(url);
    } catch (err) {
      onError?.(mensajeDeError(err, 'No pudimos subir la imagen.'));
    } finally {
      setSubiendo(false);
    }
  };

  return (
    <>
      <input ref={input} type="file" accept={TIPOS_IMAGEN.join(',')} onChange={elegir} className="subir-imagen-input" tabIndex={-1} aria-hidden="true" />
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => input.current?.click()} disabled={subiendo}>
        <Icon name={subiendo ? 'loading' : 'upload'} /> {subiendo ? 'Subiendo…' : texto}
      </button>
    </>
  );
}

export default BotonSubirImagen;
