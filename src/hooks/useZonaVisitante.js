import { useEffect, useState } from 'react';
import { EVENTO_UBICACION, leerUbicacion } from '../utils/ubicacion';

/** Zona guardada del visitante; se actualiza cuando la cambia (ModalZona). */
export function useZonaVisitante() {
  const [zona, setZona] = useState(() => leerUbicacion());
  useEffect(() => {
    const actualizar = () => setZona(leerUbicacion());
    window.addEventListener(EVENTO_UBICACION, actualizar);
    return () => window.removeEventListener(EVENTO_UBICACION, actualizar);
  }, []);
  return zona;
}

export default useZonaVisitante;
