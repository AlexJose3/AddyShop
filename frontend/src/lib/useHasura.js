import { useCallback } from 'react'
import { consultar } from './graphql'
import { useSesion } from './sesion'

// Traduce los errores de Hasura/Postgres más comunes a mensajes claros.
function mensajeAmigable(error) {
  const texto = error.message || ''
  if (/foreign key/i.test(texto)) {
    return 'No se puede borrar: tiene pedidos asociados. Puedes desactivarlo en su lugar.'
  }
  if (/unique|uniqueness/i.test(texto)) return 'Ya existe un registro con ese dato (correo o teléfono repetido).'
  if (/check constraint/i.test(texto)) return 'Algún valor no es válido (revisa precios, stock y tallas).'
  return texto
}

// Ejecuta consultas con el token de la sesión. Si Hasura rechaza el token
// (vencido o alterado), cierra la sesión para que el usuario vuelva a entrar.
export function useHasura() {
  const { token, cerrarSesion } = useSesion()

  return useCallback(
    async (query, variables) => {
      try {
        return await consultar(query, variables, token)
      } catch (error) {
        if (error.codigo === 'invalid-jwt' || error.codigo === 'access-denied') {
          cerrarSesion()
          throw new Error('Tu sesión venció. Inicia sesión de nuevo.')
        }
        throw new Error(mensajeAmigable(error))
      }
    },
    [token, cerrarSesion]
  )
}

// Sube una foto al backend (solo administradores). Devuelve la ruta a guardar.
export async function subirImagen(archivo, token) {
  const datos = new FormData()
  datos.append('imagen', archivo)
  const res = await fetch('/api/admin/imagenes', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: datos,
  })
  const cuerpo = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(cuerpo.error || 'No se pudo subir la imagen.')
  return cuerpo.ruta
}
