import { Link } from 'react-router-dom'
import { useCarrito } from '../lib/carrito'
import { useSesion } from '../lib/sesion'
import { formatoPrecio, IMAGEN_VACIA, urlImagen } from '../lib/formato'

export default function Carrito() {
  const { items, cambiarCantidad, quitar, vaciar, total } = useCarrito()
  const { usuario } = useSesion()

  if (items.length === 0) {
    return (
      <section className="carrito vacio">
        <h1>Tu carrito está vacío</h1>
        <Link to="/catalogo" className="boton">Ir al catálogo</Link>
      </section>
    )
  }

  return (
    <section className="carrito">
      <h1>Tu carrito</h1>
      <ul className="lineas">
        {items.map((i) => (
          <li key={`${i.id}-${i.talla}`} className="linea">
            <img
              src={urlImagen(i.imagen)}
              alt=""
              onError={(e) => { e.currentTarget.src = IMAGEN_VACIA }}
            />
            <div className="linea-info">
              <strong>{i.nombre}</strong>
              <span>Talla {i.talla} · {formatoPrecio(i.precio)}</span>
            </div>
            <input
              type="number"
              min="1"
              value={i.cantidad}
              onChange={(e) => cambiarCantidad(i.id, i.talla, Number(e.target.value) || 1)}
              aria-label={`Cantidad de ${i.nombre}`}
            />
            <span className="linea-subtotal">{formatoPrecio(i.precio * i.cantidad)}</span>
            <button className="enlace-boton" onClick={() => quitar(i.id, i.talla)}>Quitar</button>
          </li>
        ))}
      </ul>

      <div className="resumen">
        <button className="enlace-boton" onClick={vaciar}>Vaciar carrito</button>
        <p className="total">Total: <strong>{formatoPrecio(total)}</strong></p>
        {usuario ? (
          <button className="boton" disabled title="El pago con Wompi es el siguiente paso de la migración">
            Pagar (próximamente)
          </button>
        ) : (
          <Link to="/login" state={{ desde: '/carrito' }} className="boton">
            Inicia sesión para pagar
          </Link>
        )}
      </div>
    </section>
  )
}
