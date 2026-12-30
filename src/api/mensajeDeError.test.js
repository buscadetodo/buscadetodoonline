import { mensajeConEspera } from './mensajeDeError';

const limite = (headers) => ({
  response: {
    status: 429,
    headers,
    data: { success: false, error: 'Demasiadas solicitudes. Intentá de nuevo más tarde.' },
  },
});

describe('límite de altas en el registro (V-001)', () => {
  test('con Retry-After dice cuánto falta', () => {
    expect(mensajeConEspera(limite({ 'retry-after': '3600' }))).toBe('Demasiados intentos. Probá de nuevo en 1 h.');
  });

  test('sin Retry-After muestra el texto de la API', () => {
    expect(mensajeConEspera(limite({}))).toBe('Demasiadas solicitudes. Intentá de nuevo más tarde.');
  });

  test('otros errores siguen igual', () => {
    const err = { response: { status: 400, headers: {}, data: { error: 'Email ya registrado' } } };
    expect(mensajeConEspera(err)).toBe('Ya hay una cuenta registrada con ese email.');
  });
});
