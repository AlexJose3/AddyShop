import { useState } from 'react'
import { useSesion } from '../lib/sesion'

// Franja que aparece mientras el correo no esté confirmado, con un botón
// para pedir otro enlace.
export default function AvisoVerificacion() {
  const { usuario, token } = useSesion()
  const [estado, setEstado] = useState('') // '', 'enviando', 'enviado', o un mensaje de error

  // Solo para cuentas que sabemos sin verificar (las sesiones viejas no traen el dato).
  if (!usuario || usuario.verificado !== false) return null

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
    </div>
  )
}
