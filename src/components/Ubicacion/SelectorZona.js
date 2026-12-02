import React, { useEffect, useState } from 'react';
import ubicacionService from '../../services/ubicacionService';
import './Ubicacion.css';

/**
 * Provincia y partido del catálogo de la API. Al cambiar la provincia se borra
 * el partido.
 *
 * @param {Object} props
 * @param {string|number} props.provinciaId
 * @param {string|number} props.partidoId
 * @param {(cambio: {provincia_id: string, partido_id: string, provincia?: string, partido?: string}) => void} props.onChange
 * @param {string} [props.idBase] prefijo de los id de los campos
 * @param {boolean} [props.requerido]
 * @param {boolean} [props.enFila] los dos select en una fila de formulario
 * @param {string} [props.claseInput]
 * @param {string} [props.etiquetaPartido]
 */
function SelectorZona({
  provinciaId,
  partidoId,
  onChange,
  idBase = 'zona',
  requerido = false,
  enFila = true,
  claseInput = 'form-input',
  etiquetaPartido = 'Partido',
}) {
  const [provincias, setProvincias] = useState([]);
  const [partidos, setPartidos] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    ubicacionService
      .getProvincias()
      .then((p) => vigente && setProvincias(p))
      .catch(() => vigente && setError('No pudimos cargar las provincias. Probá recargar la página.'));
    return () => {
      vigente = false;
    };
  }, []);

  useEffect(() => {
    let vigente = true;
    setPartidos([]);
    if (!provinciaId) return undefined;
    ubicacionService
      .getPartidos(provinciaId)
      .then((p) => vigente && setPartidos(p))
      .catch(() => vigente && setError('No pudimos cargar los partidos. Probá recargar la página.'));
    return () => {
      vigente = false;
    };
  }, [provinciaId]);

  const nombreProvincia = (id) => provincias.find((p) => String(p.id) === String(id))?.provincia;

  const cambiarProvincia = (e) => {
    const id = e.target.value;
    onChange({ provincia_id: id, partido_id: '', provincia: nombreProvincia(id), partido: undefined });
  };

  const cambiarPartido = (e) => {
    const id = e.target.value;
    onChange({
      provincia_id: String(provinciaId),
      partido_id: id,
      provincia: nombreProvincia(provinciaId),
      partido: partidos.find((p) => String(p.id) === String(id))?.partido,
    });
  };

  const campos = (
    <>
      <div className="form-group">
        <label htmlFor={`${idBase}-provincia`}>Provincia{requerido ? ' *' : ''}</label>
        <select
          id={`${idBase}-provincia`}
          value={provinciaId || ''}
          onChange={cambiarProvincia}
          required={requerido}
          className={claseInput}
        >
          <option value="">{provincias.length ? 'Elegí la provincia' : 'Cargando…'}</option>
          {provincias.map((p) => (
            <option key={p.id} value={p.id}>{p.provincia}</option>
          ))}
        </select>
      </div>
      <div className="form-group">
        <label htmlFor={`${idBase}-partido`}>{etiquetaPartido}{requerido ? ' *' : ''}</label>
        <select
          id={`${idBase}-partido`}
          value={partidoId || ''}
          onChange={cambiarPartido}
          required={requerido}
          disabled={!provinciaId}
          className={claseInput}
        >
          <option value="">{provinciaId ? 'Elegí el partido' : 'Primero elegí la provincia'}</option>
          {partidos.map((p) => (
            <option key={p.id} value={p.id}>{p.partido}</option>
          ))}
        </select>
      </div>
    </>
  );

  return (
    <>
      {enFila ? <div className="form-row">{campos}</div> : campos}
      {error && <small className="form-help form-help-error" role="alert">{error}</small>}
    </>
  );
}

export default SelectorZona;
