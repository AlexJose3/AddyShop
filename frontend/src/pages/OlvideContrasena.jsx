import { useState } from 'react'
import { Link } from 'react-router-dom'

// Pide el enlace de recuperación. El servidor responde lo mismo exista o no
// la cuenta, así que aquí siempre se muestra el mismo mensaje.
export default function OlvideContrasena() {
  const [correo, setCorreo] = useState('')
  const [error, setError] = useState('')
  const [listo, setListo] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function alEnviar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      const res = await fetch('/api/auth/olvide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ correo: correo.trim() }),
      })
      const datos = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(datos.error || 'No se pudo enviar el enlace. Intenta más tarde.')
      setListo(datos.mensaje)
    } catch (err) {
      setError(err.message === 'Failed to fetch' ? 'No se pudo conectar con el servidor.' : err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section className="tarjeta-form">
      <h1>Recuperar contraseña</h1>
      {listo ? (
        <>
          <p className="aviso-ok" role="status">{listo}</p>
          <p className="ayuda-form">El enlace vence en 1 hora. Si no te llega, puedes pedir otro.</p>
          <button type="button" className="enlace-boton" onClick={() => setListo('')}>
            Enviar otro enlace
          </button>
        </>
      ) : (
        <form onSubmit={alEnviar}>
          <p className="ayuda-form">
            Escribe el correo con el que te registraste y te enviaremos un enlace para crear una nueva contraseña.
          </p>
          <label>
            Correo electrónico
            <input
              type="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              autoComplete="email"
              maxLength={150}
              required
            />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="boton" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar enlace'}
          </button>
        </form>
      )}
      <p className="cambiar-form">
        ¿La recordaste? <Link to="/login">Inicia sesión</Link>
      </p>
    </section>
  )
}
