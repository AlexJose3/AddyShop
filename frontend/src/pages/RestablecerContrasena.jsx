import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { REGLAS_PASSWORD } from '../lib/password'

// Página a la que lleva el enlace del correo: /restablecer?token=...
export default function RestablecerContrasena() {
  const [params] = useSearchParams()
  // Se lee una sola vez: después se quita de la barra de direcciones.
  const [token] = useState(() => params.get('token') || '')
  const [datos, setDatos] = useState({ password: '', confirmar: '' })
  const [error, setError] = useState({ mensaje: '', campo: '' })
  const [estado, setEstado] = useState(token ? 'form' : 'invalido')
  const [enviando, setEnviando] = useState(false)

  // Saca el token de la URL para que no quede en el historial ni se
  // filtre a otras páginas (cabecera Referer).
  useEffect(() => {
    if (token) window.history.replaceState(null, '', '/restablecer')
  }, [token])

  const reglasCumplidas = REGLAS_PASSWORD.map(([, cumple]) => cumple(datos.password))
  const noCoinciden = datos.confirmar !== '' && datos.confirmar !== datos.password

  async function alEnviar(e) {
    e.preventDefault()
    if (reglasCumplidas.includes(false)) {
      return setError({ mensaje: 'La contraseña no cumple todos los requisitos.', campo: 'password' })
    }
    if (noCoinciden) return setError({ mensaje: 'Las contraseñas no coinciden.', campo: 'confirmar' })

    setError({ mensaje: '', campo: '' })
    setEnviando(true)
    try {
      const res = await fetch('/api/auth/restablecer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, ...datos }),
      })
      const cuerpo = await res.json().catch(() => ({}))
      if (res.status === 410 || (res.status === 400 && !cuerpo.campo)) {
        setError({ mensaje: cuerpo.error || 'El enlace no es válido.', campo: '' })
        return setEstado('invalido')
      }
      if (!res.ok) return setError({ mensaje: cuerpo.error || 'No se pudo cambiar la contraseña.', campo: cuerpo.campo || '' })
      setEstado('ok')
    } catch {
      setError({ mensaje: 'No se pudo conectar con el servidor.', campo: '' })
    } finally {
      setEnviando(false)
    }
  }

  if (estado !== 'form') {
    const ok = estado === 'ok'
    return (
      <section className={`resultado resultado-${ok ? 'pagado' : 'fallido'}`}>
        <div className="resultado-icono" aria-hidden="true">{ok ? '✓' : '✕'}</div>
        <h1>{ok ? '¡Contraseña actualizada!' : 'El enlace no sirve'}</h1>
        <p>
          {ok
            ? 'Ya puedes iniciar sesión con tu nueva contraseña.'
            : error.mensaje || 'El enlace está incompleto. Ábrelo de nuevo desde el correo o pide uno nuevo.'}
        </p>
        <div className="resultado-acciones">
          {ok ? (
            <Link to="/login" className="boton">Iniciar sesión</Link>
          ) : (
            <Link to="/olvide-contrasena" className="boton">Pedir un enlace nuevo</Link>
          )}
        </div>
      </section>
    )
  }

  const props = (campo) => ({
    value: datos[campo],
    onChange: (e) => setDatos({ ...datos, [campo]: e.target.value }),
    'aria-invalid': error.campo === campo || undefined,
    type: 'password',
    autoComplete: 'new-password',
    maxLength: 72,
    required: true,
  })

  return (
    <section className="tarjeta-form">
      <h1>Nueva contraseña</h1>
      <form onSubmit={alEnviar}>
        <label>
          Nueva contraseña
          <input {...props('password')} autoFocus />
        </label>
        {datos.password && (
          <ul className="reglas-password" aria-label="Requisitos de la contraseña">
            {REGLAS_PASSWORD.map(([texto], i) => (
              <li key={texto} className={reglasCumplidas[i] ? 'cumple' : ''}>
                {reglasCumplidas[i] ? '✓' : '○'} {texto}
              </li>
            ))}
          </ul>
        )}
        <label>
          Confirmar contraseña
          <input {...props('confirmar')} />
        </label>
        {noCoinciden && <p className="error">Las contraseñas no coinciden.</p>}
        {error.mensaje && <p className="error" role="alert">{error.mensaje}</p>}
        <button className="boton" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Guardar contraseña'}
        </button>
      </form>
    </section>
  )
}
