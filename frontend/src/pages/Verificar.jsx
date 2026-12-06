import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useSesion } from '../lib/sesion'

// Página a la que lleva el enlace del correo: /verificar?token=...
export default function Verificar() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const { usuario, marcarVerificado } = useSesion()
  const [estado, setEstado] = useState(token ? 'verificando' : 'error')
  const [mensaje, setMensaje] = useState(token ? '' : 'El enlace está incompleto.')
  const enviado = useRef(false)

  useEffect(() => {
    // El token es de un solo uso: evita mandarlo dos veces (modo estricto de React).
    if (!token || enviado.current) return
    enviado.current = true
    fetch('/api/auth/verificar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const datos = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(datos.error || 'No se pudo confirmar el correo.')
        marcarVerificado(datos.usuarioId)
        setEstado('ok')
      })
      .catch((err) => {
        setMensaje(err.message)
        setEstado('error')
      })
  }, [token, marcarVerificado])

  if (estado === 'verificando') return <p className="mensaje">Confirmando tu correo…</p>

  return (
    <section className={`resultado resultado-${estado === 'ok' ? 'pagado' : 'fallido'}`}>
      <div className="resultado-icono" aria-hidden="true">{estado === 'ok' ? '✓' : '✕'}</div>
      <h1>{estado === 'ok' ? '¡Correo confirmado!' : 'No pudimos confirmar tu correo'}</h1>
      <p>{estado === 'ok' ? 'Gracias. Tu cuenta quedó verificada.' : mensaje}</p>
      {estado !== 'ok' && usuario && (
        <p className="ayuda">Puedes pedir un enlace nuevo con «Reenviar correo» en la franja de arriba.</p>
      )}
      <div className="resultado-acciones">
        <Link to="/catalogo" className="boton">Ir al catálogo</Link>
        {!usuario && <Link to="/login">Iniciar sesión</Link>}
      </div>
    </section>
  )
}
