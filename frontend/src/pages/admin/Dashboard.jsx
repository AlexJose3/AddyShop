import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useHasura } from '../../lib/useHasura'
import { formatoPrecio } from '../../lib/formato'

const RESUMEN = `
  query Resumen {
    productos { id estado stock }
    users { id }
    pedidos(order_by: { fecha: desc }) {
      id total estado fecha
      user { username }
    }
  }
`

export default function Dashboard() {
  const hasura = useHasura()
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    hasura(RESUMEN).then(setDatos).catch((e) => setError(e.message))
  }, [hasura])

  if (error) return <p className="error">{error}</p>
  if (!datos) return <p className="mensaje">Cargando…</p>

  const { productos, users, pedidos } = datos
  const pagados = pedidos.filter((p) => p.estado === 'pagado')
  const tarjetas = [
    { titulo: 'Productos activos', valor: productos.filter((p) => p.estado === 'activo').length },
    { titulo: 'Sin stock', valor: productos.filter((p) => p.stock <= 0).length },
    { titulo: 'Usuarios', valor: users.length },
    { titulo: 'Pedidos pendientes', valor: pedidos.filter((p) => p.estado === 'pendiente').length },
    { titulo: 'Pedidos pagados', valor: pagados.length },
    { titulo: 'Ventas pagadas', valor: formatoPrecio(pagados.reduce((s, p) => s + Number(p.total), 0)) },
  ]

  return (
    <>
      <h1>Resumen</h1>
      <div className="tarjetas">
        {tarjetas.map((t) => (
          <div key={t.titulo} className="tarjeta">
            <span>{t.titulo}</span>
            <strong>{t.valor}</strong>
          </div>
        ))}
      </div>

      <h2>Últimos pedidos</h2>
      {pedidos.length === 0 ? (
        <p className="mensaje">Todavía no hay pedidos.</p>
      ) : (
        <table className="tabla">
          <thead>
            <tr><th>#</th><th>Cliente</th><th>Total</th><th>Fecha</th><th>Estado</th></tr>
          </thead>
          <tbody>
            {pedidos.slice(0, 5).map((p) => (
              <tr key={p.id}>
                <td>{p.id}</td>
                <td>{p.user?.username}</td>
                <td>{formatoPrecio(p.total)}</td>
                <td>{new Date(p.fecha).toLocaleString('es-CO')}</td>
                <td><span className={`estado estado-${p.estado}`}>{p.estado}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p><Link to="/admin/pedidos">Ver todos los pedidos →</Link></p>
    </>
  )
}
