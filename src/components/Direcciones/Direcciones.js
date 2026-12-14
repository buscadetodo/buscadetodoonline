import React, { useCallback, useEffect, useState } from 'react';
import compradoresService, { provinciaDelPartido, textoDireccion } from '../../services/compradoresService';
import { usePerfilActivo } from '../../context/PerfilContext';
import mensajeDeError from '../../api/mensajeDeError';
import { errorTextoConHtml } from '../../utils/validaciones';
import SelectorZona from '../Ubicacion/SelectorZona';
import { useNombresZona } from '../../hooks/useNombresZona';
import { useToast } from '../Toast/Toast';
import Icon from '../Icon/Icon';
import '../../pages/Forms/Forms.css';
import '../Ubicacion/Ubicacion.css';
import './Direcciones.css';

/**
 * Direcciones de entrega (R-006). El comprador guarda varias en su ficha; el
 * pedido de envío lleva una copia (dirección, localidad, CP y partido), así
 * que editar la libreta después no cambia los pedidos ya mandados.
 */

export const DIRECCION_VACIA = {
  etiqueta: '',
  direccion: '',
  localidad: '',
  codigo_postal: '',
  provincia_id: '',
  partido_id: '',
  predeterminada: 'n',
};

/** Estado de formulario a partir de una dirección de la libreta o de un pedido. */
export const formDireccion = (d = {}) => ({
  etiqueta: d.etiqueta ?? '',
  direccion: d.direccion ?? d.direccion_entrega ?? '',
  localidad: d.localidad ?? '',
  codigo_postal: d.codigo_postal ?? '',
  provincia_id: d.provincia_id ? String(d.provincia_id) : d.partido_id ? String(provinciaDelPartido(d.partido_id)) : '',
  partido_id: d.partido_id ? String(d.partido_id) : '',
  predeterminada: d.predeterminada === 'y' ? 'y' : 'n',
});

/** Qué falta para mandar un envío, o '' si está completo. */
export const errorDireccion = (d) => {
  if (!d.direccion.trim()) return 'Escribí la calle y el número.';
  if (!d.localidad.trim()) return 'Escribí la localidad.';
  if (!d.partido_id) return 'Elegí la provincia y el partido.';
  return errorTextoConHtml(d, {
    etiqueta: 'El nombre de la dirección',
    direccion: 'La dirección',
    localidad: 'La localidad',
    codigo_postal: 'El código postal',
  });
};

/** Dirección, localidad, CP y provincia/partido. */
export function CamposDireccion({ valor, onChange, idBase = 'dir', conEtiqueta = false }) {
  const cambiar = (campo) => (e) => onChange({ ...valor, [campo]: e.target.value });
  return (
    <div className="direccion-campos">
      {conEtiqueta && (
        <div className="form-group">
          <label htmlFor={`${idBase}-etiqueta`}>Nombre</label>
          <input id={`${idBase}-etiqueta`} className="form-input" value={valor.etiqueta} onChange={cambiar('etiqueta')}
            maxLength={50} placeholder="Casa, Local, Depósito…" />
        </div>
      )}
      <div className="form-group">
        <label htmlFor={`${idBase}-direccion`}>Calle y número *</label>
        <input id={`${idBase}-direccion`} className="form-input" value={valor.direccion} onChange={cambiar('direccion')}
          maxLength={250} autoComplete="street-address" placeholder="Ej.: Maure 3912" required />
      </div>
      <div className="form-row">
        <div className="form-group">
          <label htmlFor={`${idBase}-localidad`}>Localidad *</label>
          <input id={`${idBase}-localidad`} className="form-input" value={valor.localidad} onChange={cambiar('localidad')}
            maxLength={100} autoComplete="address-level2" placeholder="Ej.: Villa Ortúzar" required />
        </div>
        <div className="form-group direccion-cp">
          <label htmlFor={`${idBase}-cp`}>Código postal</label>
          <input id={`${idBase}-cp`} className="form-input" value={valor.codigo_postal} onChange={cambiar('codigo_postal')}
            maxLength={10} autoComplete="postal-code" inputMode="numeric" />
        </div>
      </div>
      <SelectorZona
        idBase={`${idBase}-zona`}
        provinciaId={valor.provincia_id}
        partidoId={valor.partido_id}
        requerido
        onChange={({ provincia_id, partido_id }) => onChange({ ...valor, provincia_id, partido_id })}
      />
    </div>
  );
}

/** Body de la API (libreta). */
export const bodyDireccion = (d) => ({
  etiqueta: d.etiqueta.trim() || null,
  direccion: d.direccion.trim(),
  localidad: d.localidad.trim(),
  codigo_postal: d.codigo_postal.trim() || null,
  partido_id: Number(d.partido_id),
  predeterminada: d.predeterminada,
});

/**
 * Direcciones guardadas del usuario. Sin ficha de comprador no hay libreta:
 * `compradorId` queda en null.
 */
export function useMisDirecciones() {
  const { compradores } = usePerfilActivo();
  const compradorId = compradores?.[0]?.id ?? null;
  const [direcciones, setDirecciones] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  const recargar = useCallback(async () => {
    if (!compradorId) {
      setDirecciones([]);
      return [];
    }
    setCargando(true);
    try {
      const lista = await compradoresService.getDirecciones(compradorId);
      setDirecciones(lista);
      setError('');
      return lista;
    } catch (err) {
      setError(mensajeDeError(err, 'No pudimos cargar tus direcciones.'));
      return [];
    } finally {
      setCargando(false);
    }
  }, [compradorId]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { compradorId, direcciones, cargando, error, recargar };
}

/** Partido legible de una dirección. */
export function NombrePartido({ partidoId }) {
  const { partido } = useNombresZona({ partido_id: partidoId, provincia_id: provinciaDelPartido(partidoId) });
  return partido || null;
}

/** Libreta de direcciones del comprador (en Mi perfil). */
export function LibretaDirecciones() {
  const toast = useToast();
  const { compradorId, direcciones, cargando, error, recargar } = useMisDirecciones();
  const [editando, setEditando] = useState(null); // 'nueva' | id
  const [form, setForm] = useState(DIRECCION_VACIA);
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState('');

  if (!compradorId) return null;

  const abrir = (d) => {
    setEditando(d ? d.id : 'nueva');
    setForm(d ? formDireccion(d) : { ...DIRECCION_VACIA, predeterminada: direcciones.length ? 'n' : 'y' });
    setErrorForm('');
  };

  const guardar = async (e) => {
    e.preventDefault();
    const problema = errorDireccion(form);
    if (problema) {
      setErrorForm(problema);
      return;
    }
    setGuardando(true);
    try {
      if (editando === 'nueva') await compradoresService.crearDireccion(compradorId, bodyDireccion(form));
      else await compradoresService.editarDireccion(compradorId, editando, bodyDireccion(form));
      toast.success('Guardamos la dirección.');
      setEditando(null);
      recargar();
    } catch (err) {
      setErrorForm(
        err?.response?.status === 400 && /partido/i.test(err?.response?.data?.error || '')
          ? 'Ese partido no existe. Elegilo de nuevo de la lista.'
          : mensajeDeError(err, 'No se pudo guardar la dirección.')
      );
    } finally {
      setGuardando(false);
    }
  };

  const borrar = async (d) => {
    try {
      await compradoresService.borrarDireccion(compradorId, d.id);
      toast.success('Quitamos la dirección.');
      recargar();
    } catch (err) {
      toast.error(mensajeDeError(err, 'No se pudo quitar la dirección.'));
    }
  };

  const predeterminar = async (d) => {
    try {
      await compradoresService.editarDireccion(compradorId, d.id, bodyDireccion({ ...formDireccion(d), predeterminada: 'y' }));
      recargar();
    } catch (err) {
      toast.error(mensajeDeError(err, 'No se pudo cambiar la dirección principal.'));
    }
  };

  return (
    <section className="form-section libreta-direcciones" aria-labelledby="libreta-titulo">
      <h3 id="libreta-titulo">Mis direcciones de entrega</h3>
      <p className="form-hint">Las usás al pedir con envío. Cambiarlas no modifica los pedidos que ya mandaste.</p>

      {error && <div className="error-message"><Icon name="warning" /> {error}</div>}
      {cargando && !direcciones.length && <p className="form-hint"><Icon name="loading" /> Cargando…</p>}

      {direcciones.length > 0 && (
        <ul className="libreta-lista">
          {direcciones.map((d) => (
            <li key={d.id} className="libreta-item">
              <span className="libreta-texto">
                <strong>{d.etiqueta || 'Dirección'}</strong>
                {d.predeterminada === 'y' && <span className="libreta-principal">Principal</span>}
                <span>
                  {textoDireccion(d)}
                  {d.partido_id ? <> · <NombrePartido partidoId={d.partido_id} /></> : null}
                </span>
              </span>
              <span className="libreta-acciones">
                {d.predeterminada !== 'y' && (
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => predeterminar(d)}>
                    Usar como principal
                  </button>
                )}
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => abrir(d)} aria-label={`Editar ${d.etiqueta || 'dirección'}`}>
                  <Icon name="edit" />
                </button>
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => borrar(d)} aria-label={`Quitar ${d.etiqueta || 'dirección'}`}>
                  <Icon name="delete" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {editando ? (
        <form onSubmit={guardar} className="libreta-form" noValidate>
          <CamposDireccion valor={form} onChange={setForm} idBase="libreta" conEtiqueta />
          <label className="libreta-check">
            <input
              type="checkbox"
              checked={form.predeterminada === 'y'}
              onChange={(e) => setForm({ ...form, predeterminada: e.target.checked ? 'y' : 'n' })}
            />
            Usarla como principal
          </label>
          {errorForm && <div className="error-message"><Icon name="warning" /> {errorForm}</div>}
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setEditando(null)}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={guardando}>
              {guardando ? <><Icon name="loading" /> Guardando…</> : <><Icon name="save" /> Guardar dirección</>}
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn btn-secondary" onClick={() => abrir(null)}>
          <Icon name="add" /> Agregar dirección
        </button>
      )}
    </section>
  );
}

export default LibretaDirecciones;
