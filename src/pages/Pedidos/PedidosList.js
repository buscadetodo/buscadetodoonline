import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import pedidosService, { ESTADOS_PARA_FLETE, ESTADOS_PEDIDO } from '../../services/pedidosService';
import { FEATURE_FLETES } from '../../config/features';
import { useMisComercios } from '../../hooks';
import useCatalogoComercios from '../../hooks/useCatalogoComercios';
import Icon from '../../components/Icon/Icon';
import mensajeDeError from '../../api/mensajeDeError';
import { formatearPrecio } from '../../utils/formato';
import { formatearFechaHora } from '../../utils/fechas';
import { EstadoBadge } from './comunes';
import './Operaciones.css';

const POR_PAGINA = 20;

/** Comercio del pedido: { tipo, id }. La API puede mandarlo de dos formas. */
export const comercioDelPedido = (p = {}) => {
  const tipo = p.comercio_tipo || (p.mayorista_id != null ? 'mayorista' : 'minorista');
  const id = p.comercio_id ?? p.mayorista_id ?? p.minorista_id;
  return { tipo, id, clave: `${tipo}:${id}` };
};

export const nombreComprador = (p = {}) => {
  // Confirmado 02/12: comprador_nombre + comprador_apellido, comprador_user_id
  const completo = [p.comprador_nombre, p.comprador_apellido].filter(Boolean).join(' ').trim();
  const idUsuario = p.comprador_user_id ?? p.id_usuario;
  return completo || p.comprador?.nombre || p.nombre_comprador || (idUsuario ? `Cliente #${idUsuario}` : 'Cliente');
};

/**
 * Mis pedidos (/pedidos): "Mis compras" para todos y "Pedidos recibidos" para
 * quien tiene un comercio (o el admin). ?como=comercio abre la segunda.
 */
function PedidosList() {
  const [params, setParams] = useSearchParams();
  const { opciones, isAdmin } = useMisComercios();
  const { nombreDe } = useCatalogoComercios();
  const vendedor = isAdmin || opciones.length > 0;
  const como = vendedor && params.get('como') === 'comercio' ? 'comercio' : 'comprador';
  const estado = params.get('estado') || '';
  // R-006: pedidos confirmados o en preparación que todavía no tienen flete
  const sinFlete = FEATURE_FLETES && como === 'comercio' && params.get('sin_flete') === 'true' && ESTADOS_PARA_FLETE.includes(estado);

  const [pedidos, setPedidos] = useState([]);
  const [offset, setOffset] = useState(0);
  const [hayMas, setHayMas] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => setOffset(0), [como, estado, sinFlete]);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError('');
    pedidosService
      .listar({ como, estado, sin_flete: sinFlete, limit: POR_PAGINA + 1, offset })
      .then((datos) => {
        if (!vigente) return;
        setPedidos((prev) => (offset ? [...prev, ...datos.slice(0, POR_PAGINA)] : datos.slice(0, POR_PAGINA)));
        setHayMas(datos.length > POR_PAGINA);
      })
      .catch((err) => vigente && setError(mensajeDeError(err, 'No pudimos cargar los pedidos.')))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [como, estado, sinFlete, offset]);

  const cambiar = (cambios) => {
    const nuevos = new URLSearchParams(params);
    Object.entries(cambios).forEach(([k, v]) => (v ? nuevos.set(k, v) : nuevos.delete(k)));
    setParams(nuevos, { replace: true });
  };

  return (
    <div className="op-pagina">
      <header className="op-encabezado">
        <h1><Icon name="receipt" /> Pedidos</h1>
        <p>
          {como === 'comercio'
            ? 'Los pedidos que te mandaron. Confirmalos, avisá si no podés y marcalos como entregados.'
            : 'Los pedidos que les mandaste a los comercios y en qué estado están.'}
        </p>
      </header>

      {vendedor && (
        <div className="op-pestanas" role="tablist">
          <button type="button" role="tab" aria-selected={como === 'comprador'} onClick={() => cambiar({ como: null })}>
            Mis compras
          </button>
          <button type="button" role="tab" aria-selected={como === 'comercio'} onClick={() => cambiar({ como: 'comercio' })}>
            Pedidos recibidos
          </button>
        </div>
      )}

      <div className="op-filtros">
        <label>
          Estado{' '}
          <select
            value={estado}
            onChange={(e) => cambiar({ estado: e.target.value, sin_flete: ESTADOS_PARA_FLETE.includes(e.target.value) ? params.get('sin_flete') : null })}
          >
            <option value="">Todos</option>
            {Object.entries(ESTADOS_PEDIDO).map(([valor, e]) => (
              <option key={valor} value={valor}>{e.texto}</option>
            ))}
          </select>
        </label>
        {FEATURE_FLETES && como === 'comercio' && (
          <label className="op-filtro-check">
            <input
              type="checkbox"
              checked={sinFlete}
              onChange={(e) =>
                cambiar(
                  e.target.checked
                    ? { sin_flete: 'true', estado: ESTADOS_PARA_FLETE.includes(estado) ? estado : 'confirmado' }
                    : { sin_flete: null }
                )
              }
            />
            Sin flete pedido
          </label>
        )}
      </div>

      {error && <p className="op-error" role="alert"><Icon name="warning" /> {error}</p>}

      {!cargando && !error && pedidos.length === 0 && (
        <div className="op-vacio">
          <Icon name="receipt" />
          {como === 'comercio' ? (
            <p>Todavía no te llegaron pedidos{estado ? ' en ese estado' : ''}. Compartí tu tienda para que te encuentren.</p>
          ) : (
            <>
              <p>Todavía no mandaste pedidos{estado ? ' en ese estado' : ''}.</p>
              <Link to="/buscar" className="tienda-btn tienda-btn-primario">Ver productos</Link>
            </>
          )}
        </div>
      )}

      <ul className="op-lista">
        {pedidos.map((p) => {
          const c = comercioDelPedido(p);
          const titulo =
            como === 'comercio'
              ? nombreComprador(p)
              : p.comercio_razon_social || p.comercio_nombre || p.razon_social || nombreDe({ [`${c.tipo}_id`]: c.id }) || 'Comercio';
          const cantidad = Array.isArray(p.items) ? p.items.length : p.cantidad_items;
          return (
            <li key={p.id} className={sinFlete ? 'op-item-con-accion' : undefined}>
              <Link to={`/pedidos/${p.id}${como === 'comercio' ? '?como=comercio' : ''}`} className="op-item">
                <span className="op-item-titulo">
                  Pedido #{p.id} · {titulo}
                </span>
                <EstadoBadge estado={p.estado} estados={ESTADOS_PEDIDO} />
                <span className="op-item-detalle">
                  {p.creado && formatearFechaHora(p.creado)}
                  {p.actualizado && p.actualizado !== p.creado ? ` · Último cambio ${formatearFechaHora(p.actualizado)}` : ''}
                  {cantidad ? ` · ${cantidad} ${cantidad === 1 ? 'producto' : 'productos'}` : ''}
                  {p.entrega ? ` · ${p.entrega === 'envio' ? 'Envío' : 'Retiro'}` : ''}
                  {p.entrega === 'envio' && p.localidad ? ` a ${p.localidad}` : ''}
                </span>
                <span className="op-item-total">{p.total != null ? formatearPrecio(p.total) : ''}</span>
              </Link>
              {sinFlete && (
                <Link to={`/solicitudes-flete/nueva?pedido=${p.id}`} className="tienda-btn tienda-btn-secundario op-item-flete">
                  <Icon name="flete" /> Pedir flete para #{p.id}
                </Link>
              )}
            </li>
          );
        })}
      </ul>

      {cargando && <p className="op-ayuda"><Icon name="loading" /> Cargando…</p>}
      {hayMas && !cargando && (
        <button type="button" className="tienda-btn tienda-btn-secundario" onClick={() => setOffset(offset + POR_PAGINA)}>
          Ver más pedidos
        </button>
      )}
    </div>
  );
}

export default PedidosList;
