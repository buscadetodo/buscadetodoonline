import React, { useEffect, useRef, useState } from 'react';
import imagenesService, { errorArchivoImagen, MAX_IMAGENES_PRODUCTO, TIPOS_IMAGEN } from '../../services/imagenesService';
import mensajeDeError, { codigoDeError } from '../../api/mensajeDeError';
import Icon from '../Icon/Icon';
import './SubirImagen.css';

/**
 * Galería de un producto ya publicado (R-005): hasta 10 fotos que se suben,
 * se ordenan y se borran al momento (no esperan a "Guardar cambios").
 * @param {{productoId: number}} props
 */
function GaleriaProducto({ productoId }) {
  const input = useRef(null);
  const [imagenes, setImagenes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    imagenesService
      .listarDeProducto(productoId)
      .then((l) => vigente && setImagenes(l))
      .catch((err) => vigente && setError(mensajeDeError(err, 'No pudimos cargar las fotos.')))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [productoId]);

  const recargar = async () => setImagenes(await imagenesService.listarDeProducto(productoId));

  const subir = async (e) => {
    const archivos = Array.from(e.target.files || []);
    e.target.value = '';
    if (!archivos.length) return;
    const lugar = MAX_IMAGENES_PRODUCTO - imagenes.length;
    if (archivos.length > lugar) {
      setError(`Podés sumar ${lugar} ${lugar === 1 ? 'foto más' : 'fotos más'} (máximo ${MAX_IMAGENES_PRODUCTO}).`);
      return;
    }
    const problema = archivos.map(errorArchivoImagen).find(Boolean);
    if (problema) {
      setError(problema);
      return;
    }
    setError('');
    setOcupado(true);
    try {
      for (const archivo of archivos) {
        // eslint-disable-next-line no-await-in-loop
        await imagenesService.subirAProducto(productoId, archivo);
      }
    } catch (err) {
      setError(
        codigoDeError(err) === 'limite_imagenes'
          ? `Llegaste al máximo de ${MAX_IMAGENES_PRODUCTO} fotos.`
          : mensajeDeError(err, 'No pudimos subir la foto.')
      );
    } finally {
      await recargar().catch(() => {});
      setOcupado(false);
    }
  };

  const borrar = async (img) => {
    setOcupado(true);
    setError('');
    try {
      await imagenesService.borrarDeProducto(productoId, img.id);
      setImagenes((l) => l.filter((x) => x.id !== img.id));
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos borrar la foto.'));
    } finally {
      setOcupado(false);
    }
  };

  const mover = async (desde, hacia) => {
    if (hacia < 0 || hacia >= imagenes.length) return;
    const nueva = [...imagenes];
    const [img] = nueva.splice(desde, 1);
    nueva.splice(hacia, 0, img);
    const anterior = imagenes;
    setImagenes(nueva);
    setOcupado(true);
    setError('');
    try {
      await imagenesService.ordenarDeProducto(productoId, nueva.map((x) => x.id));
    } catch (err) {
      setImagenes(anterior);
      setError(mensajeDeError(err, 'No pudimos cambiar el orden.'));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="galeria">
      <p className="form-help">
        Hasta {MAX_IMAGENES_PRODUCTO} fotos más, además de la principal. Se guardan al subirlas. La primera se muestra
        primero en la ficha.
      </p>
      {cargando ? (
        <p className="form-help"><Icon name="loading" /> Cargando fotos…</p>
      ) : (
        <ul className="galeria-lista">
          {imagenes.map((img, n) => (
            <li key={img.id} className="galeria-item">
              <img src={img.url} alt={`Foto ${n + 1}`} />
              <div className="galeria-acciones">
                <button type="button" onClick={() => mover(n, n - 1)} disabled={ocupado || n === 0} aria-label="Mover antes">
                  <Icon name="anterior" />
                </button>
                <button
                  type="button"
                  onClick={() => mover(n, n + 1)}
                  disabled={ocupado || n === imagenes.length - 1}
                  aria-label="Mover después"
                >
                  <Icon name="siguiente" />
                </button>
                <button type="button" onClick={() => borrar(img)} disabled={ocupado} aria-label={`Borrar foto ${n + 1}`}>
                  <Icon name="delete" />
                </button>
              </div>
            </li>
          ))}
          {imagenes.length < MAX_IMAGENES_PRODUCTO && (
            <li>
              <input ref={input} type="file" multiple accept={TIPOS_IMAGEN.join(',')} onChange={subir} className="subir-imagen-input" tabIndex={-1} aria-hidden="true" />
              <button type="button" className="galeria-agregar" onClick={() => input.current?.click()} disabled={ocupado}>
                <Icon name={ocupado ? 'loading' : 'add'} />
                {ocupado ? 'Subiendo…' : 'Sumar fotos'}
              </button>
            </li>
          )}
        </ul>
      )}
      {error && <small className="form-help form-help-error" role="alert">{error}</small>}
    </div>
  );
}

export default GaleriaProducto;
