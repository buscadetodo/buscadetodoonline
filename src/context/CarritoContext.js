import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import useAuth from '../hooks/useAuth';
import carritoService from '../services/carritoService';
import { FEATURE_PEDIDOS } from '../config/features';
import {
  agregarAlCarrito,
  esClaveDeCarrito,
  EVENTO_CARRITO,
  leerCarrito,
} from '../utils/carrito';
import mensajeDeError from '../api/mensajeDeError';

/**
 * Carrito de quien tiene sesión, con una sola interfaz para las pantallas:
 *
 *  - FEATURE_PEDIDOS prendido: el carrito vive en la API (/carrito/), se ve
 *    igual en cualquier dispositivo y de ahí salen los pedidos.
 *  - Apagado: el carrito del navegador de siempre (utils/carrito).
 *
 * `agregar` y las demás acciones devuelven promesas y, en modo API, tiran el
 * error de axios para que la pantalla muestre el mensaje (stock, variante,
 * cantidad mínima, email sin verificar).
 */
const VACIO = { grupos: [], items: [], total: 0, unidades: 0, cantidad_items: 0 };
const RECARGAR_AL_VOLVER_MS = 30 * 1000;

const CarritoContext = createContext(null);

/** Ítems del carrito local con la misma forma que los de la API. */
const desdeLocal = (usuarioId) => {
  const items = leerCarrito(usuarioId).map(({ producto: p, cantidad }) => ({
    id: p.id,
    producto_id: p.id,
    variante_id: null,
    variante: '',
    nombre: p.nombre,
    imagen_url: p.imagen_url || '',
    stock: p.stock,
    cantidad,
    precio: Number(p.precio) || 0,
    subtotal: (Number(p.precio) || 0) * cantidad,
    mayorista_id: p.mayorista_id ?? null,
    minorista_id: p.minorista_id ?? null,
  }));
  return {
    ...VACIO,
    items,
    total: items.reduce((s, i) => s + i.subtotal, 0),
    unidades: items.reduce((s, i) => s + i.cantidad, 0),
    cantidad_items: items.length,
  };
};

export function CarritoProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const usuarioId = isAuthenticated ? user?.id : null;
  const [carrito, setCarrito] = useState(VACIO);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const ultimaCarga = useRef(0);
  const pedidoActual = useRef(0);

  const recargar = useCallback(async () => {
    if (!usuarioId) {
      setCarrito(VACIO);
      return VACIO;
    }
    if (!FEATURE_PEDIDOS) {
      const local = desdeLocal(usuarioId);
      setCarrito(local);
      return local;
    }
    const id = ++pedidoActual.current;
    setCargando(true);
    try {
      const nuevo = await carritoService.obtener();
      if (id === pedidoActual.current) {
        setCarrito(nuevo);
        setError('');
        ultimaCarga.current = Date.now();
      }
      return nuevo;
    } catch (err) {
      if (id === pedidoActual.current) setError(mensajeDeError(err, 'No pudimos cargar tu carrito.'));
      return null;
    } finally {
      if (id === pedidoActual.current) setCargando(false);
    }
  }, [usuarioId]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  // Modo local: cambios desde esta pestaña (evento) o desde otra (storage).
  // Modo API: al volver a la pestaña, por si cambió en otro dispositivo.
  useEffect(() => {
    if (!usuarioId) return undefined;
    if (!FEATURE_PEDIDOS) {
      const refrescar = () => setCarrito(desdeLocal(usuarioId));
      const enOtraPestana = (e) => esClaveDeCarrito(e.key) && refrescar();
      window.addEventListener(EVENTO_CARRITO, refrescar);
      window.addEventListener('storage', enOtraPestana);
      return () => {
        window.removeEventListener(EVENTO_CARRITO, refrescar);
        window.removeEventListener('storage', enOtraPestana);
      };
    }
    const alVolver = () => {
      if (document.visibilityState === 'visible' && Date.now() - ultimaCarga.current > RECARGAR_AL_VOLVER_MS) recargar();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [usuarioId, recargar]);

  const cantidadDe = useCallback(
    (productoId) =>
      carrito.items.filter((i) => String(i.producto_id) === String(productoId)).reduce((s, i) => s + i.cantidad, 0),
    [carrito.items]
  );

  /** Aplica la respuesta de la API (que trae el carrito entero). */
  const aplicar = (nuevo) => {
    pedidoActual.current += 1; // descarta una recarga más vieja que siga en camino
    setCarrito(nuevo);
    setCargando(false);
    ultimaCarga.current = Date.now();
    return nuevo;
  };

  /** Suma unidades del producto. Devuelve cuántas quedaron de ese producto. */
  const agregar = useCallback(
    async (producto, cantidad, varianteId = null) => {
      if (!usuarioId || !producto?.id || !(cantidad > 0)) return 0;
      if (!FEATURE_PEDIDOS) return agregarAlCarrito(usuarioId, producto, cantidad);
      const nuevo = aplicar(
        await carritoService.agregar({ producto_id: producto.id, cantidad, variante_id: varianteId })
      );
      return nuevo.items
        .filter((i) => String(i.producto_id) === String(producto.id))
        .reduce((s, i) => s + i.cantidad, 0);
    },
    [usuarioId]
  );

  const cambiarCantidad = useCallback(async (itemId, cantidad) => aplicar(await carritoService.cambiarCantidad(itemId, cantidad)), []);
  const quitar = useCallback(async (itemId) => aplicar(await carritoService.quitar(itemId)), []);
  const vaciar = useCallback(async () => aplicar(await carritoService.vaciar()), []);

  const valor = useMemo(
    () => ({
      ...carrito,
      enApi: FEATURE_PEDIDOS,
      cargando,
      error,
      recargar,
      cantidadDe,
      agregar,
      cambiarCantidad,
      quitar,
      vaciar,
    }),
    [carrito, cargando, error, recargar, cantidadDe, agregar, cambiarCantidad, quitar, vaciar]
  );

  return <CarritoContext.Provider value={valor}>{children}</CarritoContext.Provider>;
}

export function useCarrito() {
  const ctx = useContext(CarritoContext);
  if (!ctx) throw new Error('useCarrito se usa dentro de CarritoProvider');
  return ctx;
}

export default CarritoContext;
