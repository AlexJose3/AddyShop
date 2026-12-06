// Transportadoras con las que trabaja la tienda.
// Para agregar otra: su nombre, cómo es su guía y su página de rastreo.
// (El backend tiene la misma lista en backend/src/envios.js y es el que valida.)
export const TRANSPORTADORAS = {
  Coordinadora: {
    guia: /^\d{11}$/,
    formato: '11 números',
    rastreo: (guia) =>
      `https://coordinadora.com/rastreo/rastreo-de-guia/detalle-de-rastreo-de-guia/?guia=${encodeURIComponent(guia)}`,
  },
}

// Enlace a la página de rastreo, o null si no hay con qué rastrear.
export function urlRastreo(transportadora, guia) {
  const t = TRANSPORTADORAS[transportadora]
  return t && guia ? t.rastreo(guia) : null
}
