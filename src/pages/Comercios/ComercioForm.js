import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useToast } from '../../components/Toast/Toast';
import mayoristasService from '../../services/mayoristasService';
import minoristasService from '../../services/minoristasService';
import diasService from '../../services/diasService';
import horariosService from '../../services/horariosService';
import SelectorUsuario from '../../components/SelectorUsuario/SelectorUsuario';
import SelectRubro from '../../components/SelectRubro/SelectRubro';
import CamposContacto from '../../components/Ubicacion/CamposContacto';
import SelectorPartidos from '../../components/Ubicacion/SelectorPartidos';
import SubirImagen from '../../components/SubirImagen/SubirImagen';
import mensajeDeError from '../../api/mensajeDeError';
import useAuth from '../../hooks/useAuth';
import { esAdmin } from '../../config/roles';
import { FEATURE_CONTACTO_UBICACION, FEATURE_PEDIDOS } from '../../config/features';
import { CUIT_AYUDA, esCuitValido, errorTextoConHtml, normalizarCuit } from '../../utils/validaciones';
import { esWhatsappValido, payloadContacto } from '../../utils/contacto';
import Icon from '../../components/Icon/Icon';
import '../Mayoristas/Mayoristas.css';
import '../Forms/Forms.css';

const TIPOS = {
  mayorista: {
    servicio: mayoristasService,
    nombre: 'Mayorista',
    lista: '/mayoristas',
    placeholder: 'Ej.: Distribuidora del Sur S.A.',
  },
  minorista: {
    servicio: minoristasService,
    nombre: 'Minorista',
    lista: '/minoristas',
    placeholder: 'Ej.: Almacén Don José',
  },
};

// Campos que se mandan a la API. El GET devuelve además id, creado,
// modificado y los datos públicos calculados (puntaje, zonas): no se reenvían.
const CAMPOS = [
  'id_usuario',
  'razon_social',
  'cuit',
  'rubro_id',
  'hora_desde_id',
  'hora_hasta_id',
  'atencion_dia_desde_id',
  'atencion_dia_hasta_id',
  'pedido_minimo',
  'retiro_en_local',
  'descripcion',
];

const VACIO = {
  // Lo define SelectorUsuario: el usuario logueado, o el que elija el admin.
  id_usuario: '',
  razon_social: '',
  cuit: '',
  rubro_id: '',
  hora_desde_id: '',
  hora_hasta_id: '',
  atencion_dia_desde_id: '',
  atencion_dia_hasta_id: '',
  pedido_minimo: '',
  retiro_en_local: 'y',
  descripcion: '',
  // R-005
  logo_url: '',
  whatsapp: '',
  email_contacto: '',
  provincia_id: '',
  partido_id: '',
  localidad: '',
  codigo_postal: '',
  // R-008 (S.1): dirección del local, para los pedidos con retiro
  direccion_calle: '',
  direccion_altura: '',
  direccion_referencia: '',
};

const lista = (resp) => {
  const d = resp?.data ?? resp;
  return Array.isArray(d) ? d : [];
};

/**
 * Alta y edición de un comercio (mayorista o minorista). Los dos recursos
 * tienen el mismo contrato; cambian la URL y los textos.
 *
 * Con FEATURE_CONTACTO_UBICACION suma contacto, ubicación y zonas de reparto
 * (PUT /{tipo}/{id}/zonas, aparte del alta). El logo viaja siempre: si un PUT
 * no lo manda, la API lo deja vacío.
 *
 * @param {{tipo: 'mayorista'|'minorista'}} props
 */
function ComercioForm({ tipo }) {
  const config = TIPOS[tipo];
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const toast = useToast();
  const { user } = useAuth();
  const admin = esAdmin(user);

  const [dias, setDias] = useState([]);
  const [horarios, setHorarios] = useState([]);
  const [loading, setLoading] = useState(false);
  const [subiendoLogo, setSubiendoLogo] = useState(false);
  const [error, setError] = useState(null);
  const [formData, setFormData] = useState(VACIO);
  const [zonas, setZonas] = useState([]);
  // Reglas del retiro en el local (R-006, corte 15/12). '' = apagada. Se
  // guardan aparte (PUT /{tipo}/{id}/retiro) y solo si cambiaron.
  const [retiro, setRetiro] = useState({ sena: '', horas: '' });
  const [retiroInicial, setRetiroInicial] = useState({ sena: '', horas: '' });

  useEffect(() => {
    // Los rubros los carga SelectRubro por su cuenta.
    diasService.getAll().then((r) => setDias(r.data || [])).catch((err) => console.error('Error al cargar días:', err));
    horariosService
      .getAll()
      .then((r) => setHorarios(r.data || []))
      .catch((err) => console.error('Error al cargar horarios:', err));

    if (!isEdit) return;
    const cargar = async () => {
      try {
        setLoading(true);
        const response = await config.servicio.getById(id);
        const datos = response?.data ?? response ?? {};
        const limpio = { ...VACIO };
        Object.keys(VACIO).forEach((k) => {
          if (datos[k] !== null && datos[k] !== undefined) limpio[k] = datos[k];
        });
        setFormData(limpio);
        const reglas = {
          sena: datos.sena_porcentaje != null ? String(datos.sena_porcentaje) : '',
          horas: datos.retiro_horas != null ? String(datos.retiro_horas) : '',
        };
        setRetiro(reglas);
        setRetiroInicial(reglas);
        if (FEATURE_CONTACTO_UBICACION) {
          const z = await config.servicio.getZonas(id).catch(() => null);
          if (z) setZonas(lista(z).map((x) => ({ partido_id: Number(x.partido_id), partido: x.partido, provincia_id: x.provincia_id })));
        }
      } catch (err) {
        setError(mensajeDeError(err, `No se pudieron cargar los datos del ${tipo}.`));
      } finally {
        setLoading(false);
      }
    };
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, tipo]);

  const cambiar = (cambios) => setFormData((prev) => ({ ...prev, ...cambios }));

  const handleChange = (e) => {
    const { name, value } = e.target;
    cambiar({ [name]: name === 'cuit' ? normalizarCuit(value) : value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const datos = {};
    CAMPOS.forEach((k) => {
      datos[k] = formData[k];
    });
    // Un registro viejo puede traer el CUIT con guiones: se limpia al enviar.
    datos.cuit = normalizarCuit(formData.cuit);
    datos.logo_url = String(formData.logo_url || '').trim() || null;
    // El PUT reemplaza la ficha: si no se mandan, la API los deja en null
    const texto = (v) => String(v ?? '').trim() || null;
    datos.direccion_calle = texto(formData.direccion_calle);
    datos.direccion_altura = texto(formData.direccion_altura);
    datos.direccion_referencia = texto(formData.direccion_referencia);

    if (!esCuitValido(datos.cuit)) {
      setError(`CUIT inválido (${CUIT_AYUDA})`);
      return;
    }
    const errorHtml = errorTextoConHtml(
      { ...datos, localidad: formData.localidad },
      {
        razon_social: 'La razón social',
        descripcion: 'La descripción',
        localidad: 'La localidad',
        direccion_calle: 'La calle',
        direccion_altura: 'La altura',
        direccion_referencia: 'La referencia',
      }
    );
    if (errorHtml) {
      setError(errorHtml);
      return;
    }

    if (FEATURE_CONTACTO_UBICACION) {
      if (!esWhatsappValido(formData.whatsapp)) {
        setError('El WhatsApp tiene que tener entre 10 y 13 números, con código de área.');
        return;
      }
      if (formData.provincia_id && !formData.partido_id) {
        setError('Elegí el partido donde está el comercio, o dejá la provincia vacía.');
        return;
      }
      Object.assign(datos, payloadContacto(formData));
    }

    // Con retiro apagado, las reglas se apagan también
    const conRetiro = formData.retiro_en_local === 'y';
    const reglas = {
      sena_porcentaje: conRetiro && retiro.sena !== '' ? Number(retiro.sena) : null,
      retiro_horas: conRetiro && retiro.horas !== '' ? Number(retiro.horas) : null,
    };
    if (reglas.sena_porcentaje !== null && !(Number.isInteger(reglas.sena_porcentaje) && reglas.sena_porcentaje >= 1 && reglas.sena_porcentaje <= 100)) {
      setError('La seña es un porcentaje entero de 1 a 100 (100 = el total), o dejala vacía.');
      return;
    }
    if (reglas.retiro_horas !== null && !(Number.isInteger(reglas.retiro_horas) && reglas.retiro_horas >= 1 && reglas.retiro_horas <= 8760)) {
      setError('El plazo para retirar es un número entero de horas, de 1 a 8760 (un año), o dejalo vacío.');
      return;
    }
    const inicial = {
      sena_porcentaje: retiroInicial.sena !== '' ? Number(retiroInicial.sena) : null,
      retiro_horas: retiroInicial.horas !== '' ? Number(retiroInicial.horas) : null,
    };
    const cambioRetiro = reglas.sena_porcentaje !== inicial.sena_porcentaje || reglas.retiro_horas !== inicial.retiro_horas;

    try {
      setLoading(true);

      let idGuardado = id;
      if (isEdit) {
        await config.servicio.update(id, datos);
      } else {
        const resp = await config.servicio.create(datos);
        const creado = resp?.data ?? resp;
        idGuardado = creado?.id;
      }

      if (FEATURE_CONTACTO_UBICACION && idGuardado) {
        try {
          await config.servicio.setZonas(idGuardado, zonas.map((z) => Number(z.partido_id)));
        } catch (err) {
          toast.error(mensajeDeError(err, 'Se guardaron los datos, pero no las zonas de reparto. Probá editarlas de nuevo.'));
        }
      }

      if (FEATURE_PEDIDOS && idGuardado && cambioRetiro) {
        try {
          await config.servicio.setRetiro(idGuardado, reglas);
        } catch (err) {
          toast.error(mensajeDeError(err, 'Se guardaron los datos, pero no la seña ni el plazo de retiro. Probá editarlos de nuevo.'));
        }
      }

      toast.success(isEdit ? `${config.nombre} actualizado correctamente` : `${config.nombre} creado correctamente`);
      // Quien edita su propio comercio vuelve a su tienda; el admin, al listado.
      navigate(!admin && idGuardado ? `/tienda/${tipo}/${idGuardado}` : config.lista);
    } catch (err) {
      setError(mensajeDeError(err, `Error al guardar el ${tipo}`));
    } finally {
      setLoading(false);
    }
  };

  const volver = () => (isEdit && !admin ? navigate(`/tienda/${tipo}/${id}`) : navigate(config.lista));

  if (loading && isEdit && !formData.razon_social) {
    return <div className="loading"><Icon name="loading" /> Cargando...</div>;
  }

  return (
    <div className="form-page">
      <div className="form-header">
        <h1>{isEdit ? <><Icon name="edit" /> Editar {config.nombre}</> : <><Icon name="add" /> Nuevo {config.nombre}</>}</h1>
        <button onClick={volver} className="btn btn-secondary">
          ← Volver
        </button>
      </div>

      <div className="form-container">
        {error && (
          <div className="error-message">
            <Icon name="error" /> {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="entity-form">
          <div className="form-section">
            <h3>Información General</h3>

            <SelectorUsuario
              value={formData.id_usuario}
              onChange={(idUsuario) => cambiar({ id_usuario: idUsuario })}
              isEdit={isEdit}
            />

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="razon_social">Razón Social *</label>
                <input
                  id="razon_social"
                  name="razon_social"
                  type="text"
                  value={formData.razon_social}
                  onChange={handleChange}
                  required
                  className="form-input"
                  placeholder={config.placeholder}
                />
              </div>

              <div className="form-group">
                <label htmlFor="cuit">CUIT *</label>
                <input
                  id="cuit"
                  name="cuit"
                  type="text"
                  value={formData.cuit}
                  onChange={handleChange}
                  required
                  className="form-input"
                  placeholder="Ej.: 20123456789"
                  inputMode="numeric"
                  maxLength={11}
                  aria-describedby="cuit-ayuda"
                />
                <small id="cuit-ayuda" className="form-help">{CUIT_AYUDA}</small>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="rubro_id">Rubro *</label>
              <SelectRubro value={formData.rubro_id} onChange={handleChange} required className="form-input" />
            </div>

            <SubirImagen
              id="logo_url"
              etiqueta="Logo"
              value={formData.logo_url}
              onChange={(url) => cambiar({ logo_url: url })}
              onSubiendo={setSubiendoLogo}
              ayuda="Se ve en tu tienda. JPG, PNG o WEBP de hasta 2 MB, mejor cuadrado."
            />

            <div className="form-group">
              <label htmlFor="descripcion">Descripción</label>
              <textarea
                id="descripcion"
                name="descripcion"
                value={formData.descripcion || ''}
                onChange={handleChange}
                className="form-input"
                rows="4"
                placeholder={`Descripción del ${tipo}...`}
              />
            </div>
          </div>

          {FEATURE_CONTACTO_UBICACION && (
            <div className="form-section">
              <h3>Contacto y ubicación</h3>
              <CamposContacto
                datos={formData}
                onChange={cambiar}
                textoUbicacion="Dónde está el comercio. Si tenés retiro en el local, te encuentran los clientes de esa zona."
              />
            </div>
          )}

          <div className="form-section">
            <h3>Dirección del local</h3>
            <p className="form-hint">
              Opcional. Se ve en tu tienda y en los pedidos con retiro, con un botón para llegar con Google Maps.
            </p>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="direccion_calle">Calle</label>
                <input
                  id="direccion_calle"
                  name="direccion_calle"
                  type="text"
                  value={formData.direccion_calle}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Ej.: Av. Gaspar Campos"
                  maxLength={150}
                  autoComplete="address-line1"
                />
              </div>
              <div className="form-group">
                <label htmlFor="direccion_altura">Altura</label>
                <input
                  id="direccion_altura"
                  name="direccion_altura"
                  type="text"
                  value={formData.direccion_altura}
                  onChange={handleChange}
                  className="form-input"
                  placeholder="Ej.: 1450"
                  maxLength={20}
                />
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="direccion_referencia">Referencia para llegar</label>
              <input
                id="direccion_referencia"
                name="direccion_referencia"
                type="text"
                value={formData.direccion_referencia}
                onChange={handleChange}
                className="form-input"
                placeholder="Ej.: Portón gris de carga"
                maxLength={150}
              />
            </div>
          </div>

          {FEATURE_CONTACTO_UBICACION && (
            <div className="form-section">
              <h3>Zonas de reparto</h3>
              <SelectorPartidos
                idBase="zonas"
                value={zonas}
                onChange={setZonas}
                ayuda="Los partidos adonde llevás pedidos. Te muestran a los clientes que buscan en esas zonas."
              />
            </div>
          )}

          <div className="form-section">
            <h3>Horarios de Atención</h3>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="hora_desde_id">Hora Desde *</label>
                <select id="hora_desde_id" name="hora_desde_id" value={formData.hora_desde_id} onChange={handleChange} required className="form-input">
                  <option value="">Selecciona hora</option>
                  {horarios.map((horario) => (
                    <option key={horario.id} value={horario.id}>{horario.hora}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="hora_hasta_id">Hora Hasta *</label>
                <select id="hora_hasta_id" name="hora_hasta_id" value={formData.hora_hasta_id} onChange={handleChange} required className="form-input">
                  <option value="">Selecciona hora</option>
                  {horarios.map((horario) => (
                    <option key={horario.id} value={horario.id}>{horario.hora}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="atencion_dia_desde_id">Día Desde *</label>
                <select
                  id="atencion_dia_desde_id"
                  name="atencion_dia_desde_id"
                  value={formData.atencion_dia_desde_id}
                  onChange={handleChange}
                  required
                  className="form-input"
                >
                  <option value="">Selecciona día</option>
                  {dias.map((dia) => (
                    <option key={dia.id} value={dia.id}>{dia.dia}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="atencion_dia_hasta_id">Día Hasta *</label>
                <select
                  id="atencion_dia_hasta_id"
                  name="atencion_dia_hasta_id"
                  value={formData.atencion_dia_hasta_id}
                  onChange={handleChange}
                  required
                  className="form-input"
                >
                  <option value="">Selecciona día</option>
                  {dias.map((dia) => (
                    <option key={dia.id} value={dia.id}>{dia.dia}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="form-section">
            <h3>Condiciones Comerciales</h3>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="pedido_minimo">Pedido Mínimo *</label>
                <div className="campo-moneda">
                  <span className="campo-moneda-signo" aria-hidden="true">$</span>
                  <input
                    id="pedido_minimo"
                    name="pedido_minimo"
                    type="number"
                    step="0.01"
                    value={formData.pedido_minimo}
                    onChange={handleChange}
                    required
                    className="form-input"
                    placeholder="Ej.: 10000"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="retiro_en_local">Retiro en Local *</label>
                <select id="retiro_en_local" name="retiro_en_local" value={formData.retiro_en_local} onChange={handleChange} className="form-input">
                  <option value="y">Sí</option>
                  <option value="n">No</option>
                </select>
              </div>
            </div>
          </div>

          {FEATURE_PEDIDOS && formData.retiro_en_local === 'y' && (
            <div className="form-section">
              <h3>Reglas del retiro en el local</h3>
              <p className="form-hint">
                Opcionales. Vacías, el retiro funciona como siempre.
              </p>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="sena_porcentaje">Seña para reservar (%)</label>
                  <input
                    id="sena_porcentaje"
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={retiro.sena}
                    onChange={(e) => setRetiro((r) => ({ ...r, sena: e.target.value }))}
                    className="form-input"
                    placeholder="Sin seña"
                  />
                  <small className="form-hint">
                    El cliente te manda el comprobante desde el pedido y no lo podés empezar a preparar sin él. 100 = el total.
                  </small>
                </div>
                <div className="form-group">
                  <label htmlFor="retiro_horas">Plazo para retirar (horas)</label>
                  <input
                    id="retiro_horas"
                    type="number"
                    min="1"
                    max="8760"
                    step="1"
                    value={retiro.horas}
                    onChange={(e) => setRetiro((r) => ({ ...r, horas: e.target.value }))}
                    className="form-input"
                    placeholder="Sin plazo"
                  />
                  <small className="form-hint">
                    Solo para retiros en efectivo: si no lo pasan a buscar a tiempo desde que está listo, se cancela solo y vuelve el stock.
                  </small>
                </div>
              </div>
            </div>
          )}

          <div className="form-actions">
            <button type="button" onClick={volver} className="btn btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={loading || subiendoLogo} className="btn btn-primary">
              {loading ? (
                <><Icon name="loading" /> Guardando...</>
              ) : isEdit ? (
                <><Icon name="save" /> Actualizar</>
              ) : (
                <><Icon name="sparkles" /> Crear {config.nombre}</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ComercioForm;
