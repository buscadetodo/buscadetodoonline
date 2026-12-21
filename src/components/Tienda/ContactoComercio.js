import React, { useEffect, useState } from 'react';
import Icon from '../Icon/Icon';
import { direccionLocal, linkComoLlegar, linkWhatsapp, textoUbicacion } from '../../utils/contacto';
import useNombresZona from '../../hooks/useNombresZona';
import '../Ubicacion/Ubicacion.css';

const MAX_ZONAS = 8;

/**
 * Contacto, ubicación y zonas de reparto de un comercio, en su tienda
 * (R-005, bloque 1). Lo que el comercio no cargó, no se muestra.
 *
 * @param {Object} props
 * @param {Object} props.comercio registro público del comercio
 * @param {() => Promise<any>} props.cargarZonas GET /{tipo}/{id}/zonas
 */
function ContactoComercio({ comercio, cargarZonas }) {
  const { provincia, partido } = useNombresZona(comercio);
  const [zonas, setZonas] = useState([]);
  const [todas, setTodas] = useState(false);

  useEffect(() => {
    let vigente = true;
    cargarZonas()
      .then((r) => {
        const d = r?.data ?? r;
        if (vigente) setZonas(Array.isArray(d) ? d : []);
      })
      .catch(() => vigente && setZonas([]));
    return () => {
      vigente = false;
    };
  }, [cargarZonas]);

  const ubicacion = textoUbicacion({ localidad: comercio.localidad, partido, provincia });
  // Dirección del local (R-008, S.1): por ahora es pública
  const local = direccionLocal({ ...comercio, partido, provincia });
  const comoLlegar = linkComoLlegar(local);
  const whatsapp = linkWhatsapp(
    comercio.whatsapp,
    `Hola ${comercio.razon_social}, te encontré en Buscádetodo y quería hacerte una consulta.`
  );
  const nombresZonas = zonas.map((z) => z.partido).filter(Boolean);
  const visibles = todas ? nombresZonas : nombresZonas.slice(0, MAX_ZONAS);

  if (!ubicacion && !local && !whatsapp && !comercio.email_contacto && nombresZonas.length === 0) return null;

  return (
    <div className="tienda-contacto">
      {(ubicacion || local) && (
        <p>
          <Icon name="location" />{' '}
          <span>
            {local ? `${local.calle}, ` : ''}
            {ubicacion}
            {comercio.codigo_postal ? ` (CP ${comercio.codigo_postal})` : ''}
            {local?.referencia && <> · {local.referencia}</>}
          </span>
        </p>
      )}
      {nombresZonas.length > 0 && (
        <p>
          <Icon name="transportista" />
          <span>
            Reparte en {visibles.join(', ')}
            {nombresZonas.length > MAX_ZONAS && (
              <>
                {!todas && ` y ${nombresZonas.length - MAX_ZONAS} más`}{' '}
                <button type="button" className="tienda-contacto-mas" onClick={() => setTodas((v) => !v)}>
                  {todas ? 'Ver menos' : 'Ver todas'}
                </button>
              </>
            )}
          </span>
        </p>
      )}
      {(whatsapp || comercio.email_contacto || comoLlegar) && (
        <div className="contacto-acciones">
          {comoLlegar && (
            <a className="tienda-btn tienda-btn-secundario" href={comoLlegar} target="_blank" rel="noopener noreferrer">
              <Icon name="location" /> Cómo llegar
            </a>
          )}
          {whatsapp && (
            <a className="btn-whatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer">
              <Icon name="whatsapp" /> Consultar por WhatsApp
            </a>
          )}
          {comercio.email_contacto && (
            <a className="tienda-btn tienda-btn-secundario" href={`mailto:${comercio.email_contacto}`}>
              <Icon name="mail" /> {comercio.email_contacto}
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export default ContactoComercio;
