const pesos = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
})

export const formatoPrecio = (valor) => pesos.format(Number(valor) || 0)

// En la base hay rutas como "Imagenes/Catalogo/x.jpg" e "imagenes/catalogo/x.jpg".
// Las imágenes viven en public/imagenes/catalogo; se normaliza la carpeta.
export function urlImagen(ruta) {
  if (!ruta) return IMAGEN_VACIA
  // Fotos subidas desde el panel admin: las sirve el backend.
  if (ruta.startsWith('uploads/')) return `/api/${ruta}`
  const archivo = ruta.replace(/^\/?imagenes\/catalogo\//i, '')
  return `/imagenes/catalogo/${encodeURIComponent(archivo)}`
}

export const IMAGEN_VACIA =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><rect width="300" height="400" fill="#eee"/><text x="150" y="205" font-family="sans-serif" font-size="18" fill="#999" text-anchor="middle">Sin imagen</text></svg>'
  )
