// Guía de medidas: lo que compartían medidas_producto.php y campos_medidas.php.

export const TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL']

export const CAMPOS_MEDIDAS = [
  ['busto', 'Busto'],
  ['cintura', 'Cintura'],
  ['cadera', 'Cadera'],
  ['largo', 'Largo'],
]

export const MEDIDA_MAXIMA_CM = 300

export const ordenarPorTalla = (a, b) => TALLAS.indexOf(a.talla) - TALLAS.indexOf(b.talla)

// 65 -> "65", 65.5 -> "65,5", null -> "—"
export function formatearMedida(valor) {
  if (valor === null || valor === undefined || valor === '') return '—'
  return Number(valor).toLocaleString('es-CO', { maximumFractionDigits: 1 })
}

// Valor para el campo de texto del formulario (vacío si no hay dato).
export const medidaParaCampo = (valor) => (valor == null ? '' : formatearMedida(valor))

// Convierte lo que escribió el admin ("65,5", " 70 ", "") en número o null.
// Lanza un error con un mensaje claro si no es una medida válida.
export function leerMedida(texto, etiqueta, talla) {
  const limpio = String(texto ?? '').trim().replace(',', '.')
  if (limpio === '') return null
  const numero = Number(limpio)
  if (!/^\d+(\.\d+)?$/.test(limpio) || numero <= 0 || numero > MEDIDA_MAXIMA_CM) {
    throw new Error(`La medida de ${etiqueta} en la talla ${talla} debe ser un número entre 1 y ${MEDIDA_MAXIMA_CM} cm.`)
  }
  return Math.round(numero * 10) / 10
}

// De { S: { busto: '88', ... }, ... } a filas listas para guardar.
// Solo tallas marcadas y que tengan al menos una medida.
export function filasParaGuardar(medidas, tallasMarcadas) {
  const filas = []
  for (const talla of TALLAS.filter((t) => tallasMarcadas.includes(t))) {
    const fila = { talla }
    let tieneDatos = false
    for (const [campo, etiqueta] of CAMPOS_MEDIDAS) {
      fila[campo] = leerMedida(medidas[talla]?.[campo], etiqueta, talla)
      if (fila[campo] !== null) tieneDatos = true
    }
    if (tieneDatos) filas.push(fila)
  }
  return filas
}
