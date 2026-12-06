import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useSesion } from '../../lib/sesion'

// Ocultar el panel es solo comodidad: la protección real la dan los
// permisos de Hasura (rol tienda_admin) y el middleware soloAdmin del backend.
export default function AdminLayout() {
  const { usuario, esAdmin } = useSesion()
  const { pathname } = useLocation()

  if (!usuario) return <Navigate to="/login" state={{ desde: pathname }} replace />
  if (!esAdmin) {
    return (
      <section className="mensaje">
        <h1>Esta sección es solo para administradores</h1>
        <p>Tu cuenta ({usuario.nombre}) no tiene acceso al panel.</p>
        <Link to="/catalogo" className="boton">Ir al catálogo</Link>
      </section>
    )
  }

  return (
    <div className="admin">
      <aside className="admin-menu">
        <h2>Panel</h2>
        <NavLink to="/admin" end>Resumen</NavLink>
        <NavLink to="/admin/productos">Productos</NavLink>
        <NavLink to="/admin/pedidos">Pedidos</NavLink>
        <NavLink to="/admin/usuarios">Usuarios</NavLink>
      </aside>
      <section className="admin-contenido">
        <Outlet />
      </section>
    </div>
  )
}
