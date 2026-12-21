import { direccionLocal, linkComoLlegar } from './contacto';

describe('dirección del local (R-008, S.1)', () => {
  const pedido = {
    comercio_direccion_calle: 'Av. Gaspar Campos',
    comercio_direccion_altura: '1450',
    comercio_direccion_referencia: 'Portón gris de carga',
    comercio_localidad: 'José C. Paz',
    comercio_partido: 'José C. Paz',
    comercio_provincia: 'Buenos Aires',
  };

  it('arma calle con altura y la zona sin repetir', () => {
    expect(direccionLocal(pedido, 'comercio_')).toEqual({
      calle: 'Av. Gaspar Campos 1450',
      zona: 'José C. Paz, Buenos Aires',
      referencia: 'Portón gris de carga',
    });
  });

  it('sin calle no hay dirección (los envíos traen todo en null)', () => {
    expect(direccionLocal({ comercio_direccion_calle: null, comercio_localidad: null }, 'comercio_')).toBeNull();
    expect(direccionLocal({ direccion_calle: '   ', localidad: 'Banfield' })).toBeNull();
  });

  it('funciona con la ficha sin prefijo y sin altura', () => {
    expect(direccionLocal({ direccion_calle: 'Ruta 8', localidad: 'Pilar' })).toEqual({ calle: 'Ruta 8', zona: 'Pilar', referencia: '' });
  });

  it('el link de Maps busca la dirección como texto', () => {
    const link = linkComoLlegar(direccionLocal(pedido, 'comercio_'));
    expect(link).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Av. Gaspar Campos 1450, José C. Paz, Buenos Aires, Argentina')}`
    );
    expect(linkComoLlegar(null)).toBe('');
  });
});
