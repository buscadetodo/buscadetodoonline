import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import solicitudesFleteService from '../../services/solicitudesFleteService';
import transportistasService from '../../services/transportistasService';
import pedidosService from '../../services/pedidosService';
import { provinciaDelPartido, textoDireccion } from '../../services/compradoresService';
import mayoristasService from '../../services/mayoristasService';
import minoristasService from '../../services/minoristasService';
import SelectorZona from '../../components/Ubicacion/SelectorZona';
import Icon from '../../components/Icon/Icon';
import { useToast } from '../../components/Toast/Toast';
import mensajeDeError, { codigoDeError, segundosDeEspera, textoEspera } from '../../api/mensajeDeError';
import { leerUbicacion } from '../../utils/ubicacion';
import { hoyISO } from '../../utils/fechas';
import { comercioDelPedido } from '../Pedidos/PedidosList';
import { nombreFletero } from './FletesDirectorio';
import '../Forms/Forms.css';
import '../Pedidos/Operaciones.css';

const MENSAJES = {
  transportista_no_existe: 'Ese fletero ya no está publicado. Elegí otro en el directorio.',
  transportista_propio: 'No podés pedirte un flete a vos mismo.',
  zona_no_cubierta: 'Ese fletero no trabaja en el origen o en el destino. Probá con otro o publicala para todos.',
  pedido_invalido: 'El pedido elegido no es tuyo o ya no existe.',
  flete_en_curso: 'Este pedido ya tiene un flete pedido o aceptado. Si no te sirve, cancelalo antes de pedir otro.',
};

const SERVICIOS = { mayorista: mayoristasService, minorista: minoristasService };

/**
 * Pedir un flete (/solicitudes-flete/nueva).
 *  - ?transportista=12 → directa a ese fletero.
 *  - sin fletero → abierta: la ven los fleteros que cubren el partido de origen.
 *  - ?pedido=1024 → se completa con el pedido (origen: el comercio; destino:
 *    la dirección de entrega).
 */
function SolicitudFleteForm() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const transportistaId = params.get('transportista') || '';
  const pedidoId = params.get('pedido') || '';
  const zona = leerUbicacion();

  const [fletero, setFletero] = useState(null);
  const [form, setForm] = useState({
    origen: '',
    origen_provincia_id: '',
    partido_origen_id: '',
    destino: '',
    destino_provincia_id: zona?.provincia_id ? String(zona.provincia_id) : '',
    partido_destino_id: zona?.partido_id ? String(zona.partido_id) : '',
    carga: '',
    refrigerado: 'n',
    fecha: '',
    nota: '',
  });
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const cambiar = (cambios) => setForm((f) => ({ ...f, ...cambios }));

  useEffect(() => {
    if (!transportistaId) return;
    transportistasService
      .getById(transportistaId)
      .then((r) => setFletero(r?.data ?? r))
      .catch(() => setError('No encontramos ese fletero. Podés publicar el pedido para todos.'));
  }, [transportistaId]);

  // Con un pedido: origen = el comercio; destino = la dirección de entrega
  useEffect(() => {
    if (!pedidoId) return;
    let vigente = true;
    (async () => {
      try {
        const pedido = await pedidosService.obtener(pedidoId);
        const c = comercioDelPedido(pedido);
        const comercio = await SERVICIOS[c.tipo]?.getById(c.id).then((r) => r?.data ?? r).catch(() => null);
        if (!vigente) return;
        const cantidad = Array.isArray(pedido.items) ? pedido.items.reduce((s, i) => s + (Number(i.cantidad) || 0), 0) : 0;
        setForm((f) => ({
          ...f,
          origen: f.origen || [comercio?.razon_social, comercio?.localidad].filter(Boolean).join(', '),
          origen_provincia_id: comercio?.provincia_id ? String(comercio.provincia_id) : f.origen_provincia_id,
          partido_origen_id: comercio?.partido_id ? String(comercio.partido_id) : f.partido_origen_id,
          // R-006: el pedido trae la copia de la dirección con localidad y partido
          destino: f.destino || textoDireccion(pedido) || '',
          ...(pedido.partido_id
            ? { destino_provincia_id: String(provinciaDelPartido(pedido.partido_id)), partido_destino_id: String(pedido.partido_id) }
            : {}),
          carga: f.carga || `Pedido #${pedido.id}${cantidad ? ` (${cantidad} u.)` : ''}`,
        }));
      } catch {
        // si no se puede leer el pedido, se completa a mano
      }
    })();
    return () => {
      vigente = false;
    };
  }, [pedidoId]);

  const enviar = async (e) => {
    e.preventDefault();
    if (!form.partido_origen_id || !form.partido_destino_id) {
      setError('Elegí el partido de origen y el de destino.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const datos = {
        origen: form.origen.trim(),
        partido_origen_id: Number(form.partido_origen_id),
        destino: form.destino.trim(),
        partido_destino_id: Number(form.partido_destino_id),
        carga: form.carga.trim(),
        refrigerado: form.refrigerado,
        nota: form.nota.trim() || null,
        fecha: form.fecha || null,
      };
      if (transportistaId && fletero) datos.transportista_id = Number(transportistaId);
      if (pedidoId) datos.pedido_id = Number(pedidoId);
      const creada = await solicitudesFleteService.crear(datos);
      toast.success(datos.transportista_id ? 'Le mandamos tu pedido al fletero.' : 'Publicamos tu pedido de flete.');
      navigate(creada?.id ? `/solicitudes-flete/${creada.id}` : '/solicitudes-flete');
    } catch (err) {
      const espera = segundosDeEspera(err);
      setError(
        espera
          ? `Mandaste muchas solicitudes seguidas. Probá en ${textoEspera(espera)}.`
          : MENSAJES[codigoDeError(err)] || mensajeDeError(err, 'No pudimos mandar la solicitud.')
      );
      setEnviando(false);
    }
  };

  return (
    <div className="form-page">
      <div className="form-header">
        <h1><Icon name="flete" /> Pedir un flete</h1>
        <Link to={transportistaId ? '/fletes' : '/solicitudes-flete'} className="btn btn-secondary">← Volver</Link>
      </div>

      <div className="form-container">
        <p className="op-ayuda" style={{ marginTop: 0 }}>
          {transportistaId && fletero ? (
            <>
              Se la mandamos a <strong>{nombreFletero(fletero)}</strong> ({fletero.tipo_vehiculo}
              {fletero.capacidad_carga ? `, ${fletero.capacidad_carga}` : ''}). Tiene que trabajar en el origen y en el destino.
            </>
          ) : (
            <>
              La ven todos los fleteros que trabajan en el partido de origen; el primero que la acepta queda a cargo.
              También podés <Link to="/fletes">elegir un fletero</Link>.
            </>
          )}
        </p>

        {error && (
          <div className="error-message">
            <Icon name="error" /> {error}
          </div>
        )}

        <form onSubmit={enviar} className="entity-form">
          <div className="form-section">
            <h3>¿De dónde sale?</h3>
            <div className="form-group">
              <label htmlFor="origen">Dirección o lugar de carga *</label>
              <input
                id="origen"
                className="form-input"
                value={form.origen}
                onChange={(e) => cambiar({ origen: e.target.value })}
                required
                maxLength={250}
                placeholder="Ej.: Depósito en Av. Hipólito Yrigoyen 1234"
              />
            </div>
            <SelectorZona
              idBase="origen"
              provinciaId={form.origen_provincia_id}
              partidoId={form.partido_origen_id}
              onChange={({ provincia_id, partido_id }) => cambiar({ origen_provincia_id: provincia_id, partido_origen_id: partido_id })}
              requerido
            />
          </div>

          <div className="form-section">
            <h3>¿Adónde va?</h3>
            <div className="form-group">
              <label htmlFor="destino">Dirección de entrega *</label>
              <input
                id="destino"
                className="form-input"
                value={form.destino}
                onChange={(e) => cambiar({ destino: e.target.value })}
                required
                maxLength={250}
                placeholder="Ej.: Almacén en Laprida 550"
              />
            </div>
            <SelectorZona
              idBase="destino"
              provinciaId={form.destino_provincia_id}
              partidoId={form.partido_destino_id}
              onChange={({ provincia_id, partido_id }) => cambiar({ destino_provincia_id: provincia_id, partido_destino_id: partido_id })}
              requerido
            />
          </div>

          <div className="form-section">
            <h3>¿Qué hay que llevar?</h3>
            <div className="form-group">
              <label htmlFor="carga">Carga *</label>
              <input
                id="carga"
                className="form-input"
                value={form.carga}
                onChange={(e) => cambiar({ carga: e.target.value })}
                required
                maxLength={250}
                placeholder="Ej.: 2 pallets de bebidas, unos 800 kg"
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="refrigerado">¿Necesita frío?</label>
                <select id="refrigerado" className="form-input" value={form.refrigerado} onChange={(e) => cambiar({ refrigerado: e.target.value })}>
                  <option value="n">No</option>
                  <option value="y">Sí, caja refrigerada</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="fecha">¿Para cuándo?</label>
                <input
                  id="fecha"
                  type="date"
                  className="form-input"
                  value={form.fecha}
                  min={hoyISO()}
                  onChange={(e) => cambiar({ fecha: e.target.value })}
                />
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="nota">Nota para el fletero</label>
              <textarea
                id="nota"
                className="form-input"
                rows={3}
                maxLength={500}
                value={form.nota}
                onChange={(e) => cambiar({ nota: e.target.value })}
                placeholder="Horarios, si hay que subir escaleras, si ayudan a cargar…"
              />
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={enviando}>
              {enviando ? <><Icon name="loading" /> Enviando…</> : <><Icon name="enviar" /> {transportistaId && fletero ? 'Mandar al fletero' : 'Publicar pedido de flete'}</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default SolicitudFleteForm;
