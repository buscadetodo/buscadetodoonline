import React, { useEffect, useState } from 'react';
import productosService from '../../services/productosService';
import mensajeDeError from '../../api/mensajeDeError';
import { errorTextoConHtml } from '../../utils/validaciones';
import { formatearPrecio } from '../../utils/formato';
import { useToast } from '../../components/Toast/Toast';
import Icon from '../../components/Icon/Icon';

/**
 * Editores de la edición de un producto que van aparte del body del producto
 * (R-006, aviso 12/12):
 *  - Tramos de precio: PUT /productos/{id}/precios reemplaza la lista entera.
 *  - Variantes: una fila por opción (color y talle juntos: "Azul / M").
 * Solo existen con el producto ya creado, por eso no se muestran en el alta.
 */

const aTramo = (t) => ({
  desde_cantidad: String(t.desde_cantidad ?? t.desde ?? ''),
  precio: t.precio != null ? String(Number(t.precio)) : '',
});

/**
 * Precio por cantidad. El carrito elige el tramo con la suma de todas las
 * variantes del producto.
 * @param {{productoId: number|string, iniciales?: Array, precioBase?: number|string, unidad?: string}} props
 */
export function EditorTramos({ productoId, iniciales, precioBase, unidad }) {
  const toast = useToast();
  const [filas, setFilas] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [cambios, setCambios] = useState(false);

  useEffect(() => {
    setFilas((Array.isArray(iniciales) ? iniciales : []).map(aTramo));
    setCambios(false);
  }, [iniciales]);

  const cambiar = (n, campo, valor) => {
    setFilas((prev) => prev.map((f, i) => (i === n ? { ...f, [campo]: valor } : f)));
    setCambios(true);
    setError('');
  };
  const agregar = () => {
    const ultimo = filas[filas.length - 1];
    setFilas([...filas, { desde_cantidad: ultimo ? String(Number(ultimo.desde_cantidad) * 2 || '') : '', precio: '' }]);
    setCambios(true);
  };
  const quitar = (n) => {
    setFilas(filas.filter((_, i) => i !== n));
    setCambios(true);
    setError('');
  };

  const guardar = async () => {
    const tramos = filas
      .map((f) => ({ desde_cantidad: Math.round(Number(f.desde_cantidad)), precio: Number(f.precio) }))
      .sort((a, b) => a.desde_cantidad - b.desde_cantidad);
    if (tramos.some((t) => !(t.desde_cantidad >= 1) || !(t.precio > 0))) {
      setError('Completá en cada tramo desde cuántas unidades rige y un precio mayor a cero.');
      return;
    }
    if (new Set(tramos.map((t) => t.desde_cantidad)).size !== tramos.length) {
      setError('Hay dos tramos que arrancan en la misma cantidad.');
      return;
    }
    if (tramos.some((t, i) => i > 0 && t.precio > tramos[i - 1].precio)) {
      setError('Al comprar más, el precio tiene que bajar o mantenerse: revisá que ningún tramo sea más caro que el anterior.');
      return;
    }
    setGuardando(true);
    try {
      const guardados = await productosService.setPrecios(productoId, tramos);
      setFilas((guardados.length ? guardados : tramos).map(aTramo));
      setCambios(false);
      toast.success(tramos.length ? 'Guardamos los precios por cantidad.' : 'Quitamos los precios por cantidad.');
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudieron guardar los precios por cantidad.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="form-section">
      <h3>Precio por cantidad</h3>
      <p className="form-hint">
        Opcional. Bajá el precio cuando el cliente lleva más{unidad ? ` (se cuenta en ${unidad})` : ''}. Hasta el primer
        tramo rige el precio de la publicación{precioBase ? ` (${formatearPrecio(precioBase)})` : ''}. Si el producto tiene
        opciones, se suman las cantidades de todas.
      </p>

      {filas.length > 0 && (
        <table className="tabla-editor">
          <thead>
            <tr>
              <th scope="col">Desde (unidades)</th>
              <th scope="col">Precio por unidad</th>
              <th scope="col"><span className="solo-lectores">Quitar</span></th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f, n) => (
              // eslint-disable-next-line react/no-array-index-key
              <tr key={n}>
                <td>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    className="form-input"
                    value={f.desde_cantidad}
                    onChange={(e) => cambiar(n, 'desde_cantidad', e.target.value)}
                    aria-label={`Tramo ${n + 1}: desde cuántas unidades`}
                  />
                </td>
                <td>
                  <div className="campo-moneda">
                    <span className="campo-moneda-signo" aria-hidden="true">$</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-input"
                      value={f.precio}
                      onChange={(e) => cambiar(n, 'precio', e.target.value)}
                      aria-label={`Tramo ${n + 1}: precio`}
                    />
                  </div>
                </td>
                <td>
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => quitar(n)} aria-label={`Quitar tramo ${n + 1}`}>
                    <Icon name="delete" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {error && <div className="error-message"><Icon name="warning" /> {error}</div>}

      <div className="editor-acciones">
        <button type="button" className="btn btn-sm btn-secondary" onClick={agregar}>
          <Icon name="add" /> Agregar tramo
        </button>
        <button type="button" className="btn btn-sm btn-primary" onClick={guardar} disabled={guardando || !cambios}>
          {guardando ? <><Icon name="loading" /> Guardando…</> : <><Icon name="save" /> Guardar precios por cantidad</>}
        </button>
      </div>
    </div>
  );
}

const VARIANTE_VACIA = { tipo: '', nombre: '', sku: '', stock: '', precio: '', activo: 'y' };

const aVariante = (v) => ({
  id: v.id,
  tipo: v.tipo ?? '',
  nombre: v.nombre ?? '',
  sku: v.sku ?? '',
  stock: v.stock != null ? String(v.stock) : '',
  precio: v.precio != null ? String(Number(v.precio)) : '',
  activo: v.activo === 'n' || v.activo === false ? 'n' : 'y',
});

const bodyVariante = (v) => ({
  tipo: v.tipo.trim() || null,
  nombre: v.nombre.trim(),
  sku: v.sku.trim() || null,
  stock: Math.max(0, Math.round(Number(v.stock)) || 0),
  precio: v.precio === '' ? null : Number(v.precio),
  activo: v.activo,
});

const errorVariante = (v) => {
  if (!v.nombre.trim()) return 'Escribí el nombre de la opción (por ejemplo "Azul / M").';
  if (v.stock === '' || Number(v.stock) < 0) return 'Cargá el stock de la opción.';
  if (v.precio !== '' && !(Number(v.precio) > 0)) return 'El precio tiene que ser mayor a cero, o dejalo vacío para usar el de la publicación.';
  return errorTextoConHtml(v, { tipo: 'El tipo', nombre: 'El nombre', sku: 'El SKU' });
};

/**
 * Opciones que elige el comprador. Cada combinación es una fila.
 * @param {{productoId: number|string, iniciales?: Array, onCambio?: Function}} props
 */
export function EditorVariantes({ productoId, iniciales, onCambio }) {
  const toast = useToast();
  const [filas, setFilas] = useState([]);
  const [nueva, setNueva] = useState(VARIANTE_VACIA);
  const [ocupado, setOcupado] = useState(null); // id de la fila o 'nueva'
  const [error, setError] = useState('');

  useEffect(() => {
    setFilas((Array.isArray(iniciales) ? iniciales : []).map(aVariante));
  }, [iniciales]);

  // Con una sola fila cargada, la nueva arranca con el mismo tipo
  const tipoSugerido = filas.find((f) => f.tipo)?.tipo || '';

  const cambiar = (id, campo, valor) => {
    setFilas((prev) => prev.map((f) => (f.id === id ? { ...f, [campo]: valor, sucia: true } : f)));
    setError('');
  };

  const guardar = async (f) => {
    const problema = errorVariante(f);
    if (problema) {
      setError(problema);
      return;
    }
    setOcupado(f.id);
    try {
      await productosService.editarVariante(productoId, f.id, bodyVariante(f));
      setFilas((prev) => prev.map((x) => (x.id === f.id ? { ...x, sucia: false } : x)));
      toast.success(`Guardamos "${f.nombre.trim()}".`);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo guardar la opción.'));
    } finally {
      setOcupado(null);
    }
  };

  const borrar = async (f) => {
    setOcupado(f.id);
    try {
      await productosService.borrarVariante(productoId, f.id);
      setFilas((prev) => prev.filter((x) => x.id !== f.id));
      toast.success(`Quitamos "${f.nombre}".`);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo quitar la opción.'));
    } finally {
      setOcupado(null);
    }
  };

  const crear = async (e) => {
    e.preventDefault();
    const datos = { ...nueva, tipo: nueva.tipo || tipoSugerido };
    const problema = errorVariante(datos);
    if (problema) {
      setError(problema);
      return;
    }
    setOcupado('nueva');
    setError('');
    try {
      await productosService.crearVariante(productoId, bodyVariante(datos));
      setNueva({ ...VARIANTE_VACIA, tipo: datos.tipo });
      toast.success(`Agregamos "${datos.nombre.trim()}".`);
      onCambio?.();
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo agregar la opción.'));
    } finally {
      setOcupado(null);
    }
  };

  const campos = (v, alCambiar, prefijo) => (
    <>
      <td>
        <input className="form-input" value={v.tipo} maxLength={50} placeholder={tipoSugerido || 'color/talle'}
          onChange={(e) => alCambiar('tipo', e.target.value)} aria-label={`${prefijo}: tipo`} />
      </td>
      <td>
        <input className="form-input" value={v.nombre} maxLength={100} placeholder="Azul / M"
          onChange={(e) => alCambiar('nombre', e.target.value)} aria-label={`${prefijo}: nombre`} />
      </td>
      <td>
        <input className="form-input" type="number" min="0" step="1" value={v.stock}
          onChange={(e) => alCambiar('stock', e.target.value)} aria-label={`${prefijo}: stock`} />
      </td>
      <td>
        <input className="form-input" type="number" min="0" step="0.01" value={v.precio} placeholder="El de la publicación"
          onChange={(e) => alCambiar('precio', e.target.value)} aria-label={`${prefijo}: precio`} />
      </td>
      <td>
        <input className="form-input" value={v.sku} maxLength={50}
          onChange={(e) => alCambiar('sku', e.target.value)} aria-label={`${prefijo}: SKU`} />
      </td>
      <td>
        <label className="editor-check">
          <input type="checkbox" checked={v.activo === 'y'} onChange={(e) => alCambiar('activo', e.target.checked ? 'y' : 'n')} />
          <span className="solo-lectores">{prefijo}: </span>Visible
        </label>
      </td>
    </>
  );

  return (
    <div className="form-section">
      <h3>Opciones (talle, color, sabor…)</h3>
      <p className="form-hint">
        Opcional. Cada opción que elige el cliente es una fila con su stock. Si combina color y talle, cargá una fila por
        combinación: tipo <strong>color/talle</strong>, nombre <strong>Azul / M</strong>. Sin precio, usa el de la publicación.
        Destildá <em>Visible</em> para ocultar una opción sin borrarla.
      </p>

      <form onSubmit={crear}>
        <table className="tabla-editor tabla-variantes">
          <thead>
            <tr>
              <th scope="col">Tipo</th>
              <th scope="col">Nombre *</th>
              <th scope="col">Stock *</th>
              <th scope="col">Precio</th>
              <th scope="col">SKU</th>
              <th scope="col"><span className="solo-lectores">Visible</span></th>
              <th scope="col"><span className="solo-lectores">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.id}>
                {campos(f, (campo, valor) => cambiar(f.id, campo, valor), f.nombre || `Opción ${f.id}`)}
                <td className="editor-fila-acciones">
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => guardar(f)}
                    disabled={!f.sucia || ocupado === f.id} aria-label={`Guardar ${f.nombre}`}>
                    <Icon name={ocupado === f.id ? 'loading' : 'save'} />
                  </button>
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => borrar(f)}
                    disabled={ocupado === f.id} aria-label={`Quitar ${f.nombre}`}>
                    <Icon name="delete" />
                  </button>
                </td>
              </tr>
            ))}
            <tr className="editor-fila-nueva">
              {campos(nueva, (campo, valor) => { setNueva((v) => ({ ...v, [campo]: valor })); setError(''); }, 'Opción nueva')}
              <td className="editor-fila-acciones">
                <button type="submit" className="btn btn-sm btn-primary" disabled={ocupado === 'nueva'}>
                  {ocupado === 'nueva' ? <Icon name="loading" /> : <><Icon name="add" /> Agregar</>}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </form>

      {error && <div className="error-message"><Icon name="warning" /> {error}</div>}
    </div>
  );
}
