import React from 'react';
import ComercioForm from '../Comercios/ComercioForm';

// Mayorista y minorista comparten el formulario: ver pages/Comercios/ComercioForm.
function MayoristaForm() {
  return <ComercioForm tipo="mayorista" />;
}

export default MayoristaForm;
