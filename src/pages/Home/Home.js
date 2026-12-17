import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { usePerfilActivo } from '../../context/PerfilContext';
import { useCatalogoComercios } from '../../hooks';
import productosService from '../../services/productosService';
import { FEATURE_CONTACTO_UBICACION, FEATURE_PRODUCTOS } from '../../config/features';
import useZonaVisitante from '../../hooks/useZonaVisitante';
import { leerUbicacion } from '../../utils/ubicacion';
import Icon from '../../components/Icon/Icon';
import TiendaLayout from '../../components/Tienda/TiendaLayout';
import TarjetaProducto, { TarjetaProductoEsqueleto } from '../../components/Tienda/TarjetaProducto';
import FichaSegunSesion from '../../components/Tienda/FichaSegunSesion';
import VistosRecientemente from '../../components/Tienda/VistosRecientemente';
import CarruselBanners from '../../components/CarruselBanners/CarruselBanners';
import AccesosRapidos from '../../components/AccesosRapidos/AccesosRapidos';
import { useBanners } from '../../hooks/useBanners';
import './Home.css';

// Primera página del catálogo: se guarda en el navegador para mostrarla al
// instante en la próxima visita y se actualiza por detrás. Se guarda junto con
// el partido elegido: si el visitante cambia de zona, no se usa.
const CANTIDAD = 12;
const CLAVE_CATALOGO = 'buscadetodo-catalogo-publico';
const VIGENCIA_CATALOGO_MS = 24 * 60 * 60 * 1000; // un día

/**
 * Partido por el que se filtra la home ('' = todo el país). Desde el 15/12 la
 * home muestra todo el país, igual que /buscar: el comprador tiene que poder
 * comparar comercios de cualquier partido. Se deja la constante para volver a
 * filtrar si hiciera falta.
 */
const FILTRAR_HOME_POR_ZONA = false;
const partidoDe = (zona) =>
  FILTRAR_HOME_POR_ZONA && FEATURE_CONTACTO_UBICACION && zona?.partido_id ? String(zona.partido_id) : '';

function leerCatalogoGuardado() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_CATALOGO));
    if (!guardado || !Array.isArray(guardado.productos) || guardado.productos.length === 0) return null;
    if (Date.now() - guardado.guardado > VIGENCIA_CATALOGO_MS) return null;
    if ((guardado.partido || '') !== partidoDe(leerUbicacion())) return null;
    return { productos: guardado.productos, todasLasZonas: Boolean(guardado.todasLasZonas) };
  } catch {
    return null;
  }
}

function guardarCatalogo(productos, partido, todasLasZonas) {
  try {
    if (productos?.length) {
      localStorage.setItem(CLAVE_CATALOGO, JSON.stringify({ productos, partido, todasLasZonas, guardado: Date.now() }));
    }
    else localStorage.removeItem(CLAVE_CATALOGO);
  } catch {
    // sin almacenamiento: no pasa nada
  }
}

const PASOS = [
  { icon: 'search', titulo: 'Buscá sin registrarte', texto: 'Recorré productos por mayor con precio y stock actualizados.' },
  { icon: 'cart', titulo: 'Armá tu carrito', texto: 'Elegí cantidades con el + y el −. Te pedimos cuenta recién ahí.' },
  { icon: 'mayorista', titulo: 'Comprale al comercio', texto: 'Cada comercio tiene su pedido mínimo y opción de retiro en el local.' },
];

// Franja final, al estilo "pago / envío / seguridad" de los marketplaces,
// contada como funciona Buscádetodo hoy: no se cobra en el sitio (el pago se
// arregla con cada comercio), no hay envío propio (retiro o flete) y cada
// comercio responde por lo que publica (Términos). Cuando la API tenga
// pedidos y pagos, el primer bloque se actualiza.
const COMO_COMPRAR = [
  {
    icon: 'money',
    titulo: 'Pagale directo al comercio',
    texto: 'Acordás cómo pagar con cada comercio cuando le mandás tu pedido. Buscádetodo no cobra ni retiene tu plata.',
    enlace: 'Cómo comprar',
    ancla: '#como-funciona',
  },
  {
    icon: 'transportista',
    titulo: 'Retirá o coordiná el flete',
    texto: 'Muchos comercios te dejan retirar en el local. Si no, coordinás la entrega con el comercio o con un transportista.',
    enlace: 'Ver comercios',
    link: '/buscar',
  },
  {
    icon: 'proteccion',
    titulo: 'Todo claro antes de pedir',
    texto: 'Precio, stock y pedido mínimo de cada comercio a la vista. Cada comercio responde por lo que publica.',
    enlace: 'Términos y condiciones',
    link: '/terminos',
  },
];

/**
 * Home pública, con estructura de marketplace: encabezado con buscador (en
 * TiendaLayout), carrusel de banners a todo el ancho (o el banner fijo si no
 * hay ninguno activo), tarjetas de accesos y los últimos productos (los rubros
 * están en el encabezado, debajo del buscador). Con
 * sesión, "/" lleva al panel del usuario.
 */
function Home() {
  const { isAuthenticated } = useAuth();
  const { panelUrl, loading: cargandoPerfiles } = usePerfilActivo();
  const { nombreDe } = useCatalogoComercios();
  const { banners, cargando: cargandoBanners } = useBanners();

  // Zona del visitante (R-005): la home muestra lo que llega a su partido, igual
  // que /buscar. Si en su zona no hay nada, se muestra todo el país con un aviso.
  const zona = useZonaVisitante();
  const partido = partidoDe(zona);
  const [guardados] = useState(leerCatalogoGuardado);
  const [productos, setProductos] = useState(guardados?.productos || []);
  const [todasLasZonas, setTodasLasZonas] = useState(Boolean(guardados?.todasLasZonas));
  const [cargando, setCargando] = useState(!guardados);
  const [disponible, setDisponible] = useState(true);
  const [abierto, setAbierto] = useState(null);

  useEffect(() => {
    if (isAuthenticated || !FEATURE_PRODUCTOS) return undefined;
    let vigente = true;
    const zonaActual = leerUbicacion();
    const pedirTodo = () => productosService.getAll({ limit: CANTIDAD }).then((r) => ({ resp: r, todas: true }));
    const pedir = () =>
      partido
        ? productosService
            .getAll({ limit: CANTIDAD, provincia_id: zonaActual?.provincia_id, partido_id: partido })
            .then((r) => {
              const lista = r?.data ?? r;
              return Array.isArray(lista) && lista.length > 0 ? { resp: r, todas: false } : pedirTodo();
            })
        : pedirTodo();
    pedir()
      // un corte momentáneo no debe ocultar el catálogo: se reintenta una vez
      .catch((err) => {
        const estado = err?.response?.status;
        if (estado === 401 || estado === 403) throw err;
        return new Promise((r) => setTimeout(r, 1500)).then(pedir);
      })
      .then(({ resp, todas }) => {
        if (!vigente) return;
        const lista = resp?.data ?? resp;
        const datos = Array.isArray(lista) ? lista.slice(0, CANTIDAD) : [];
        setProductos(datos);
        setTodasLasZonas(Boolean(partido) && todas);
        guardarCatalogo(datos, partido, Boolean(partido) && todas);
      })
      .catch(() => {
        if (!vigente) return;
        // Si había copia guardada se deja en pantalla; si no, se oculta la sección
        if (!guardados) setDisponible(false);
      })
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [isAuthenticated, guardados, partido]);

  if (isAuthenticated) {
    if (cargandoPerfiles) {
      return (
        <div className="loading" role="status">
          <Icon name="loading" /> Cargando...
        </div>
      );
    }
    return <Navigate to={panelUrl} replace />;
  }

  // Carrusel a todo el ancho (o su lugar reservado mientras llega la primera
  // vez). Sin banners activos, queda el banner fijo dentro del contenido.
  const hayPortada = cargandoBanners || banners.length > 0;
  const portada = !hayPortada ? null : cargandoBanners ? (
    <div className="carrusel carrusel-completo carrusel-esqueleto" aria-hidden="true" />
  ) : (
    <CarruselBanners banners={banners} completo />
  );

  return (
    <TiendaLayout portada={portada}>
      {hayPortada ? (
        <h1 className="solo-lectores">Buscádetodo: comprá por mayor a comercios de tu zona</h1>
      ) : (
        <section className="home-banner" aria-labelledby="home-banner-titulo">
          <div className="home-banner-texto">
            <h1 id="home-banner-titulo">Comprá por mayor a comercios de tu zona</h1>
            <p>Mayoristas y minoristas con precio y stock al día. Mirá todo sin registrarte.</p>
          </div>
          <div className="home-banner-acciones">
            <Link to="/buscar" className="home-banner-btn">Ver productos</Link>
            <Link to="/registro/mayorista" className="home-banner-btn home-banner-btn-sec">Quiero vender</Link>
          </div>
        </section>
      )}

      <AccesosRapidos sobreBanner={hayPortada} />

      {FEATURE_PRODUCTOS && (
        <VistosRecientemente onAbrir={setAbierto} className="home-seccion" claseTitulo="home-seccion-titulo" />
      )}

      {FEATURE_PRODUCTOS && disponible && (
        <section className="home-seccion home-seccion-blanca" aria-labelledby="home-productos-titulo">
          <div className="home-seccion-cabecera">
            <h2 id="home-productos-titulo" className="home-seccion-titulo">
              {partido && !todasLasZonas ? `Productos que llegan a ${zona.texto}` : 'Últimos productos publicados'}
            </h2>
            <Link to={partido && !todasLasZonas ? '/buscar?zona=mia' : '/buscar'} className="home-ver-todos">Ver todos</Link>
          </div>
          {partido && todasLasZonas && !cargando && productos.length > 0 && (
            <p className="home-aviso-zona">
              <Icon name="location" /> Todavía no hay comercios que lleguen a <strong>{zona.texto}</strong>. Te mostramos los de todas las zonas.
            </p>
          )}
          {cargando ? (
            <div className="grilla-productos" aria-busy="true" aria-label="Cargando productos">
              {Array.from({ length: 6 }, (_, i) => <TarjetaProductoEsqueleto key={i} />)}
            </div>
          ) : productos.length === 0 ? (
            <p className="home-vacio">Todavía no hay productos publicados. ¡Sé el primero en vender!</p>
          ) : (
            <div className="grilla-productos">
              {productos.map((p) => (
                <TarjetaProducto key={p.id} producto={p} comercio={nombreDe(p)} onAbrir={setAbierto} />
              ))}
            </div>
          )}
        </section>
      )}

      <section id="como-funciona" className="home-seccion" aria-labelledby="home-como-titulo">
        <h2 id="home-como-titulo" className="home-seccion-titulo">Cómo funciona</h2>
        <ol className="home-pasos">
          {PASOS.map((paso, i) => (
            <li key={paso.titulo} className="home-paso">
              <span className="home-paso-icono" aria-hidden="true"><Icon name={paso.icon} /></span>
              <div>
                <h3><span className="solo-lectores">Paso {i + 1}: </span>{paso.titulo}</h3>
                <p>{paso.texto}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="home-vender" aria-labelledby="home-vender-titulo">
        <div>
          <h2 id="home-vender-titulo">¿Tenés un comercio o una distribuidora?</h2>
          <p>Publicá tu catálogo gratis, definí tu pedido mínimo y llegá a compradores de tu zona.</p>
        </div>
        <div className="home-vender-acciones">
          <Link to="/registro/mayorista" className="home-banner-btn">
            <Icon name="mayorista" /> Registrar mi comercio
          </Link>
          <Link to="/registro/transportista" className="home-banner-btn home-banner-btn-sec">
            <Icon name="transportista" /> Soy transportista
          </Link>
        </div>
      </section>

      <section className="home-comprar" aria-labelledby="home-comprar-titulo">
        <h2 id="home-comprar-titulo" className="solo-lectores">Cómo se compra en Buscádetodo</h2>
        <ul className="home-comprar-lista">
          {COMO_COMPRAR.map((b) => (
            <li key={b.titulo} className="home-comprar-item">
              <span className="home-comprar-icono" aria-hidden="true"><Icon name={b.icon} /></span>
              <h3>{b.titulo}</h3>
              <p>{b.texto}</p>
              {b.ancla ? (
                <a href={b.ancla} className="home-comprar-enlace">{b.enlace}</a>
              ) : (
                <Link to={b.link} className="home-comprar-enlace">{b.enlace}</Link>
              )}
            </li>
          ))}
        </ul>
      </section>

      {abierto && <FichaSegunSesion producto={abierto} onClose={() => setAbierto(null)} />}
    </TiendaLayout>
  );
}

export default Home;
