import { useState } from 'react'
import { useSesion } from '../lib/sesion'

const CLAVE_CERRADO = 'addyshop.aviso-cerrado'

// Franja que aparece mientras el correo no esté confirmado, con un botón
// para pedir otro enlace.
export default function AvisoVerificacion() {
  const { usuario, token } = useSesion()
  const [estado, setEstado] = useState('') // '', 'enviando', 'enviado', o un mensaje de error
  // Quién cerró el aviso en esta pestaña (vuelve a salir al iniciar sesión de nuevo).
  const [cerradoPor, setCerradoPor] = useState(() => sessionStorage.getItem(CLAVE_CERRADO))

  // Solo para cuentas que sabemos sin verificar (las sesiones viejas no traen el dato).
  if (!usuario || usuario.verificado !== false) return null
  if (cerradoPor === String(usuario.id)) return null

  function cerrar() {
    sessionStorage.setItem(CLAVE_CERRADO, String(usuario.id))
    setCerradoPor(String(usuario.id))
  }

  async function reenviar() {
    setEstado('enviando')
    try {
      const res = await fetch('/api/auth/reenviar-verificacion', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const datos = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(datos.error || 'No se pudo enviar el correo.')
      setEstado('enviado')
    } catch (err) {
      setEstado(err.message)
    }
  }

  return (
    <div className="aviso-verificacion" role="status">
      <span>Confirma tu correo: te enviamos un enlace. Revisa también la carpeta de spam.</span>
      {estado === 'enviado' ? (
        <strong>¡Listo! Te enviamos un enlace nuevo.</strong>
      ) : (
        <button className="enlace-boton" onClick={reenviar} disabled={estado === 'enviando'}>
          {estado === 'enviando' ? 'Enviando…' : 'Reenviar correo'}
        </button>
      )}
      {estado && !['enviando', 'enviado'].includes(estado) && <span className="aviso-error">{estado}</span>}
      <button className="aviso-cerrar" onClick={cerrar} aria-label="Cerrar aviso">✕</button>
    </div>
  )
}
