import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCarrito } from '../lib/carrito'
import { useSesion } from '../lib/sesion'
import { consultar } from '../lib/graphql'
import { formatoPrecio, IMAGEN_VACIA, urlImagen } from '../lib/formato'

// El stock puede cambiar mientras el producto está en el carrito, así que se
// consulta de nuevo aquí. Es solo un aviso: el backend lo vuelve a revisar al pagar.
const STOCK = `
  query Stock($ids: [Int!]!) {
    productos(where: { id: { _in: $ids } }) { id stock }
  }
`

const unidades = (n) => (n === 1 ? 'Solo queda 1 unidad' : `Solo quedan ${n} unidades`)

export default function Carrito() {
  const { items, cambiarCantidad, quitar, vaciar, total } = useCarrito()
  const { usuario, token } = useSesion()
  const [stock, setStock] = useState({})
  // Líneas en las que el comprador intentó pasar del stock (clave id-talla).
  const [enLimite, setEnLimite] = useState({})

  const ids = [...new Set(items.map((i) => i.id))].sort((a, b) => a - b).join(',')
  useEffect(() => {
    if (!ids) return
    let vigente = true
    consultar(STOCK, { ids: ids.split(',').map(Number) }, token)
      .then((d) => vigente && setStock(Object.fromEntries(d.productos.map((p) => [p.id, p.stock]))))
      .catch(() => {}) // sin datos de stock no se muestra aviso; el pago lo valida igual
    return () => { vigente = false }
  }, [ids, token])

  // El stock es por producto (todas las tallas juntas).
  const pedidoPorProducto = {}
  for (const i of items) pedidoPorProducto[i.id] = (pedidoPorProducto[i.id] ?? 0) + i.cantidad
  const faltaStock = (id) => stock[id] !== undefined && pedidoPorProducto[id] > stock[id]
  const hayFaltantes = items.some((i) => faltaStock(i.id))

  // Lo máximo que puede llevar esta línea, descontando las otras tallas del mismo producto.
  const maximo = (i) =>
    stock[i.id] === undefined ? undefined : Math.max(1, stock[i.id] - (pedidoPorProducto[i.id] - i.cantidad))

  function alCambiar(i, valor) {
    const clave = `${i.id}-${i.talla}`
    const tope = maximo(i)
    let cantidad = Math.max(1, Number(valor) || 1)
    const pasa = tope !== undefined && cantidad > tope
    if (pasa) cantidad = tope
    setEnLimite((actual) => ({ ...actual, [clave]: pasa }))
    cambiarCantidad(i.id, i.talla, cantidad)
  }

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
              // Sin atributo max a propósito: con max, el navegador frena la flecha y el
              // clic en el tope sin avisar. Así llega a onChange, se corrige y se muestra el aviso.
              value={i.cantidad}
              onChange={(e) => alCambiar(i, e.target.value)}
              aria-label={`Cantidad de ${i.nombre}`}
              aria-invalid={faltaStock(i.id) || enLimite[`${i.id}-${i.talla}`]}
            />
            <span className="linea-subtotal">{formatoPrecio(i.precio * i.cantidad)}</span>
            <button className="enlace-boton" onClick={() => quitar(i.id, i.talla)}>Quitar</button>
            {(faltaStock(i.id) || enLimite[`${i.id}-${i.talla}`]) && (
              <p className="sin-stock linea-aviso" role="alert">
                {stock[i.id] <= 0
                  ? 'No hay stock suficiente: este producto se agotó.'
                  : `No hay stock suficiente. ${unidades(stock[i.id])}${
                      pedidoPorProducto[i.id] > i.cantidad ? ' (contando todas las tallas)' : ''
                    }.`}
              </p>
            )}
          </li>
        ))}
      </ul>

      <div className="resumen">
        <button className="enlace-boton" onClick={vaciar}>Vaciar carrito</button>
        <p className="total">Total: <strong>{formatoPrecio(total)}</strong></p>
        {hayFaltantes ? (
          <span className="boton deshabilitado" aria-disabled="true">Ajusta las cantidades para pagar</span>
        ) : usuario ? (
          <Link to="/pago" className="boton">Continuar al pago</Link>
        ) : (
          <Link to="/login" state={{ desde: '/carrito' }} className="boton">
            Inicia sesión para pagar
          </Link>
        )}
      </div>
    </section>
  )
}
