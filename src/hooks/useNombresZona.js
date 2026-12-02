import { useEffect, useState } from 'react';
import ubicacionService from '../services/ubicacionService';

/**
 * Nombres de la provincia y el partido a partir de sus IDs. Si la API ya los
 * trae en el registro (`provincia`, `partido`), se usan esos.
 *
 * @param {{provincia_id?: number, partido_id?: number, provincia?: string, partido?: string}} registro
 * @returns {{provincia: string, partido: string}}
 */
export function useNombresZona(registro) {
  const provinciaId = registro?.provincia_id;
  const partidoId = registro?.partido_id;
  const [nombres, setNombres] = useState({ provincia: '', partido: '' });

  useEffect(() => {
    let vigente = true;
    setNombres({ provincia: '', partido: '' });
    if (!provinciaId) return undefined;
    Promise.all([
      ubicacionService.getProvincias().catch(() => []),
      partidoId ? ubicacionService.getPartidos(provinciaId).catch(() => []) : [],
    ]).then(([provincias, partidos]) => {
      if (!vigente) return;
      setNombres({
        provincia: provincias.find((p) => String(p.id) === String(provinciaId))?.provincia || '',
        partido: partidos.find((p) => String(p.id) === String(partidoId))?.partido || '',
      });
    });
    return () => {
      vigente = false;
    };
  }, [provinciaId, partidoId]);

  return {
    provincia: registro?.provincia || nombres.provincia,
    partido: registro?.partido || nombres.partido,
  };
}

export default useNombresZona;
