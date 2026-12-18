import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useCarrito } from '../lib/carrito'
import { useSesion } from '../lib/sesion'
import { formatoPrecio } from '../lib/formato'

const CIUDADES_SUGERIDAS = ['Bogotá', 'Medellín', 'Cali', 'Barranquilla', 'Cartagena', 'Bucaramanga']

export default function Pago() {
  const { items, total } = useCarrito()
  const { usuario, token, cerrarSesion } = useSesion()
  const [envio, setEnvio] = useState({
    nombre: usuario?.nombre ?? '',
    direccion: '',
    ciudad: '',
    codigoPostal: '',
    telefono: '',
  })
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (!usuario) return <Navigate to="/login" state={{ desde: '/pago' }} replace />
  if (items.length === 0) return <Navigate to="/carrito" replace />

  const cambiar = (campo) => (e) => setEnvio({ ...envio, [campo]: e.target.value })

  async function pagar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      // Solo se manda qué producto, talla y cuántos. El precio y el total
      // los calcula el backend con la base de datos.
      const res = await fetch('/api/pedidos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          items: items.map(({ id, talla, cantidad }) => ({ id, talla, cantidad })),
          envio,
        }),
      })
      const datos = await res.json().catch(() => ({}))
      if (res.status === 401) {
        cerrarSesion()
        throw new Error('Tu sesión venció. Inicia sesión de nuevo para pagar.')
      }
      if (!res.ok) throw new Error(datos.error || 'No se pudo iniciar el pago.')

      // Se va a la página de Wompi. El carrito se vacía cuando el pago se aprueba.
      window.location.assign(datos.urlPago)
    } catch (err) {
      setError(err.message)
      setEnviando(false)
    }
  }

  return (
    <section className="pago">
      <h1>Finalizar compra</h1>
      <div className="pago-grid">
        <form className="tarjeta-form pago-form" onSubmit={pagar}>
          <h2>Datos de envío</h2>
          <label>
            Nombre de quien recibe
            <input value={envio.nombre} onChange={cambiar('nombre')} autoComplete="name" maxLength={150} required />
          </label>
          <label>
            Dirección
            <input value={envio.direccion} onChange={cambiar('direccion')} autoComplete="street-address" maxLength={255} placeholder="Calle 10 # 20-30, apto 401" required />
          </label>
          <div className="fila">
            <label>
              Ciudad
              <input value={envio.ciudad} onChange={cambiar('ciudad')} list="ciudades" autoComplete="address-level2" maxLength={100} required />
              <datalist id="ciudades">
                {CIUDADES_SUGERIDAS.map((c) => <option key={c} value={c} />)}
              </datalist>
            </label>
            <label>
              Código postal
              <input value={envio.codigoPostal} onChange={cambiar('codigoPostal')} autoComplete="postal-code" maxLength={20} placeholder="Opcional" />
            </label>
          </div>
          <label>
            Celular de contacto
            <input value={envio.telefono} onChange={cambiar('telefono')} type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[\d\s-]{7,20}" maxLength={20} required />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <p className="ayuda">
            Al pagar aceptas los <Link to="/politicas/terminos" target="_blank">términos y condiciones</Link> y la{' '}
            <Link to="/politicas/devoluciones" target="_blank">política de cambios y devoluciones</Link>.
          </p>
          <button className="boton" disabled={enviando}>
            {enviando ? 'Preparando el pago…' : `Pagar ${formatoPrecio(total)} con Wompi`}
          </button>
          <p className="ayuda">
            Te llevaremos a Wompi para pagar con tarjeta, PSE, Nequi u otros medios.
          </p>
        </form>

        <aside className="pago-resumen">
          <h2>Tu pedido</h2>
          <ul>
            {items.map((i) => (
              <li key={`${i.id}-${i.talla}`}>
                <span>{i.cantidad} × {i.nombre} <small>({i.talla})</small></span>
                <span>{formatoPrecio(i.precio * i.cantidad)}</span>
              </li>
            ))}
          </ul>
          <p className="pago-total"><span>Total</span><strong>{formatoPrecio(total)}</strong></p>
          <p className="ayuda">El total final lo confirma la tienda con los precios vigentes.</p>
          <Link to="/carrito">← Editar carrito</Link>
        </aside>
      </div>
    </section>
  )
}
