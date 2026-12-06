import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useHasura } from '../../lib/useHasura'
import { formatoPrecio, IMAGEN_VACIA, urlImagen } from '../../lib/formato'

const LISTA = `
  query ProductosAdmin {
    productos(order_by: { id: desc }) {
      id nombre categoria precio stock estado destacado imagen
      tallas { talla }
    }
  }
`
const CAMBIAR_ESTADO = `
  mutation CambiarEstado($id: Int!, $estado: String!) {
    update_productos_by_pk(pk_columns: { id: $id }, _set: { estado: $estado }) { id }
  }
`
const ELIMINAR = `
  mutation Eliminar($id: Int!) {
    delete_productos_by_pk(id: $id) { id }
  }
`

export default function Productos() {
  const hasura = useHasura()
  const [productos, setProductos] = useState(null)
  const [error, setError] = useState('')

  const cargar = useCallback(() => {
    hasura(LISTA).then((d) => setProductos(d.productos)).catch((e) => setError(e.message))
  }, [hasura])

  useEffect(cargar, [cargar])

  async function ejecutar(query, variables) {
    setError('')
    try {
      await hasura(query, variables)
      cargar()
    } catch (e) {
      setError(e.message)
    }
  }

  function eliminar(p) {
    if (confirm(`¿Eliminar "${p.nombre}"? Esta acción no se puede deshacer.`)) {
      ejecutar(ELIMINAR, { id: p.id })
    }
  }

  return (
    <>
      <div className="admin-titulo">
        <h1>Productos</h1>
        <Link to="/admin/productos/nuevo" className="boton">+ Nuevo producto</Link>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!productos ? (
        <p className="mensaje">Cargando…</p>
      ) : (
        <table className="tabla">
          <thead>
            <tr>
              <th></th><th>Nombre</th><th>Categoría</th><th>Precio</th>
              <th>Stock</th><th>Tallas</th><th>Estado</th><th></th>
            </tr>
          </thead>
          <tbody>
            {productos.map((p) => (
              <tr key={p.id} className={p.estado === 'inactivo' ? 'apagado' : ''}>
                <td>
                  <img
                    className="miniatura"
                    src={urlImagen(p.imagen)}
                    alt=""
                    onError={(e) => { e.currentTarget.src = IMAGEN_VACIA }}
                  />
                </td>
                <td>{p.nombre}{p.destacado && <span className="etiqueta">Destacado</span>}</td>
                <td>{p.categoria}</td>
                <td>{formatoPrecio(p.precio)}</td>
                <td>{p.stock}</td>
                <td>{p.tallas.map((t) => t.talla).join(', ')}</td>
                <td>
                  <button
                    className={`estado estado-${p.estado}`}
                    title="Clic para cambiar"
                    onClick={() =>
                      ejecutar(CAMBIAR_ESTADO, {
                        id: p.id,
                        estado: p.estado === 'activo' ? 'inactivo' : 'activo',
                      })
                    }
                  >
                    {p.estado}
                  </button>
                </td>
                <td className="acciones">
                  <Link to={`/admin/productos/${p.id}`}>Editar</Link>
                  <button className="enlace-boton peligro" onClick={() => eliminar(p)}>Eliminar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
