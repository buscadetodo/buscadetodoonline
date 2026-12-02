import React, { useEffect, useState } from 'react';
import resenasService from '../../services/resenasService';
import { Estrellas } from './Estrellas';
import ModalDenuncia from './ModalDenuncia';
import Icon from '../Icon/Icon';
import useAuth from '../../hooks/useAuth';
import { esAdmin } from '../../config/roles';
import { useToast } from '../Toast/Toast';
import mensajeDeError from '../../api/mensajeDeError';
import { formatearFechaCorta } from '../../utils/fechas';
import './Resenas.css';

const POR_PAGINA = 10;
const estaOculta = (r) => r.oculta === 'y' || r.oculta === true;

/**
 * Reseñas públicas de un comercio o fletero. Se dejan desde el pedido o el
 * flete cerrado, no desde acá. El admin puede ocultarlas; cualquiera con
 * sesión puede denunciarlas.
 *
 * @param {Object} props
 * @param {'mayorista'|'minorista'|'transportista'} props.tipo
 * @param {number} props.id
 * @param {string} [props.titulo]
 * @param {string} [props.tituloId]
 * @param {number|null} [props.promedio]
 * @param {number} [props.cantidad]
 */
function ListaResenas({ tipo, id, titulo = 'Reseñas', tituloId, promedio, cantidad }) {
  const { user } = useAuth();
  const admin = esAdmin(user);
  const toast = useToast();
  const [resenas, setResenas] = useState([]);
  const [hayMas, setHayMas] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [offset, setOffset] = useState(0);
  const [denunciar, setDenunciar] = useState(null);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    resenasService
      .listar(tipo, id, { limit: POR_PAGINA + 1, offset })
      .then((datos) => {
        if (!vigente) return;
        setResenas((prev) => (offset ? [...prev, ...datos.slice(0, POR_PAGINA)] : datos.slice(0, POR_PAGINA)));
        setHayMas(datos.length > POR_PAGINA);
      })
      .catch((err) => vigente && setError(mensajeDeError(err, 'No pudimos cargar las reseñas.')))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [tipo, id, offset]);

  const ocultar = async (r) => {
    try {
      const ocultar = !estaOculta(r);
      await resenasService.ocultar(r.id, ocultar);
      setResenas((prev) => prev.map((x) => (x.id === r.id ? { ...x, oculta: ocultar ? 'y' : 'n' } : x)));
      toast.success(ocultar ? 'Reseña oculta.' : 'La reseña se volvió a mostrar.');
    } catch (err) {
      toast.error(mensajeDeError(err, 'No pudimos cambiar la reseña.'));
    }
  };

  return (
    <section className="resenas" aria-labelledby={tituloId}>
      <div className="resenas-cabecera">
        <h2 id={tituloId}>{titulo}</h2>
        {cantidad !== undefined && <Estrellas puntaje={promedio} cantidad={cantidad ?? 0} />}
      </div>

      {error && <p className="zona-error" role="alert"><Icon name="warning" /> {error}</p>}
      {!cargando && !error && resenas.length === 0 && (
        <p className="estrellas-sin">
          Todavía no tiene reseñas. Las deja quien tuvo un {tipo === 'transportista' ? 'flete realizado' : 'pedido entregado'}.
        </p>
      )}

      <ul className="resenas-lista">
        {resenas.map((r) => (
          <li key={r.id} className={`resena${estaOculta(r) ? ' resena-oculta' : ''}`}>
            <div className="resena-cabecera">
              <span>
                <strong>{r.autor_nombre || 'Cliente'}</strong>
                {r.creado && ` · ${formatearFechaCorta(r.creado)}`}
              </span>
              <Estrellas puntaje={r.puntaje} chico />
            </div>
            {r.texto && <p>{r.texto}</p>}
            <div className="resena-acciones">
              {user && (
                <button type="button" className="link-suave" onClick={() => setDenunciar(r.id)}>
                  <Icon name="denunciar" /> Denunciar
                </button>
              )}
              {admin && (
                <button type="button" className="link-suave" onClick={() => ocultar(r)}>
                  <Icon name="view" /> {estaOculta(r) ? 'Mostrar' : 'Ocultar'}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {cargando && <p className="estrellas-sin"><Icon name="loading" /> Cargando reseñas…</p>}
      {hayMas && !cargando && (
        <button type="button" className="tienda-btn tienda-btn-secundario" onClick={() => setOffset(offset + POR_PAGINA)}>
          Ver más reseñas
        </button>
      )}

      {denunciar && <ModalDenuncia tipo="resena" id={denunciar} onClose={() => setDenunciar(null)} />}
    </section>
  );
}

export default ListaResenas;
