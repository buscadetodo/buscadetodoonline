import React from 'react';
import SelectorZona from './SelectorZona';
import { WHATSAPP_AYUDA, soloDigitos } from '../../utils/contacto';

/**
 * Sección "Contacto y ubicación" de los formularios de comercio y fletero.
 * Todos los campos son opcionales en la API.
 *
 * @param {Object} props
 * @param {Object} props.datos estado del formulario
 * @param {(cambios: Object) => void} props.onChange recibe solo los campos que cambian
 * @param {boolean} [props.conUbicacion] provincia, partido, localidad y código postal
 * @param {string} [props.textoUbicacion] para qué sirve la ubicación
 */
function CamposContacto({ datos, onChange, conUbicacion = true, textoUbicacion }) {
  const cambiar = (e) => {
    const { name, value } = e.target;
    onChange({ [name]: name === 'whatsapp' ? soloDigitos(value).slice(0, 13) : value });
  };

  return (
    <>
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="whatsapp">WhatsApp</label>
          <input
            id="whatsapp"
            name="whatsapp"
            type="tel"
            inputMode="numeric"
            value={datos.whatsapp || ''}
            onChange={cambiar}
            className="form-input"
            placeholder="Ej.: 1123456789"
            maxLength={13}
            aria-describedby="whatsapp-ayuda"
          />
          <small id="whatsapp-ayuda" className="form-help">{WHATSAPP_AYUDA}</small>
        </div>
        <div className="form-group">
          <label htmlFor="email_contacto">Email de contacto</label>
          <input
            id="email_contacto"
            name="email_contacto"
            type="email"
            value={datos.email_contacto || ''}
            onChange={cambiar}
            className="form-input"
            placeholder="Ej.: ventas@micomercio.com"
            maxLength={150}
          />
          <small className="form-help">Lo ven los clientes. Puede ser distinto del de tu cuenta.</small>
        </div>
      </div>

      {conUbicacion && (
        <>
          {textoUbicacion && <p className="form-help">{textoUbicacion}</p>}
          <SelectorZona
            idBase="ubicacion"
            provinciaId={datos.provincia_id}
            partidoId={datos.partido_id}
            onChange={({ provincia_id, partido_id }) => onChange({ provincia_id, partido_id })}
          />
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="localidad">Localidad o barrio</label>
              <input
                id="localidad"
                name="localidad"
                type="text"
                value={datos.localidad || ''}
                onChange={cambiar}
                className="form-input"
                placeholder="Ej.: Banfield"
                maxLength={120}
              />
            </div>
            <div className="form-group">
              <label htmlFor="codigo_postal">Código postal</label>
              <input
                id="codigo_postal"
                name="codigo_postal"
                type="text"
                value={datos.codigo_postal || ''}
                onChange={cambiar}
                className="form-input"
                placeholder="Ej.: 1828"
                maxLength={10}
                autoComplete="postal-code"
              />
            </div>
          </div>
        </>
      )}
    </>
  );
}

export default CamposContacto;
