import { startTransition, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useCarrito } from '../lib/carrito'
import { useSesion } from '../lib/sesion'
import { POLITICAS } from '../lib/politicas'
import { WHATSAPP_ENLACE } from '../lib/tienda'
import AvisoVerificacion from './AvisoVerificacion'

function IconoCarrito() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        fill="currentColor"
        d="M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM3 2h2.6l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 1.9-1.4L22 6H6.4L5.9 4H3V2Z"
      />
    </svg>
  )
}

export default function Layout() {
  const { totalUnidades } = useCarrito()
  const { usuario, esAdmin, cerrarSesion } = useSesion()
  const [menuAbierto, setMenuAbierto] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()

  // React Router hace la navegación como "transición" (baja prioridad).
  // Si la sesión se borrara aparte, el panel admin alcanzaría a ver "sin sesión"
  // y mandaría al login. Dentro de la misma transición, ambos cambios van juntos.
  function salir() {
    startTransition(() => {
      navigate('/', { replace: true })
      cerrarSesion()
    })
  }
  const enInicio = pathname === '/'

  return (
    <div className={enInicio ? 'pagina pagina-inicio' : 'pagina'}>
      <header className="cabecera" onKeyDown={(e) => { if (e.key === 'Escape') setMenuAbierto(false) }}>
        <div className="logo">
          <button
            className="menu-toggle"
            aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuAbierto}
            aria-controls="menu-principal"
            onClick={() => setMenuAbierto((v) => !v)}
          >
            {menuAbierto ? '✕' : '☰'}
          </button>
          <Link to="/" className="logo-texto">
            <span className="addy">Addy</span>
            <span className="shop">Shop</span>
          </Link>
        </div>

        <nav>
          <ul id="menu-principal" className={menuAbierto ? 'mostrar' : ''} onClick={() => setMenuAbierto(false)}>
            <li><NavLink to="/" end>Inicio</NavLink></li>
            <li><NavLink to="/catalogo">Catálogo</NavLink></li>
            <li>
              <NavLink to="/carrito" className="enlace-carrito" aria-label="Carrito">
                <IconoCarrito />
                {totalUnidades > 0 && <span className="contador">{totalUnidades}</span>}
              </NavLink>
            </li>
            {usuario ? (
              <>
                {/* React escapa el texto: el nombre no puede inyectar HTML */}
                <li><NavLink to="/mis-pedidos">Mis pedidos</NavLink></li>
                {esAdmin && <li><NavLink to="/admin">Panel admin</NavLink></li>}
                <li className="bienvenida">Hola, {usuario.nombre}</li>
                <li><button className="enlace-boton" onClick={salir}>Cerrar sesión</button></li>
              </>
            ) : (
              <li><NavLink to="/login" className="boton-sesion">Iniciar sesión</NavLink></li>
            )}
          </ul>
        </nav>
      </header>

      <AvisoVerificacion />
      <main>
        <Outlet />
      </main>

      <footer className="pie">
        <nav className="pie-politicas" aria-label="Políticas de la tienda">
          {POLITICAS.map((p) => <Link key={p.slug} to={`/politicas/${p.slug}`}>{p.corto}</Link>)}
          <a href="https://www.sic.gov.co" target="_blank" rel="noreferrer">Superintendencia de Industria y Comercio</a>
        </nav>
        <a href={`https://wa.me/${WHATSAPP_ENLACE}`} target="_blank" rel="noreferrer">WhatsApp</a>
        <a href="https://www.facebook.com/Addypalenshop" target="_blank" rel="noreferrer">Facebook</a>
        <a href="https://www.instagram.com/addy__shop" target="_blank" rel="noreferrer">Instagram</a>
      </footer>
    </div>
  )
}
