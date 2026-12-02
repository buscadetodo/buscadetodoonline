import React from 'react';
import ComercioForm from '../Comercios/ComercioForm';

// Mayorista y minorista comparten el formulario: ver pages/Comercios/ComercioForm.
function MinoristaForm() {
  return <ComercioForm tipo="minorista" />;
}

export default MinoristaForm;
