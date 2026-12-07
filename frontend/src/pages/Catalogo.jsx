import { useEffect, useState } from 'react'
import { consultar } from '../lib/graphql'
import { useCarrito } from '../lib/carrito'
import { useSesion } from '../lib/sesion'
import { formatoPrecio, IMAGEN_VACIA, urlImagen } from '../lib/formato'
import GuiaTallas from '../components/GuiaTallas'

// Los permisos de Hasura ya filtran estado = 'activo' para visitantes y
// usuarios; el filtro aquí es para que el admin vea lo mismo que un cliente.
const PRODUCTOS = `
  query Productos {
    productos(where: { estado: { _eq: "activo" } }, order_by: [{ destacado: desc }, { id: desc }]) {
      id nombre categoria descripcion precio precio_anterior destacado imagen stock nota_ajuste
      tallas { talla }
      medidas { talla busto cintura cadera largo }
    }
  }
`
const ORDEN_TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL']

const unidades = (n) => (n === 1 ? 'Solo queda 1 unidad' : `Solo quedan ${n} unidades`)

function Producto({ producto }) {
  const { agregar, items } = useCarrito()
  const tallas = producto.tallas
    .map((t) => t.talla)
    .sort((a, b) => ORDEN_TALLAS.indexOf(a) - ORDEN_TALLAS.indexOf(b))
  const [talla, setTalla] = useState(tallas[0] ?? '')
  const [cantidad, setCantidad] = useState(1)
  const [enLimite, setEnLimite] = useState(false)
  const [agregado, setAgregado] = useState(false)
  const [verGuia, setVerGuia] = useState(false)

  const precio = Number(producto.precio)
  const anterior = Number(producto.precio_anterior) || 0
  const descuento = anterior > precio ? Math.round((1 - precio / anterior) * 100) : 0
  const agotado = producto.stock <= 0 || tallas.length === 0
  // El stock es del producto (todas las tallas juntas), así que se cuenta
  // también lo que el comprador ya tiene en el carrito.
  const enCarrito = items
    .filter((i) => i.id === producto.id)
    .reduce((s, i) => s + i.cantidad, 0)
  const disponible = producto.stock - enCarrito
  // excede: no se puede agregar. sinStock: además mostrar el aviso (también al llegar al tope).
  const excede = !agotado && cantidad > disponible
  const sinStock = excede || (!agotado && enLimite)

  // No deja pasar del stock: si se pide más, se queda en el máximo y avisa.
  function alCambiarCantidad(valor) {
    const pedida = Math.max(1, Number(valor) || 1)
    const pasa = pedida > disponible
    setEnLimite(pasa)
    setCantidad(pasa ? Math.max(1, disponible) : pedida)
  }

  function alAgregar(e) {
    e.preventDefault()
    if (excede) return
    agregar(producto, talla, cantidad)
    setCantidad(1)
    setEnLimite(false)
    setAgregado(true)
    setTimeout(() => setAgregado(false), 1500)
  }

  return (
    <article className="producto">
      <div className="producto-imagen">
        <img
          src={urlImagen(producto.imagen)}
          alt={producto.nombre}
          loading="lazy"
          onError={(e) => { e.currentTarget.src = IMAGEN_VACIA }}
        />
        {descuento > 0 && <span className="badge-descuento">-{descuento}%</span>}
      </div>
      <h2>{producto.nombre}</h2>
      {producto.descripcion && <p className="descripcion">{producto.descripcion}</p>}
      <div className="precios">
        {anterior > 0 && <span className="precio-anterior">{formatoPrecio(anterior)}</span>}
        <span className="precio-actual">{formatoPrecio(precio)}</span>
      </div>

      <form className="compra" onSubmit={alAgregar}>
        <select value={talla} onChange={(e) => setTalla(e.target.value)} aria-label="Talla" disabled={agotado}>
          {tallas.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <input
          type="number"
          min="1"
          value={cantidad}
          onChange={(e) => alCambiarCantidad(e.target.value)}
          aria-label="Cantidad"
          aria-invalid={sinStock}
          disabled={agotado}
        />
        <button className="boton" disabled={agotado || excede}>
          {agotado ? 'Agotado' : agregado ? '¡Agregado!' : 'Agregar'}
        </button>
      </form>
      {sinStock && (
        <p className="sin-stock" role="alert">
          No hay stock suficiente. {unidades(producto.stock)}
          {enCarrito > 0 && ` y ya tienes ${enCarrito} en tu carrito`}.
        </p>
      )}
      <button type="button" className="enlace-boton guia-enlace" onClick={() => setVerGuia(true)}>
        ¿Cuál es mi talla?
      </button>
      {verGuia && <GuiaTallas producto={producto} alCerrar={() => setVerGuia(false)} />}
    </article>
  )
}

export default function Catalogo() {
  const { token } = useSesion()
  const [productos, setProductos] = useState(null)
  const [error, setError] = useState('')
  const [categoria, setCategoria] = useState('Todas')

  useEffect(() => {
    let vigente = true
    consultar(PRODUCTOS, {}, token)
      .then((d) => vigente && setProductos(d.productos))
      .catch((e) => vigente && setError(e.message))
    return () => { vigente = false }
  }, [token])

  if (error) return <p className="mensaje error">No se pudo cargar el catálogo: {error}</p>
  if (!productos) return <p className="mensaje">Cargando catálogo…</p>

  const categorias = ['Todas', ...new Set(productos.map((p) => p.categoria))]
  const visibles = categoria === 'Todas' ? productos : productos.filter((p) => p.categoria === categoria)

  return (
    <section className="catalogo">
      <div className="filtros" role="tablist" aria-label="Categorías">
        {categorias.map((c) => (
          <button
            key={c}
            role="tab"
            aria-selected={c === categoria}
            className={c === categoria ? 'filtro activo' : 'filtro'}
            onClick={() => setCategoria(c)}
          >
            {c}
          </button>
        ))}
      </div>
      {visibles.length === 0 ? (
        <p className="mensaje">No hay productos en esta categoría.</p>
      ) : (
        <div className="grilla">
          {visibles.map((p) => <Producto key={p.id} producto={p} />)}
        </div>
      )}
    </section>
  )
}
