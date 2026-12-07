import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { destinoTrasEntrar, useSesion } from '../lib/sesion'

export default function Login() {
  const { usuario, iniciarSesion } = useSesion()
  const navigate = useNavigate()
  const desde = useLocation().state?.desde
  const [identificador, setIdentificador] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (usuario) return <Navigate to={destinoTrasEntrar(desde, usuario)} replace />

  async function alEnviar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      const nuevo = await iniciarSesion(identificador.trim(), password)
      navigate(destinoTrasEntrar(desde, nuevo), { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section className="tarjeta-form">
      <h1>Iniciar sesión</h1>
      <form onSubmit={alEnviar}>
        <label>
          Correo o celular
          <input
            value={identificador}
            onChange={(e) => setIdentificador(e.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label>
          Contraseña
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <Link to="/olvide-contrasena" className="olvide-enlace">¿Olvidaste tu contraseña?</Link>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      <p className="cambiar-form">
        ¿No tienes cuenta? <Link to="/registro" state={{ desde }}>Regístrate</Link>
      </p>
    </section>
  )
}
