import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks';
import { esAdmin } from '../../config/roles';
import PerfilSelector from '../PerfilSelector/PerfilSelector';
import Campana from '../Campana/Campana';
import { FEATURE_NOTIFICACIONES } from '../../config/features';
import Icon from '../Icon/Icon';
import Logo from '../Marca/Logo';
import './Navbar.css';

function Navbar({ onToggleSidebar }) {
  const { isAuthenticated, user } = useAuth();
  const isAdmin = esAdmin(user);

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <div className="navbar-left">
          <button
            type="button"
            className="navbar-hamburger"
            onClick={onToggleSidebar}
            aria-label="Mostrar u ocultar menú lateral"
          >
            <Icon name="menu" />
          </button>
          <Link to="/" className="navbar-logo">
            <Logo tamano={34} />
          </Link>
        </div>

        <div className="navbar-menu">
          {isAuthenticated ? (
            <>
              {isAdmin ? (
                <>
                  <Link to="/dashboard" className="navbar-link">
                    Dashboard
                  </Link>
                  <Link to="/mayoristas" className="navbar-link">
                    Mayoristas
                  </Link>
                  <Link to="/minoristas" className="navbar-link">
                    Minoristas
                  </Link>
                  <Link to="/transportistas" className="navbar-link">
                    Transportistas
                  </Link>
                </>
              ) : (
                <Link to="/mayoristas" className="navbar-link">
                  Explorar mayoristas
                </Link>
              )}

              {/* R-006: notificaciones del usuario */}
              {FEATURE_NOTIFICACIONES && <Campana />}

              {/* Selector de Perfil Activo */}
              <PerfilSelector />
            </>
          ) : (
            <>
              <Link to="/login" className="navbar-button navbar-login">
                Iniciar Sesión
              </Link>
              <Link to="/registro" className="navbar-button navbar-register">
                Registrarse
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
