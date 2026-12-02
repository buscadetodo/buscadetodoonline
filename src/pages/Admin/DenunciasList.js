import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import resenasService from '../../services/resenasService';
import mensajeDeError from '../../api/mensajeDeError';
import { useToast } from '../../components/Toast/Toast';
import Icon from '../../components/Icon/Icon';
import { formatearFechaHora } from '../../utils/fechas';
import '../Pedidos/Operaciones.css';

const TIPOS = {
  resena: 'Reseña',
  mayorista: 'Mayorista',
  minorista: 'Minorista',
  transportista: 'Fletero',
  producto: 'Producto',
};

/** ID de lo denunciado: la colección no muestra el nombre del campo. */
const objetivoDe = (d) => d.objetivo_id ?? d.id_objetivo ?? d.referencia_id ?? d.entidad_id ?? d[`${d.tipo}_id`];

/** Dónde se ve lo denunciado, si hay una pantalla para eso. */
const enlaceDe = (d) => {
  const id = objetivoDe(d);
  if (!id) return null;
  if (d.tipo === 'mayorista' || d.tipo === 'minorista') return `/tienda/${d.tipo}/${id}`;
  if (d.tipo === 'transportista') return `/transportistas/${id}/editar`;
  if (d.tipo === 'producto') return `/productos/${id}/editar`;
  return null;
};

/**
 * Denuncias (/denuncias), solo administrador (R-005, bloque 4). Las reseñas
 * denunciadas se pueden ocultar desde acá.
 */
function DenunciasList() {
  const toast = useToast();
  const [tipo, setTipo] = useState('');
  const [denuncias, setDenuncias] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [ocultas, setOcultas] = useState(new Set());

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError('');
    resenasService
      .listarDenuncias(tipo)
      .then((l) => vigente && setDenuncias(l))
      .catch((err) => vigente && setError(mensajeDeError(err, 'No pudimos cargar las denuncias.')))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [tipo]);

  const ocultarResena = async (resenaId) => {
    try {
      await resenasService.ocultar(resenaId, true);
      setOcultas((s) => new Set(s).add(String(resenaId)));
      toast.success('Reseña oculta.');
    } catch (err) {
      toast.error(mensajeDeError(err, 'No pudimos ocultar la reseña.'));
    }
  };

  return (
    <div className="op-pagina">
      <header className="op-encabezado">
        <h1><Icon name="denunciar" /> Denuncias</h1>
        <p>Lo que la comunidad marcó como falso, ofensivo o sospechoso. Revisalo y, si corresponde, ocultá la reseña o dá de baja la publicación.</p>
      </header>

      <div className="op-filtros">
        <label>
          Tipo{' '}
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(TIPOS).map(([v, t]) => (
              <option key={v} value={v}>{t}</option>
            ))}
          </select>
        </label>
      </div>

      {error && <p className="op-error" role="alert"><Icon name="warning" /> {error}</p>}
      {cargando && <p className="op-ayuda"><Icon name="loading" /> Cargando…</p>}
      {!cargando && !error && denuncias.length === 0 && (
        <div className="op-vacio">
          <Icon name="success" />
          <p>No hay denuncias{tipo ? ' de ese tipo' : ''}.</p>
        </div>
      )}

      <ul className="op-lista">
        {denuncias.map((d) => {
          const objetivo = objetivoDe(d);
          const enlace = enlaceDe(d);
          return (
            <li key={d.id} className="op-item" style={{ gridTemplateColumns: '1fr auto' }}>
              <span className="op-item-titulo">
                {TIPOS[d.tipo] || d.tipo} {objetivo ? `#${objetivo}` : ''}
              </span>
              <span className="op-item-detalle" style={{ gridColumn: 2 }}>
                {d.creado && formatearFechaHora(d.creado)}
              </span>
              <span style={{ gridColumn: '1 / -1' }}>{d.motivo}</span>
              <span className="op-item-detalle">
                {d.autor_nombre || d.denunciante_nombre || (d.id_usuario ? `Usuario #${d.id_usuario}` : '')}
              </span>
              <span className="op-acciones" style={{ gridColumn: 2 }}>
                {enlace && (
                  <Link to={enlace} className="tienda-btn tienda-btn-secundario">Ver</Link>
                )}
                {d.tipo === 'resena' && objetivo && (
                  <button
                    type="button"
                    className="tienda-btn op-btn-peligro"
                    disabled={ocultas.has(String(objetivo))}
                    onClick={() => ocultarResena(objetivo)}
                  >
                    {ocultas.has(String(objetivo)) ? 'Oculta' : 'Ocultar reseña'}
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default DenunciasList;
