import React, { useEffect, useState } from 'react';
import ubicacionService from '../../services/ubicacionService';
import Icon from '../Icon/Icon';
import './Ubicacion.css';

/**
 * Varios partidos, de una o más provincias: las zonas de reparto de un
 * comercio o los partidos que cubre un fletero.
 *
 * Se elige la provincia y se tildan sus partidos; los elegidos quedan como
 * chips que se pueden quitar. Cada elegido guarda su nombre para mostrar el
 * chip aunque se cambie de provincia.
 *
 * @param {Object} props
 * @param {Array<{partido_id: number, partido?: string}>} props.value
 * @param {(value: Array<{partido_id: number, partido?: string}>) => void} props.onChange
 * @param {string} [props.idBase]
 * @param {string} [props.ayuda]
 */
function SelectorPartidos({ value = [], onChange, idBase = 'partidos', ayuda }) {
  const [provincias, setProvincias] = useState([]);
  const [provinciaId, setProvinciaId] = useState('');
  const [partidos, setPartidos] = useState([]);
  const [filtro, setFiltro] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    ubicacionService
      .getProvincias()
      .then((p) => vigente && setProvincias(p))
      .catch(() => vigente && setError('No pudimos cargar las provincias.'));
    return () => {
      vigente = false;
    };
  }, []);

  useEffect(() => {
    let vigente = true;
    setPartidos([]);
    setFiltro('');
    if (!provinciaId) return undefined;
    ubicacionService
      .getPartidos(provinciaId)
      .then((p) => vigente && setPartidos(p))
      .catch(() => vigente && setError('No pudimos cargar los partidos.'));
    return () => {
      vigente = false;
    };
  }, [provinciaId]);

  const elegidos = new Set(value.map((z) => Number(z.partido_id)));
  const aZona = (p) => ({ partido_id: Number(p.id), partido: p.partido, provincia_id: Number(p.provincia_id) });

  const alternar = (p) => {
    const id = Number(p.id);
    if (elegidos.has(id)) onChange(value.filter((z) => Number(z.partido_id) !== id));
    else onChange([...value, aZona(p)]);
  };

  const texto = filtro.trim().toLowerCase();
  const visibles = partidos.filter((p) => String(p.partido).toLowerCase().includes(texto));
  const todosElegidos = visibles.length > 0 && visibles.every((p) => elegidos.has(Number(p.id)));

  const alternarTodos = () => {
    if (todosElegidos) {
      const fuera = new Set(visibles.map((p) => Number(p.id)));
      onChange(value.filter((z) => !fuera.has(Number(z.partido_id))));
    } else {
      onChange([...value, ...visibles.filter((p) => !elegidos.has(Number(p.id))).map(aZona)]);
    }
  };

  return (
    <div className="selector-partidos">
      {ayuda && <p className="form-help">{ayuda}</p>}

      {value.length > 0 ? (
        <ul className="partidos-chips" aria-label="Partidos elegidos">
          {value.map((z) => (
            <li key={z.partido_id}>
              {z.partido || `Partido ${z.partido_id}`}
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x.partido_id !== z.partido_id))}
                aria-label={`Quitar ${z.partido || z.partido_id}`}
              >
                <Icon name="close" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="partidos-vacio">Todavía no elegiste ningún partido.</p>
      )}

      <div className="form-row">
        <div className="form-group">
          <label htmlFor={`${idBase}-provincia`}>Sumar partidos de</label>
          <select
            id={`${idBase}-provincia`}
            value={provinciaId}
            onChange={(e) => setProvinciaId(e.target.value)}
            className="form-input"
          >
            <option value="">{provincias.length ? 'Elegí una provincia' : 'Cargando…'}</option>
            {provincias.map((p) => (
              <option key={p.id} value={p.id}>{p.provincia}</option>
            ))}
          </select>
        </div>
        {provinciaId && (
          <div className="form-group">
            <label htmlFor={`${idBase}-filtro`}>Buscar partido</label>
            <input
              id={`${idBase}-filtro`}
              type="search"
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              className="form-input"
              placeholder="Ej.: Lomas"
            />
          </div>
        )}
      </div>

      {provinciaId && (
        <fieldset className="partidos-lista">
          <legend className="partidos-leyenda">Partidos de la provincia</legend>
          {visibles.length > 1 && (
            <button type="button" className="partidos-todos" onClick={alternarTodos}>
              {todosElegidos ? 'Quitar todos' : `Elegir los ${visibles.length}`}
            </button>
          )}
          {partidos.length === 0 && <p className="partidos-vacio">Cargando partidos…</p>}
          {visibles.map((p) => (
            <label key={p.id} className="partidos-opcion">
              <input type="checkbox" checked={elegidos.has(Number(p.id))} onChange={() => alternar(p)} />
              {p.partido}
            </label>
          ))}
        </fieldset>
      )}

      {error && <small className="form-help form-help-error" role="alert">{error}</small>}
    </div>
  );
}

export default SelectorPartidos;
