import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { destinoTrasEntrar, useSesion } from '../lib/sesion'
import { REGLAS_PASSWORD } from '../lib/password'
import { POLITICA_VERSION } from '../lib/tienda'

const VACIO = { nombre: '', correo: '', telefono: '', password: '', confirmar: '' }

export default function Registro() {
  const { usuario, registrarse } = useSesion()
  const navigate = useNavigate()
  const desde = useLocation().state?.desde
  const [datos, setDatos] = useState(VACIO)
  const [autoriza, setAutoriza] = useState(false)
  const [error, setError] = useState({ mensaje: '', campo: '' })
  const [enviando, setEnviando] = useState(false)

  if (usuario) return <Navigate to={destinoTrasEntrar(desde, usuario)} replace />

  const cambiar = (campo) => (e) => setDatos({ ...datos, [campo]: e.target.value })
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
      const nuevo = await registrarse({ ...datos, politicaVersion: autoriza ? POLITICA_VERSION : '' })
      navigate(destinoTrasEntrar(desde, nuevo), { replace: true })
    } catch (err) {
      setError({ mensaje: err.message, campo: err.campo || '' })
    } finally {
      setEnviando(false)
    }
  }

  // Marca en rojo el campo que falló y lo anuncia a lectores de pantalla.
  const props = (campo) => ({
    value: datos[campo],
    onChange: cambiar(campo),
    'aria-invalid': error.campo === campo || undefined,
    required: true,
  })

  return (
    <section className="tarjeta-form">
      
      <h1>Crear cuenta</h1>
      <form onSubmit={alEnviar}>
        <label>
          Nombre
          <input {...props('nombre')} autoComplete="name" maxLength={100} />
        </label>
        <label>
          Correo electrónico
          <input {...props('correo')} type="email" autoComplete="email" maxLength={150} />
        </label>
        <label>
          Celular
          <input
            {...props('telefono')}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            pattern="\d{10}"
            maxLength={10}
            title="10 dígitos, sin espacios"
            placeholder="3001234567"
          />
        </label>
        <label>
          Contraseña
          <input {...props('password')} type="password" autoComplete="new-password" maxLength={72} />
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
          <input {...props('confirmar')} type="password" autoComplete="new-password" maxLength={72} />
        </label>
        {noCoinciden && <p className="error">Las contraseñas no coinciden.</p>}

        {/* Sin marcar por defecto: la ley pide una autorización expresa.
            Los enlaces abren otra pestaña para no perder lo escrito. */}
        <label className="casilla">
          <input
            type="checkbox"
            checked={autoriza}
            onChange={(e) => setAutoriza(e.target.checked)}
            aria-invalid={error.campo === 'politica' || undefined}
            required
          />
          <span>
            Autorizo el tratamiento de mis datos según la{' '}
            <Link to="/politicas/datos" target="_blank">política de datos personales</Link>.
          </span>
        </label>

        {error.mensaje && <p className="error" role="alert">{error.mensaje}</p>}
        <button className="boton" disabled={enviando}>
          {enviando ? 'Creando cuenta…' : 'Registrarme'}
        </button>
      </form>
      <p className="cambiar-form">
        ¿Ya tienes una cuenta? <Link to="/login" state={{ desde }}>Inicia sesión</Link>
      </p>
    </section>
  )
}
