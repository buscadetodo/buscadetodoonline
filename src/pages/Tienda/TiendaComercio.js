import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import mayoristasService from '../../services/mayoristasService';
import minoristasService from '../../services/minoristasService';
import { useMisComercios } from '../../hooks';
import { useRubrosPublicos } from '../../hooks/useRubrosPublicos';
import { abiertoAhora, cargarCatalogosAtencion, textoDias, textoHorario } from '../../utils/atencion';
import { formatearPrecio } from '../../utils/formato';
import { compartirLink } from '../../utils/compartir';
import Icon from '../../components/Icon/Icon';
import Modal from '../../components/Modal/Modal';
import { useToast } from '../../components/Toast/Toast';
import TiendaLayout from '../../components/Tienda/TiendaLayout';
import RepetirPedido from '../../components/Tienda/RepetirPedido';
import { ListadoProductos } from '../Buscar/Buscar';
import mensajeDeError from '../../api/mensajeDeError';
import ContactoComercio from '../../components/Tienda/ContactoComercio';
import { FEATURE_CONTACTO_UBICACION, FEATURE_RESENAS } from '../../config/features';
import { Estrellas } from '../../components/Resenas/Estrellas';
import ListaResenas from '../../components/Resenas/ListaResenas';
import ModalDenuncia from '../../components/Resenas/ModalDenuncia';
import './TiendaComercio.css';

const TIPOS = {
  mayorista: { servicio: mayoristasService, etiqueta: 'Mayorista', icono: 'mayorista', editar: '/mayoristas' },
  minorista: { servicio: minoristasService, etiqueta: 'Minorista', icono: 'minorista', editar: '/minoristas' },
};

/** "Distribuidora Mayor" → "DM" */
const iniciales = (nombre) =>
  String(nombre || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

/**
 * Tienda de un comercio (/tienda/mayorista/3, /tienda/minorista/2), pública.
 *
 * Como la página de un vendedor en un marketplace: cabecera con el nombre, el
 * rubro y las condiciones de venta (pedido mínimo, retiro, horario y días), y
 * debajo sus productos con buscador y filtros propios.
 */
function TiendaComercio() {
  const { tipo, id } = useParams();
  const config = TIPOS[tipo];
  const { nombreRubro } = useRubrosPublicos();
  const { mayoristas, minoristas, isAdmin } = useMisComercios();

  const [comercio, setComercio] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [catalogos, setCatalogos] = useState(null);
  const [linkManual, setLinkManual] = useState(''); // si el navegador no deja compartir ni copiar
  const [denunciar, setDenunciar] = useState(false);
  const toast = useToast();
  const cargarZonas = useCallback(() => config.servicio.getZonas(id), [config, id]);

  useEffect(() => {
    if (!config) return undefined;
    let vigente = true;
    setCargando(true);
    setError('');
    config.servicio
      .getById(id)
      .then((resp) => {
        const datos = resp?.data ?? resp;
        if (!vigente) return;
        if (datos?.id) setComercio(datos);
        else setError('No encontramos este comercio.');
      })
      .catch((err) => {
        if (!vigente) return;
        setError(
          err?.response?.status === 404
            ? 'No encontramos este comercio. Puede que ya no esté publicado.'
            : mensajeDeError(err, 'No pudimos cargar el comercio.')
        );
      })
      .finally(() => vigente && setCargando(false));
    cargarCatalogosAtencion().then((c) => vigente && setCatalogos(c));
    return () => {
      vigente = false;
    };
  }, [config, id]);

  if (!config) return <Navigate to="/buscar" replace />;

  const propios = tipo === 'mayorista' ? mayoristas : minoristas;
  const puedeEditar = isAdmin || (propios || []).some((c) => String(c.id) === String(id));

  if (cargando) {
    return (
      <TiendaLayout>
        <div className="tienda-cabecera tienda-cabecera-cargando" aria-busy="true" aria-label="Cargando comercio">
          <div className="tienda-portada" />
          <div className="tienda-cabecera-cuerpo">
            <span className="esqueleto esqueleto-linea" style={{ width: '40%', height: '1.4rem' }} />
            <span className="esqueleto esqueleto-linea" style={{ width: '25%' }} />
          </div>
        </div>
      </TiendaLayout>
    );
  }

  if (error || !comercio) {
    return (
      <TiendaLayout>
        <div className="tienda-error" role="alert">
          <Icon name="warning" />
          <h1>{error || 'No encontramos este comercio.'}</h1>
          <Link to="/buscar" className="tienda-btn tienda-btn-primario">Ver todos los productos</Link>
        </div>
      </TiendaLayout>
    );
  }

  const rubro = nombreRubro(comercio.rubro_id);
  const minimo = Number(comercio.pedido_minimo) || 0;
  const horario = textoHorario(comercio, catalogos);
  const dias = textoDias(comercio, catalogos);
  // Se calcula al dibujar: alcanza con la hora de cuando se abrió la tienda
  const abierto = abiertoAhora(comercio, catalogos);
  const retiro = comercio.retiro_en_local === 'y';

  const compartir = async () => {
    const url = `${window.location.origin}/tienda/${tipo}/${comercio.id}`;
    const resultado = await compartirLink({
      titulo: comercio.razon_social,
      texto: puedeEditar
        ? `Mirá mis productos en Buscádetodo: ${comercio.razon_social}`
        : `Mirá los productos de ${comercio.razon_social} en Buscádetodo`,
      url,
    });
    if (resultado === 'copiado') toast.success('Copiamos el link de la tienda. Pegalo donde quieras compartirlo.');
    else if (resultado === 'fallo') setLinkManual(url);
  };

  const datos = [
    { icono: 'money', titulo: 'Pedido mínimo', valor: minimo > 0 ? formatearPrecio(minimo) : 'Sin mínimo' },
    { icono: 'local', titulo: 'Retiro en el local', valor: retiro ? 'Sí' : 'No' },
    horario && {
      icono: 'clock',
      titulo: 'Horario',
      valor: horario,
      extra: abierto !== null && (
        <span className={`tienda-abierto ${abierto ? 'si' : 'no'}`}>{abierto ? 'Abierto ahora' : 'Cerrado'}</span>
      ),
    },
    dias && { icono: 'calendar', titulo: 'Días de atención', valor: dias },
  ].filter(Boolean);

  return (
    <TiendaLayout>
      <section className="tienda-cabecera" aria-labelledby="tienda-nombre">
        <div className="tienda-portada" aria-hidden="true" />
        <div className="tienda-cabecera-cuerpo">
          <span className="tienda-avatar" aria-hidden="true">
            {comercio.logo_url ? <img src={comercio.logo_url} alt="" /> : iniciales(comercio.razon_social)}
          </span>
          <div className="tienda-identidad">
            <h1 id="tienda-nombre">{comercio.razon_social}</h1>
            <p>
              <span className="tienda-tipo"><Icon name={config.icono} /> {config.etiqueta}</span>
              {rubro && <span className="tienda-rubro">{rubro}</span>}
            </p>
            {FEATURE_RESENAS && (
              <a href="#resenas" className="tienda-puntaje">
                <Estrellas puntaje={comercio.puntaje_promedio} cantidad={comercio.cantidad_resenas ?? 0} chico />
              </a>
            )}
          </div>
          <div className="tienda-acciones">
            <button type="button" className="tienda-btn tienda-btn-secundario" onClick={compartir}>
              <Icon name="share" /> Compartir
              {puedeEditar && <span className="tienda-compartir-extra">&nbsp;mi tienda</span>}
            </button>
            {puedeEditar && (
              <Link to={`${config.editar}/${comercio.id}/editar`} className="tienda-btn tienda-btn-secundario">
                <Icon name="edit" /> Editar datos
              </Link>
            )}
          </div>
        </div>

        <ul className="tienda-datos">
          {datos.map((d) => (
            <li key={d.titulo}>
              <Icon name={d.icono} />
              <span>
                <small>{d.titulo}</small>
                <strong>{d.valor}</strong>
                {d.extra}
              </span>
            </li>
          ))}
        </ul>

        {comercio.descripcion && <p className="tienda-descripcion">{comercio.descripcion}</p>}

        {FEATURE_CONTACTO_UBICACION && <ContactoComercio comercio={comercio} cargarZonas={cargarZonas} />}
      </section>

      <RepetirPedido key={`${tipo}:${comercio.id}`} comercio={`${tipo}:${comercio.id}`} nombre={comercio.razon_social} />

      <div className="tienda-productos">
        <ListadoProductos comercioFijo={`${tipo}:${comercio.id}`} titulo={`Productos de ${comercio.razon_social}`} />
      </div>

      {FEATURE_RESENAS && (
        <div className="tienda-resenas" id="resenas">
          <ListaResenas
            tipo={tipo}
            id={comercio.id}
            titulo="Lo que dicen sus clientes"
            tituloId="tienda-resenas-titulo"
            promedio={comercio.puntaje_promedio}
            cantidad={comercio.cantidad_resenas ?? 0}
          />
          {!puedeEditar && (
            <button type="button" className="link-suave tienda-denunciar" onClick={() => setDenunciar(true)}>
              <Icon name="denunciar" /> Denunciar este comercio
            </button>
          )}
        </div>
      )}

      {denunciar && <ModalDenuncia tipo={tipo} id={comercio.id} onClose={() => setDenunciar(false)} />}

      {linkManual && (
        <Modal
          onClose={() => setLinkManual('')}
          titleId="link-manual-titulo"
          overlayClassName="tienda-modal-fondo"
          className="tienda-modal tienda-modal-izq"
        >
          <h2 id="link-manual-titulo">Link de {comercio.razon_social}</h2>
          <p>Tu navegador no nos dejó copiarlo solo. Seleccioná el link y copialo.</p>
          <input
            className="tienda-link-manual"
            value={linkManual}
            readOnly
            aria-label="Link de la tienda"
            onFocus={(e) => e.target.select()}
          />
          <div className="tienda-modal-acciones">
            <button type="button" className="tienda-btn tienda-btn-secundario" onClick={() => setLinkManual('')}>
              Cerrar
            </button>
          </div>
        </Modal>
      )}
    </TiendaLayout>
  );
}

export default TiendaComercio;
