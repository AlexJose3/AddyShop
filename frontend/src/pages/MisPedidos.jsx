import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useHasura } from '../lib/useHasura'
import { useSesion } from '../lib/sesion'
import { formatoPrecio } from '../lib/formato'

// Hasura (rol "user") solo devuelve los pedidos cuyo usuario_id es el del
// token: no hace falta filtrar aquí, y no se pueden ver pedidos ajenos.
const MIS_PEDIDOS = `
  query MisPedidos {
    pedidos(order_by: { fecha: desc }) {
      id total estado fecha wompi_referencia
      nombre_envio direccion_envio ciudad_envio
      detalles { id talla cantidad precio producto { nombre } }
    }
  }
`
const ETIQUETAS = { pendiente: 'Pendiente de pago', pagado: 'Pagado', fallido: 'Pago rechazado', cancelado: 'Cancelado' }

export default function MisPedidos() {
  const { usuario } = useSesion()
  const hasura = useHasura()
  const [pedidos, setPedidos] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!usuario) return
    hasura(MIS_PEDIDOS).then((d) => setPedidos(d.pedidos)).catch((e) => setError(e.message))
  }, [usuario, hasura])

  if (!usuario) return <Navigate to="/login" state={{ desde: '/mis-pedidos' }} replace />
  if (error) return <p className="mensaje error">{error}</p>
  if (!pedidos) return <p className="mensaje">Cargando tus pedidos…</p>

  return (
    <section className="carrito">
      <h1>Mis pedidos</h1>
      {pedidos.length === 0 ? (
        <p className="mensaje">
          Todavía no tienes pedidos. <Link to="/catalogo">Ir al catálogo</Link>
        </p>
      ) : (
        <ul className="lista-pedidos">
          {pedidos.map((p) => (
            <li key={p.id} className="pedido">
              <div className="pedido-cabecera">
                <strong>Pedido #{p.id}</strong>
                <span>{new Date(p.fecha).toLocaleDateString('es-CO', { dateStyle: 'long' })}</span>
                <span className={`estado estado-${p.estado}`}>{ETIQUETAS[p.estado] ?? p.estado}</span>
                <strong>{formatoPrecio(p.total)}</strong>
              </div>
              <ul className="pedido-lineas">
                {p.detalles.map((d) => (
                  <li key={d.id}>
                    {d.cantidad} × {d.producto?.nombre ?? 'Producto no disponible'} ({d.talla}) —{' '}
                    {formatoPrecio(d.precio * d.cantidad)}
                  </li>
                ))}
              </ul>
              <p className="ayuda">
                Envío a {p.nombre_envio}, {p.direccion_envio}, {p.ciudad_envio}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
