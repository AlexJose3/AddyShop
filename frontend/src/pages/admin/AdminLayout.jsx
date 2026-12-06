import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useSesion } from '../../lib/sesion'

// Ocultar el panel es solo comodidad: la protección real la dan los
// permisos de Hasura (rol tienda_admin) y el middleware soloAdmin del backend.
export default function AdminLayout() {
  const { usuario, esAdmin } = useSesion()
  const { pathname } = useLocation()

  if (!usuario) return <Navigate to="/login" state={{ desde: pathname }} replace />
  if (!esAdmin) return <p className="mensaje error">No tienes permiso para ver esta página.</p>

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
