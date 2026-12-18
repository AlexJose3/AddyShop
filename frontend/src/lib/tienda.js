// Datos de la tienda que aparecen en las políticas y en el pie de página.
// Si alguno vuelve a quedar entre [corchetes], las políticas muestran un aviso de borrador.
export const TIENDA = {
  nombre: 'AddyShop',
  responsables: 'Yady Luz Palencia Trujillo (C.C. 1003504076) y Alexander Jose Fusil Parejo (C.C. 1045750979)',
  direccion: 'Calle 154a # 96-40',
  ciudad: 'Bogotá',
  correo: 'alexanderparejo64@gmail.com',
  whatsapp: '324 236 0089',
  // Envíos
  cobertura: 'toda Colombia',
  tiempoEnvio: 'En Bogotá, 1 día hábil después de aprobado el pago. En el resto del país, el tiempo que indique la transportadora',
  costoEnvio: 'gratis en Bogotá. En el resto del país lo paga el comprador, según la tarifa de la transportadora para su ciudad',
  // Cambios y garantía
  diasCambio: '5 días hábiles',
  costoCambio: 'lo paga el cliente',
  garantia: '1 mes',
}

// Número para enlaces de WhatsApp: solo dígitos, con el indicativo de Colombia.
export const WHATSAPP_ENLACE = '57' + TIENDA.whatsapp.replace(/\D/g, '')

export const faltanDatos = Object.values(TIENDA).some((v) => v.startsWith('['))

// Si cambia la política de datos, cambia esta fecha y también
// POLITICA_VERSION en backend/src/registro.js: deben ser iguales.
export const POLITICA_VERSION = '2026-12-17'
