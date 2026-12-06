import { useCallback, useEffect, useState } from 'react'
import { useHasura } from '../../lib/useHasura'
import { useSesion } from '../../lib/sesion'

const LISTA = `
  query UsuariosAdmin {
    users(order_by: { id: desc }) { id username email phone rol verified created_at }
  }
`
// Solo se editan datos de perfil y rol. Contraseñas y tokens no se tocan
// desde aquí: eso lo maneja el backend.
const ACTUALIZAR = `
  mutation ActualizarUsuario($id: Int!, $cambios: users_set_input!) {
    update_users_by_pk(pk_columns: { id: $id }, _set: $cambios) { id }
  }
`
const ELIMINAR = `
  mutation EliminarUsuario($id: Int!) {
    delete_users_by_pk(id: $id) { id }
  }
`

function FilaUsuario({ u, esYo, alGuardar, alEliminar }) {
  const [editando, setEditando] = useState(false)
  const [datos, setDatos] = useState({ username: u.username, email: u.email, phone: u.phone ?? '', rol: u.rol })
  const cambiar = (campo) => (e) => setDatos({ ...datos, [campo]: e.target.value })

  async function guardar() {
    const ok = await alGuardar(u.id, {
      username: datos.username.trim(),
      email: datos.email.trim().toLowerCase(),
      phone: datos.phone.trim() || null,
      rol: datos.rol,
    })
    if (ok) setEditando(false)
  }

  if (!editando) {
    return (
      <tr>
        <td>{u.id}</td>
        <td>{u.username}{esYo && <span className="etiqueta">Tú</span>}</td>
        <td>{u.email}{!u.verified && <span className="etiqueta gris">Sin verificar</span>}</td>
        <td>{u.phone || '—'}</td>
        <td><span className={`estado estado-${u.rol}`}>{u.rol}</span></td>
        <td className="acciones">
          <button className="enlace-boton" onClick={() => setEditando(true)}>Editar</button>
          {!esYo && <button className="enlace-boton peligro" onClick={() => alEliminar(u)}>Eliminar</button>}
        </td>
      </tr>
    )
  }

  return (
    <tr className="editando">
      <td>{u.id}</td>
      <td><input value={datos.username} onChange={cambiar('username')} aria-label="Nombre" /></td>
      <td><input type="email" value={datos.email} onChange={cambiar('email')} aria-label="Correo" /></td>
      <td><input value={datos.phone} onChange={cambiar('phone')} aria-label="Teléfono" /></td>
      <td>
        {/* No puedes quitarte el rol admin a ti mismo y quedarte sin acceso */}
        <select value={datos.rol} onChange={cambiar('rol')} disabled={esYo} aria-label="Rol">
          <option value="usuario">usuario</option>
          <option value="admin">admin</option>
        </select>
      </td>
      <td className="acciones">
        <button className="enlace-boton" onClick={guardar}>Guardar</button>
        <button className="enlace-boton" onClick={() => setEditando(false)}>Cancelar</button>
      </td>
    </tr>
  )
}

export default function Usuarios() {
  const hasura = useHasura()
  const { usuario } = useSesion()
  const [usuarios, setUsuarios] = useState(null)
  const [error, setError] = useState('')

  const cargar = useCallback(() => {
    hasura(LISTA).then((d) => setUsuarios(d.users)).catch((e) => setError(e.message))
  }, [hasura])

  useEffect(cargar, [cargar])

  async function guardar(id, cambios) {
    setError('')
    try {
      await hasura(ACTUALIZAR, { id, cambios })
      cargar()
      return true
    } catch (e) {
      setError(e.message)
      return false
    }
  }

  async function eliminar(u) {
    if (!confirm(`¿Eliminar a ${u.username} (${u.email})? Esta acción no se puede deshacer.`)) return
    setError('')
    try {
      await hasura(ELIMINAR, { id: u.id })
      cargar()
    } catch (e) {
      setError(e.message)
    }
  }

  if (!usuarios) return error ? <p className="error">{error}</p> : <p className="mensaje">Cargando…</p>

  return (
    <>
      <h1>Usuarios</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <table className="tabla">
        <thead>
          <tr><th>#</th><th>Nombre</th><th>Correo</th><th>Teléfono</th><th>Rol</th><th></th></tr>
        </thead>
        <tbody>
          {usuarios.map((u) => (
            <FilaUsuario
              key={u.id}
              u={u}
              esYo={u.id === usuario.id}
              alGuardar={guardar}
              alEliminar={eliminar}
            />
          ))}
        </tbody>
      </table>
    </>
  )
}
