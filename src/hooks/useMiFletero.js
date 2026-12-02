import { usePerfilActivo } from '../context/PerfilContext';
import useAuth from './useAuth';

/**
 * Ficha de fletero (transportista) del usuario logueado, si tiene.
 * @returns {{ fletero: Object|null, cargando: boolean }}
 */
export function useMiFletero() {
  const { user } = useAuth();
  const { transportistas = [], loadingComercios } = usePerfilActivo();
  const fletero = transportistas.find((t) => String(t.id_usuario) === String(user?.id)) || null;
  return { fletero, cargando: loadingComercios };
}

export default useMiFletero;
