import React, { useEffect, useState } from 'react';
import { useRubros } from '../../hooks';
import Icon from '../../components/Icon/Icon';
import { useToast } from '../../components/Toast/Toast';
import { tieneCaracteresHtml, TEXTO_SIN_HTML_AYUDA } from '../../utils/validaciones';
import '../Mayoristas/Mayoristas.css';
import './Admin.css';

function RubrosList() {
  const { rubros, loading, error, fetchRubros, createRubro, deleteRubro } = useRubros();
  const [nuevoRubro, setNuevoRubro] = useState('');
  const [showForm, setShowForm] = useState(false);
  const toast = useToast();

  useEffect(() => {
    fetchRubros();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nuevoRubro.trim()) {
      toast.error('Escribí un nombre para el rubro.');
      return;
    }
    if (tieneCaracteresHtml(nuevoRubro)) {
      toast.error(`El nombre del rubro ${TEXTO_SIN_HTML_AYUDA}`);
      return;
    }

    const result = await createRubro(nuevoRubro);
    if (result.success) {
      toast.success('Rubro creado.');
      setNuevoRubro('');
      setShowForm(false);
      fetchRubros();
    } else {
      toast.error(result.error || 'No se pudo completar la operación.');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('¿Estás seguro de eliminar este rubro?')) {
      const result = await deleteRubro(id);
      if (result.success) {
        toast.success('Rubro eliminado.');
        fetchRubros();
      } else {
        toast.error(result.error || 'No se pudo completar la operación.');
      }
    }
  };

  return (
    <div className="rubros-page">
      <div className="page-header">
        <div>
          <h1><Icon name="folder" /> Rubros</h1>
          <p className="page-subtitle">Gestiona los rubros del sistema</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="btn btn-primary">
          {showForm ? <><Icon name="close" /> Cancelar</> : <><Icon name="add" /> Nuevo Rubro</>}
        </button>
      </div>

      {showForm && (
        <div className="form-card">
          <form onSubmit={handleSubmit}>
            <div className="inline-form">
              <input
                type="text"
                placeholder="Nombre del rubro (ej: Electrónica)"
                value={nuevoRubro}
                onChange={(e) => setNuevoRubro(e.target.value)}
                className="form-input"
                autoFocus
              />
              <button type="submit" className="btn btn-primary">
                <Icon name="sparkles" /> Crear Rubro
              </button>
            </div>
          </form>
        </div>
      )}

      {loading && <div className="loading"><Icon name="loading" /> Cargando rubros...</div>}
      {error && <div className="error-message"><Icon name="error" /> {error}</div>}

      <div className="admin-list">
        {rubros && rubros.length > 0 ? (
          rubros.map((rubro) => (
            <div key={rubro.id} className="admin-item">
              <div className="admin-item-content">
                <span className="admin-item-icon"><Icon name="folder" /></span>
                <span className="admin-item-name">{rubro.rubro}</span>
                <span className="admin-item-id">ID: {rubro.id}</span>
              </div>
              <button onClick={() => handleDelete(rubro.id)} className="btn btn-danger btn-sm">
                <Icon name="delete" /> Eliminar
              </button>
            </div>
          ))
        ) : (
          !loading && <div className="empty-state">No hay rubros registrados</div>
        )}
      </div>
    </div>
  );
}

export default RubrosList;
