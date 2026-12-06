import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const CLAVE = 'addyshop.carrito'
const CarritoContext = createContext(null)

// El carrito vive en el navegador. Los precios guardados aquí son solo para
// mostrar: al pagar, el backend debe recalcular el total con los precios de
// la base de datos (nunca confiar en lo que mande el navegador).
function leerGuardado() {
  try {
    const items = JSON.parse(localStorage.getItem(CLAVE))
    return Array.isArray(items) ? items : []
  } catch {
    return []
  }
}

export function CarritoProvider({ children }) {
  const [items, setItems] = useState(leerGuardado)

  useEffect(() => {
    localStorage.setItem(CLAVE, JSON.stringify(items))
  }, [items])

  // vaciar no cambia entre renders: se puede usar en efectos sin provocar
  // que se vuelvan a ejecutar cada vez que cambia el carrito.
  const vaciar = useCallback(() => setItems((actual) => (actual.length ? [] : actual)), [])

  const valor = useMemo(() => {
    const agregar = (producto, talla, cantidad) =>
      setItems((actual) => {
        const existe = actual.find((i) => i.id === producto.id && i.talla === talla)
        if (existe) {
          return actual.map((i) =>
            i === existe ? { ...i, cantidad: i.cantidad + cantidad } : i
          )
        }
        const { id, nombre, precio, imagen } = producto
        return [...actual, { id, nombre, precio: Number(precio), imagen, talla, cantidad }]
      })

    const cambiarCantidad = (id, talla, cantidad) =>
      setItems((actual) =>
        actual.map((i) =>
          i.id === id && i.talla === talla ? { ...i, cantidad: Math.max(1, cantidad) } : i
        )
      )

    const quitar = (id, talla) =>
      setItems((actual) => actual.filter((i) => !(i.id === id && i.talla === talla)))

    return {
      items,
      agregar,
      cambiarCantidad,
      quitar,
      vaciar,
      totalUnidades: items.reduce((s, i) => s + i.cantidad, 0),
      total: items.reduce((s, i) => s + i.precio * i.cantidad, 0),
    }
  }, [items, vaciar])

  return <CarritoContext.Provider value={valor}>{children}</CarritoContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCarrito() {
  return useContext(CarritoContext)
}
