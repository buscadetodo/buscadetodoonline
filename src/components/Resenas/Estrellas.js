import React from 'react';
import Icon from '../Icon/Icon';
import './Resenas.css';

/**
 * Puntaje de 1 a 5 con estrellas (solo lectura).
 *
 * @param {Object} props
 * @param {number|string|null} props.puntaje promedio o puntaje de una reseña
 * @param {number} [props.cantidad] cantidad de reseñas; si viene, se muestra "(n)"
 * @param {boolean} [props.chico]
 */
export function Estrellas({ puntaje, cantidad, chico = false }) {
  const valor = Number(puntaje);
  if (!Number.isFinite(valor) || valor <= 0) {
    return cantidad === undefined ? null : <span className="estrellas-sin">Sin reseñas todavía</span>;
  }
  const redondeado = Math.round(valor * 2) / 2;
  const texto = `${valor.toLocaleString('es-AR', { maximumFractionDigits: 1 })} de 5`;
  return (
    <span className={`estrellas${chico ? ' estrellas-chico' : ''}`} title={texto}>
      <span className="estrellas-iconos" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={`estrella${n <= redondeado ? ' llena' : n - 0.5 === redondeado ? ' media' : ''}`}>
            <Icon name="star" />
          </span>
        ))}
      </span>
      <span className="estrellas-texto">
        <span className="sr-solo">Puntaje </span>
        {valor.toLocaleString('es-AR', { maximumFractionDigits: 1 })}
        {cantidad !== undefined && <span className="estrellas-cantidad"> ({cantidad})</span>}
      </span>
    </span>
  );
}

/**
 * Para elegir el puntaje al dejar una reseña.
 * @param {{value: number, onChange: (n: number) => void, id?: string}} props
 */
export function ElegirEstrellas({ value, onChange, id = 'puntaje' }) {
  const textos = ['', 'Malo', 'Regular', 'Bueno', 'Muy bueno', 'Excelente'];
  return (
    <fieldset className="elegir-estrellas" id={id}>
      <legend>Puntaje *</legend>
      <div className="elegir-estrellas-fila">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={`estrella${n <= value ? ' llena' : ''}`} title={textos[n]}>
            <input
              type="radio"
              name={id}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              aria-label={`${n} de 5: ${textos[n]}`}
            />
            <Icon name="star" />
          </label>
        ))}
        <span className="elegir-estrellas-texto">{textos[value] || 'Elegí de 1 a 5'}</span>
      </div>
    </fieldset>
  );
}

export default Estrellas;
