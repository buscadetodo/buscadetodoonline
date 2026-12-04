import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useRubros, useMisComercios } from '../../hooks';
import { useToast } from '../../components/Toast/Toast';
import productosService, { buildProductoPayload } from '../../services/productosService';
import mensajeDeError from '../../api/mensajeDeError';
import { errorTextoConHtml } from '../../utils/validaciones';
import Icon from '../../components/Icon/Icon';
import SubirImagen from '../../components/SubirImagen/SubirImagen';
import GaleriaProducto from '../../components/SubirImagen/GaleriaProducto';
import { FEATURE_IMAGENES } from '../../config/features';
import TarjetaProducto from '../../components/Tienda/TarjetaProducto';
import '../../components/Tienda/Tienda.css';
import '../Forms/Forms.css';
import './Productos.css';

/**
 * Traduce los errores propios del recurso Producto a algo entendible.
 * La API distingue dos casos que conviene no mostrar como "error genérico":
 *  403 → el comercio elegido no es del usuario del token
 *  404 → el comercio no existe
 * El resto (422 de validación incluido) lo resuelve el helper compartido.
 */
const mensajeDeErrorProducto = (err) => {
  const status = err.response?.status;
  const data = err.response?.data;

  if (status === 403) {
    return data?.error || 'No tenés permiso para publicar productos en ese comercio.';
  }
  if (status === 404) {
    return data?.error || 'El comercio seleccionado no existe.';
  }

  return mensajeDeError(err, 'Error al guardar el producto');
};

function ProductoForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const isEdit = Boolean(id);
  const toast = useToast();

  const { rubros, fetchRubros } = useRubros();
  const {
    opciones: comercios,
    loading: loadingComercios,
  } = useMisComercios();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [formData, setFormData] = useState({
    // oferente_tipo + oferente_id se traducen a mayorista_id | minorista_id al enviar
    oferente_tipo: 'mayorista',
    oferente_id: '',
    sku: '',
    nombre: '',
    descripcion: '',
    precio: '',
    stock: '',
    rubro_id: '',
    imagen_url: '',
  });

  useEffect(() => {
    fetchRubros();

    if (isEdit) {
      loadProducto();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Si el usuario tiene un solo comercio, preseleccionarlo (caso más común).
  useEffect(() => {
    if (isEdit || formData.oferente_id || comercios.length !== 1) return;
    const unico = comercios[0];
    setFormData((prev) => ({
      ...prev,
      oferente_tipo: unico.tipo,
      oferente_id: String(unico.id),
      // El rubro arranca con el del comercio; se puede cambiar.
      rubro_id: prev.rubro_id || (unico.rubro_id != null ? String(unico.rubro_id) : ''),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comercios, isEdit]);

  const loadProducto = async () => {
    try {
      setLoading(true);
      const response = await productosService.getById(id);
      const p = response?.data ?? response;

      // La API guarda el oferente en una de las dos columnas: se deduce cuál.
      const esMayorista = p.mayorista_id != null;

      setFormData({
        oferente_tipo: esMayorista ? 'mayorista' : 'minorista',
        oferente_id: String(esMayorista ? p.mayorista_id : p.minorista_id ?? ''),
        sku: p.sku ?? '',
        nombre: p.nombre ?? '',
        descripcion: p.descripcion ?? '',
        precio: p.precio ?? '',
        stock: p.stock ?? '',
        rubro_id: p.rubro_id ?? '',
        imagen_url: p.imagen_url ?? '',
      });
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudieron cargar los datos del producto.'));
      toast.error(mensajeDeError(err, 'No se pudo cargar el producto.'));
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  // El select de comercio codifica tipo e id juntos ("mayorista:3").
  const handleComercioChange = (e) => {
    const [tipo, comercioId] = e.target.value.split(':');
    const comercio = comercios.find((c) => c.tipo === tipo && String(c.id) === comercioId);
    setFormData({
      ...formData,
      oferente_tipo: tipo || 'mayorista',
      oferente_id: comercioId || '',
      // En un alta, el rubro sigue al del comercio si todavía no se eligió otro
      rubro_id:
        !isEdit && !formData.rubro_id && comercio?.rubro_id != null
          ? String(comercio.rubro_id)
          : formData.rubro_id,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!formData.oferente_id) {
      const msg = 'Seleccioná el comercio que ofrece el producto.';
      setError(msg);
      toast.error(msg);
      return;
    }

    const errorHtml = errorTextoConHtml(formData, {
      nombre: 'El nombre',
      sku: 'El SKU',
      descripcion: 'La descripción',
    });
    if (errorHtml) {
      setError(errorHtml);
      toast.error(errorHtml);
      return;
    }

    try {
      setLoading(true);
      const payload = buildProductoPayload(formData);

      if (isEdit) {
        await productosService.update(id, payload);
        toast.success('Producto actualizado correctamente');
      } else {
        await productosService.create(payload);
        toast.success('Producto creado correctamente');
      }

      navigate('/productos');
    } catch (err) {
      const errorMessage = mensajeDeErrorProducto(err);
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (loading && isEdit) {
    return <div className="loading"><Icon name="loading" /> Cargando...</div>;
  }

  // Vista previa: cómo se va a ver la tarjeta en la tienda mientras se completa
  const comercioElegido = comercios.find(
    (c) => c.tipo === formData.oferente_tipo && String(c.id) === String(formData.oferente_id)
  );
  const vistaPrevia = {
    id: 'vista-previa',
    nombre: formData.nombre.trim() || 'Nombre del producto',
    precio: formData.precio === '' ? 0 : formData.precio,
    stock: formData.stock === '' ? 0 : formData.stock,
    imagen_url: formData.imagen_url.trim(),
  };
  // Qué le falta a la publicación para venderse mejor
  const consejos = [
    { ok: formData.nombre.trim().length >= 10, texto: 'Nombre claro, con marca y presentación (ej.: "Aceite de girasol 1,5 L x 12")' },
    { ok: Boolean(formData.imagen_url.trim()), texto: 'Una foto del producto' },
    { ok: formData.descripcion.trim().length >= 30, texto: 'Descripción con detalles (medidas, sabores, unidades por bulto)' },
    { ok: Number(formData.precio) > 0, texto: 'Precio' },
    { ok: Number(formData.stock) > 0, texto: 'Stock disponible' },
  ];
  const completos = consejos.filter((c) => c.ok).length;

  const valorComercio = formData.oferente_id
    ? `${formData.oferente_tipo}:${formData.oferente_id}`
    : '';

  // Sin comercios no se puede crear nada: la API rechazaría el alta.
  const sinComercios = !loadingComercios && comercios.length === 0;

  return (
    <div className="form-page">
      <div className="form-header">
        <h1>{isEdit ? <><Icon name="edit" /> Editar publicación</> : <><Icon name="add" /> Publicar producto</>}</h1>
        <button onClick={() => navigate('/productos')} className="btn btn-secondary">
          ← Volver
        </button>
      </div>

      <div className="publicar-columnas">
      <div className="form-container">
        {error && <div className="error-message"><Icon name="error" /> {error}</div>}

        {sinComercios && (
          <div className="error-message">
            <Icon name="warning" /> Tu usuario no tiene una <strong>ficha comercial</strong> de mayorista ni
            de minorista. Ojo: tener el <em>perfil</em> de mayorista no es lo mismo que
            tener el comercio dado de alta (razón social, CUIT, rubro y horarios) — y la
            API pide el comercio para poder publicar productos.
            <div style={{ marginTop: '0.75rem' }}>
              <Link to="/agregar-perfil" className="btn btn-sm btn-secondary">
                Dar de alta mi comercio
              </Link>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="entity-form">
          <div className="form-section">
            <h3>Información Básica</h3>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="oferente">Comercio *</label>
                <select
                  id="oferente"
                  name="oferente"
                  value={valorComercio}
                  onChange={handleComercioChange}
                  required
                  disabled={loadingComercios || sinComercios}
                  className="form-input"
                >
                  <option value="">
                    {loadingComercios ? 'Cargando comercios...' : 'Selecciona un comercio'}
                  </option>
                  {comercios.map((c) => (
                    <option key={`${c.tipo}:${c.id}`} value={`${c.tipo}:${c.id}`}>
                      {c.label} ({c.tipo === 'mayorista' ? 'Mayorista' : 'Minorista'})
                    </option>
                  ))}
                </select>
                <small className="form-hint">
                  Solo aparecen los comercios asociados a tu usuario.
                </small>
              </div>

              <div className="form-group">
                <label htmlFor="rubro_id">Rubro *</label>
                <select
                  id="rubro_id"
                  name="rubro_id"
                  value={formData.rubro_id}
                  onChange={handleChange}
                  required
                  className="form-input"
                >
                  <option value="">Selecciona un rubro</option>
                  {rubros &&
                    rubros.map((rubro) => (
                      <option key={rubro.id} value={rubro.id}>
                        {rubro.rubro}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="nombre">Nombre del Producto *</label>
                <input
                  id="nombre"
                  name="nombre"
                  type="text"
                  value={formData.nombre}
                  onChange={handleChange}
                  required
                  className="form-input"
                  placeholder="Ej.: Aceite de girasol 1,5 L"
                />
              </div>

              <div className="form-group">
                <label htmlFor="sku">SKU / Código *</label>
                <input
                  id="sku"
                  name="sku"
                  type="text"
                  value={formData.sku}
                  onChange={handleChange}
                  required
                  className="form-input"
                  placeholder="Ej.: ACE-001"
                />
                <small className="form-hint">
                  Código interno del producto en tu comercio.
                </small>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="descripcion">Descripción</label>
              <textarea
                id="descripcion"
                name="descripcion"
                value={formData.descripcion}
                onChange={handleChange}
                className="form-input"
                rows="4"
                placeholder="Descripción detallada del producto..."
              />
            </div>
          </div>

          <div className="form-section">
            <h3>Precio y Stock</h3>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="precio">Precio *</label>
                <div className="campo-moneda">
                  <span className="campo-moneda-signo" aria-hidden="true">$</span>
                  <input
                    id="precio"
                    name="precio"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.precio}
                    onChange={handleChange}
                    required
                    className="form-input"
                    placeholder="Ej.: 4500"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="stock">Stock Disponible *</label>
                <input
                  id="stock"
                  name="stock"
                  type="number"
                  min="0"
                  value={formData.stock}
                  onChange={handleChange}
                  required
                  className="form-input"
                  placeholder="Ej.: 100"
                />
              </div>
            </div>
          </div>

          <div className="form-section">
            <h3>Imagen</h3>

            <SubirImagen
              id="imagen_url"
              etiqueta="Foto principal"
              value={formData.imagen_url}
              onChange={(url) => setFormData((prev) => ({ ...prev, imagen_url: url }))}
              onSubiendo={setSubiendoFoto}
              ayuda="Opcional. JPG, PNG o WEBP de hasta 2 MB. Es la que se ve en el listado."
            />

            {FEATURE_IMAGENES && (
              isEdit ? (
                <div className="form-group">
                  <span className="subir-imagen-etiqueta">Más fotos</span>
                  <GaleriaProducto productoId={id} />
                </div>
              ) : (
                <small className="form-hint">Después de publicarlo vas a poder sumar hasta 10 fotos más.</small>
              )
            )}

          </div>

          <div className="form-actions">
            <button
              type="button"
              onClick={() => navigate('/productos')}
              className="btn btn-secondary"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || sinComercios || subiendoFoto}
              className="btn btn-primary"
            >
              {loading ? <><Icon name="loading" /> Guardando...</> : isEdit ? <><Icon name="save" /> Guardar cambios</> : <><Icon name="add" /> Publicar</>}
            </button>
          </div>
        </form>
      </div>

      <aside className="publicar-preview" aria-label="Vista previa">
        <h2>Así se va a ver en la tienda</h2>
        <TarjetaProducto producto={vistaPrevia} comercio={comercioElegido?.label} />
        <div className="publicar-calidad">
          <h3>Tu publicación: {completos} de {consejos.length}</h3>
          <div className="publicar-calidad-barra" aria-hidden="true">
            <span style={{ width: `${(completos / consejos.length) * 100}%` }} />
          </div>
          <ul>
            {consejos.map((c) => (
              <li key={c.texto} className={c.ok ? 'ok' : ''}>
                <Icon name={c.ok ? 'success' : 'add'} />
                <span>
                  <span className="solo-lectores">{c.ok ? 'Listo: ' : 'Falta: '}</span>
                  {c.texto}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
      </div>
    </div>
  );
}

export default ProductoForm;
