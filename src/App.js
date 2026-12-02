import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import './App.css';

// Toast Provider
import { ToastProvider } from './components/Toast/Toast';

// Context
import { AuthProvider } from './context/AuthContext';
import { PerfilProvider } from './context/PerfilContext';
import { CarritoProvider } from './context/CarritoContext';

// Config
import {
  FEATURE_CONTACTO_UBICACION,
  FEATURE_CUENTA_EMAIL,
  FEATURE_FLETES,
  FEATURE_PEDIDOS,
  FEATURE_PRODUCTOS,
  FEATURE_RESENAS,
} from './config/features';

// Layout
import Layout from './components/Layout/Layout';
import PrivateRoute from './components/PrivateRoute';
import TituloPorRuta from './components/TituloPorRuta';

// Public Pages
import Home from './pages/Home/Home';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';

// Auth Mejorada
import RegisterUniversal from './pages/Auth/RegisterUniversal';
import SeleccionTipoCuenta from './pages/Auth/SeleccionTipoCuenta';
import RegisterDinamico from './pages/Auth/RegisterDinamico';

// Cuenta: verificación de email y recupero de contraseña (detrás del flag)
import OlvideContrasena from './pages/Auth/OlvideContrasena';
import RestablecerContrasena from './pages/Auth/RestablecerContrasena';
import VerificarEmail from './pages/Auth/VerificarEmail';

// Dashboard
import Dashboard from './pages/Dashboard/Dashboard';

// Dashboards Específicos
import MayoristaDashboard from './pages/Dashboards/MayoristaDashboard';
import MinoristaDashboard from './pages/Dashboards/MinoristaDashboard';
import CompradorHome from './pages/Dashboards/CompradorHome';
import TransportistaDashboard from './pages/Dashboards/TransportistaDashboard';

// Mayoristas
import MayoristasList from './pages/Mayoristas/MayoristasList';
import MayoristaForm from './pages/Mayoristas/MayoristaForm';

// Minoristas
import MinoristasList from './pages/Minoristas/MinoristasList';
import MinoristaForm from './pages/Minoristas/MinoristaForm';

// Transportistas
import TransportistasList from './pages/Transportistas/TransportistasList';
import TransportistaForm from './pages/Transportistas/TransportistaForm';

// Compradores
import CompradoresList from './pages/Compradores/CompradoresList';
import CompradorForm from './pages/Compradores/CompradorForm';

// Productos
import ProductoForm from './pages/Productos/ProductoForm';

// Admin
import RubrosList from './pages/Admin/RubrosList';
import BannersAdmin from './pages/Admin/BannersAdmin';
import UsuariosList from './pages/Admin/UsuariosList';
import DenunciasList from './pages/Admin/DenunciasList';

// Perfil
import Perfil from './pages/Perfil/Perfil';
import AgregarPerfil from './pages/Perfil/AgregarPerfil';

// Legales
import { Privacidad, Terminos } from './pages/Legal/Legal';

// Tienda
import Buscar from './pages/Buscar/Buscar';
import TiendaLayout from './components/Tienda/TiendaLayout';
import ProductosInicio from './pages/Productos/ProductosInicio';
import TiendaComercio from './pages/Tienda/TiendaComercio';
import Carrito from './pages/Carrito/Carrito';
import CarritoApi from './pages/Carrito/CarritoApi';
import { RedirigirATienda } from './pages/Tienda/RedirigirATienda';

// Fletes, pedidos y denuncias (R-005)
import FletesDirectorio from './pages/Fletes/FletesDirectorio';
import PedidosList from './pages/Pedidos/PedidosList';
import PedidoDetalle from './pages/Pedidos/PedidoDetalle';
import SolicitudesList from './pages/Fletes/SolicitudesList';
import SolicitudFleteForm from './pages/Fletes/SolicitudFleteForm';
import SolicitudDetalle from './pages/Fletes/SolicitudDetalle';

// 404
import NotFound from './pages/NotFound/NotFound';

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <PerfilProvider>
        <CarritoProvider>
          <Router>
          <TituloPorRuta />
          <Routes>
            {/* Rutas públicas */}
          <Route path="/" element={<Home />} />
          <Route path="/privacidad" element={<Privacidad />} />
          <Route path="/terminos" element={<Terminos />} />
          <Route path="/buscar" element={<TiendaLayout><Buscar /></TiendaLayout>} />
          <Route path="/tienda/:tipo/:id" element={<TiendaComercio />} />
          <Route path="/carrito" element={FEATURE_PEDIDOS ? <CarritoApi /> : <Carrito />} />
          {FEATURE_CONTACTO_UBICACION && <Route path="/fletes" element={<FletesDirectorio />} />}
          
          {/* Auth - Sistema nuevo (Universal) */}
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<RegisterUniversal />} />

          {/* Cuenta: los links de los mails llevan acá (públicas) */}
          {FEATURE_CUENTA_EMAIL && (
            <>
              <Route path="/olvide-contrasena" element={<OlvideContrasena />} />
              <Route path="/restablecer-contrasena" element={<RestablecerContrasena />} />
              <Route path="/verificar-email" element={<VerificarEmail />} />
            </>
          )}
          
          {/* Auth - Sistema antiguo (deprecated - mantener por compatibilidad) */}
          <Route path="/login-old" element={<Login />} />
          <Route path="/registro-old" element={<Register />} />
          <Route path="/registro-tipos" element={<SeleccionTipoCuenta />} />
          <Route path="/registro/:tipo" element={<RegisterDinamico />} />

        {/* Dashboards Específicos por Perfil */}
        <Route
          path="/mayorista/dashboard"
          element={
            <PrivateRoute>
              <Layout>
                <MayoristaDashboard />
              </Layout>
            </PrivateRoute>
          }
        />

        <Route
          path="/minorista/dashboard"
          element={
            <PrivateRoute>
              <Layout>
                <MinoristaDashboard />
              </Layout>
            </PrivateRoute>
          }
        />

        <Route
          path="/comprador/home"
          element={
            <PrivateRoute>
              <Layout>
                <CompradorHome />
              </Layout>
            </PrivateRoute>
          }
        />

        <Route
          path="/transportista/dashboard"
          element={
            <PrivateRoute>
              <Layout>
                <TransportistaDashboard />
              </Layout>
            </PrivateRoute>
          }
        />

        {/* Dashboard Administrativo */}
        <Route
          path="/dashboard/*"
          element={
            <PrivateRoute adminOnly>
              <Layout>
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                </Routes>
              </Layout>
            </PrivateRoute>
          }
        />

        <Route
          path="/mayoristas/*"
          element={
            <PrivateRoute>
              <Layout>
                <Routes>
                  <Route path="/" element={<MayoristasList />} />
                  <Route path="/nuevo" element={<MayoristaForm />} />
                  <Route path="/:id" element={<RedirigirATienda tipo="mayorista" />} />
                  <Route path="/:id/editar" element={<MayoristaForm />} />
                </Routes>
              </Layout>
            </PrivateRoute>
          }
        />

        <Route
          path="/minoristas/*"
          element={
            <PrivateRoute adminOnly>
              <Layout>
                <Routes>
                  <Route path="/" element={<MinoristasList />} />
                  <Route path="/nuevo" element={<MinoristaForm />} />
                  <Route path="/:id/editar" element={<MinoristaForm />} />
                </Routes>
              </Layout>
            </PrivateRoute>
          }
        />

        {/* Cada dueño edita su propio minorista o fletero (la API valida que
            sea suyo); el resto de /minoristas y /transportistas es del admin. */}
        <Route
          path="/minoristas/:id/editar"
          element={
            <PrivateRoute>
              <Layout>
                <MinoristaForm />
              </Layout>
            </PrivateRoute>
          }
        />
        <Route
          path="/transportistas/:id/editar"
          element={
            <PrivateRoute>
              <Layout>
                <TransportistaForm />
              </Layout>
            </PrivateRoute>
          }
        />

        <Route
          path="/transportistas/*"
          element={
            <PrivateRoute adminOnly>
              <Layout>
                <Routes>
                  <Route path="/" element={<TransportistasList />} />
                  <Route path="/nuevo" element={<TransportistaForm />} />
                  <Route path="/:id/editar" element={<TransportistaForm />} />
                </Routes>
              </Layout>
            </PrivateRoute>
          }
        />

        <Route
          path="/compradores/*"
          element={
            <PrivateRoute adminOnly>
              <Layout>
                <Routes>
                  <Route path="/" element={<CompradoresList />} />
                  <Route path="/nuevo" element={<CompradorForm />} />
                  <Route path="/:id/editar" element={<CompradorForm />} />
                </Routes>
              </Layout>
            </PrivateRoute>
          }
        />

        {/* Productos: solo se registra si el backend expone /productos/ (ver config/features) */}
        {FEATURE_PRODUCTOS && (
          <Route
            path="/productos/*"
            element={
              <PrivateRoute>
                <Layout>
                  <Routes>
                    <Route path="/" element={<ProductosInicio />} />
                    <Route path="/nuevo" element={<ProductoForm />} />
                    <Route path="/:id/editar" element={<ProductoForm />} />
                  </Routes>
                </Layout>
              </PrivateRoute>
            }
          />
        )}

        <Route
          path="/rubros/*"
          element={
            <PrivateRoute adminOnly>
              <Layout>
                <Routes>
                  <Route path="/" element={<RubrosList />} />
                </Routes>
              </Layout>
            </PrivateRoute>
          }
        />

        <Route
          path="/banners/*"
          element={
            <PrivateRoute adminOnly>
              <Layout>
                <Routes>
                  <Route path="/" element={<BannersAdmin />} />
                </Routes>
              </Layout>
            </PrivateRoute>
          }
        />

        {FEATURE_RESENAS && (
          <Route
            path="/denuncias"
            element={
              <PrivateRoute adminOnly>
                <Layout>
                  <DenunciasList />
                </Layout>
              </PrivateRoute>
            }
          />
        )}

        <Route
          path="/usuarios/*"
          element={
            <PrivateRoute adminOnly>
              <Layout>
                <Routes>
                  <Route path="/" element={<UsuariosList />} />
                </Routes>
              </Layout>
            </PrivateRoute>
          }
        />

        <Route
          path="/perfil/*"
          element={
            <PrivateRoute>
              <Layout>
                <Routes>
                  <Route path="/" element={<Perfil />} />
                </Routes>
              </Layout>
            </PrivateRoute>
          }
        />

        {/* Pedidos sin pago (R-005). /pedidos/:id es el link de los mails */}
        {FEATURE_PEDIDOS && (
          <Route
            path="/pedidos/*"
            element={
              <PrivateRoute>
                <Layout>
                  <Routes>
                    <Route path="/" element={<PedidosList />} />
                    <Route path="/:id" element={<PedidoDetalle />} />
                  </Routes>
                </Layout>
              </PrivateRoute>
            }
          />
        )}

        {/* Solicitudes de flete (R-005). /solicitudes-flete/:id es el link de los mails */}
        {FEATURE_FLETES && (
          <Route
            path="/solicitudes-flete/*"
            element={
              <PrivateRoute>
                <Layout>
                  <Routes>
                    <Route path="/" element={<SolicitudesList />} />
                    <Route path="/nueva" element={<SolicitudFleteForm />} />
                    <Route path="/:id" element={<SolicitudDetalle />} />
                  </Routes>
                </Layout>
              </PrivateRoute>
            }
          />
        )}

        {/* Agregar Perfil */}
        <Route
          path="/agregar-perfil"
          element={
            <PrivateRoute>
              <Layout>
                <AgregarPerfil />
              </Layout>
            </PrivateRoute>
          }
        />

        {/* Ruta 404 */}
        <Route path="*" element={<NotFound />} />
          </Routes>
        </Router>
        </CarritoProvider>
        </PerfilProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
