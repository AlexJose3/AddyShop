import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { CarritoProvider } from './lib/carrito'
import { SesionProvider } from './lib/sesion'
import Carrito from './pages/Carrito'
import Catalogo from './pages/Catalogo'
import Inicio from './pages/Inicio'
import Login from './pages/Login'
import Registro from './pages/Registro'
import Pago from './pages/Pago'
import Politica from './pages/Politica'
import PagoResultado from './pages/PagoResultado'
import MisPedidos from './pages/MisPedidos'
import Verificar from './pages/Verificar'
import OlvideContrasena from './pages/OlvideContrasena'
import RestablecerContrasena from './pages/RestablecerContrasena'
import AdminLayout from './pages/admin/AdminLayout'
import Dashboard from './pages/admin/Dashboard'
import Pedidos from './pages/admin/Pedidos'
import ProductoForm from './pages/admin/ProductoForm'
import Productos from './pages/admin/Productos'
import Usuarios from './pages/admin/Usuarios'

function NoEncontrada() {
  return (
    <section className="mensaje">
      <h1>Página no encontrada</h1>
      <Link to="/" className="boton">Volver al inicio</Link>
    </section>
  )
}

export default function App() {
  return (
    <SesionProvider>
      <CarritoProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Inicio />} />
              <Route path="catalogo" element={<Catalogo />} />
              <Route path="carrito" element={<Carrito />} />
              <Route path="login" element={<Login />} />
              <Route path="registro" element={<Registro />} />
              <Route path="pago" element={<Pago />} />
              <Route path="pago/resultado" element={<PagoResultado />} />
              <Route path="mis-pedidos" element={<MisPedidos />} />
              <Route path="verificar" element={<Verificar />} />
              <Route path="olvide-contrasena" element={<OlvideContrasena />} />
              <Route path="restablecer" element={<RestablecerContrasena />} />
              <Route path="politicas/:slug" element={<Politica />} />
              <Route path="admin" element={<AdminLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="productos" element={<Productos />} />
                <Route path="productos/nuevo" element={<ProductoForm />} />
                <Route path="productos/:id" element={<ProductoForm key="editar" />} />
                <Route path="pedidos" element={<Pedidos />} />
                <Route path="usuarios" element={<Usuarios />} />
              </Route>
              <Route path="*" element={<NoEncontrada />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </CarritoProvider>
    </SesionProvider>
  )
}
