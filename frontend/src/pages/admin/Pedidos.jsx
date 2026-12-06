import { Fragment, useCallback, useEffect, useState } from 'react'
import { useHasura } from '../../lib/useHasura'
import { formatoPrecio } from '../../lib/formato'

const ESTADOS = ['pendiente', 'pagado', 'fallido', 'cancelado']

const LISTA = `
  query PedidosAdmin {
    pedidos(order_by: { fecha: desc }) {
      id total estado fecha pago_confirmado_en wompi_referencia
      nombre_envio direccion_envio ciudad_envio codigo_postal telefono_envio
      user { username email }
      detalles { id talla cantidad precio producto { nombre } }
    }
  }
`
const CAMBIAR_ESTADO = `
  mutation EstadoPedido($id: Int!, $estado: String!) {
    update_pedidos_by_pk(pk_columns: { id: $id }, _set: { estado: $estado }) { id }
  }
`

export default function Pedidos() {
  const hasura = useHasura()
  const [pedidos, setPedidos] = useState(null)
  const [abierto, setAbierto] = useState(null)
  const [filtro, setFiltro] = useState('todos')
  const [error, setError] = useState('')

  const cargar = useCallback(() => {
    hasura(LISTA).then((d) => setPedidos(d.pedidos)).catch((e) => setError(e.message))
  }, [hasura])

  useEffect(cargar, [cargar])

  async function cambiarEstado(pedido, estado) {
    // "pagado" debería marcarlo Wompi (webhook), no una persona.
    if (estado === 'pagado' && !confirm('¿Marcar como pagado a mano? Normalmente lo confirma Wompi.')) return
    setError('')
    try {
      await hasura(CAMBIAR_ESTADO, { id: pedido.id, estado })
      cargar()
    } catch (e) {
      setError(e.message)
    }
  }

  if (!pedidos) return error ? <p className="error">{error}</p> : <p className="mensaje">Cargando…</p>

  const visibles = filtro === 'todos' ? pedidos : pedidos.filter((p) => p.estado === filtro)

  return (
    <>
      <div className="admin-titulo">
        <h1>Pedidos</h1>
        <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por estado">
          <option value="todos">Todos</option>
          {ESTADOS.map((e) => <option key={e}>{e}</option>)}
        </select>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      {visibles.length === 0 ? (
        <p className="mensaje">No hay pedidos{filtro !== 'todos' ? ` en estado ${filtro}` : ''}.</p>
      ) : (
        <table className="tabla">
          <thead>
            <tr><th>#</th><th>Cliente</th><th>Total</th><th>Fecha</th><th>Estado</th><th></th></tr>
          </thead>
          <tbody>
            {visibles.map((p) => (
              <Fragment key={p.id}>
                <tr>
                  <td>{p.id}</td>
                  <td>{p.user?.username}<br /><small>{p.user?.email}</small></td>
                  <td>{formatoPrecio(p.total)}</td>
                  <td>{new Date(p.fecha).toLocaleString('es-CO')}</td>
                  <td>
                    <select
                      className={`estado estado-${p.estado}`}
                      value={p.estado}
                      onChange={(e) => cambiarEstado(p, e.target.value)}
                    >
                      {ESTADOS.map((e) => <option key={e}>{e}</option>)}
                    </select>
                  </td>
                  <td>
                    <button className="enlace-boton" onClick={() => setAbierto(abierto === p.id ? null : p.id)}>
                      {abierto === p.id ? 'Ocultar' : 'Ver detalle'}
                    </button>
                  </td>
                </tr>
                {abierto === p.id && (
                  <tr className="detalle">
                    <td colSpan={6}>
                      <div className="detalle-grid">
                        <div>
                          <h3>Envío</h3>
                          <p>
                            {p.nombre_envio}<br />
                            {p.direccion_envio}, {p.ciudad_envio} {p.codigo_postal}<br />
                            Tel. {p.telefono_envio}
                          </p>
                          <h3>Pago</h3>
                          <p>
                            Referencia Wompi: {p.wompi_referencia || '—'}<br />
                            Confirmado: {p.pago_confirmado_en ? new Date(p.pago_confirmado_en).toLocaleString('es-CO') : 'No'}
                          </p>
                        </div>
                        <table className="tabla tabla-chica">
                          <thead><tr><th>Producto</th><th>Talla</th><th>Cant.</th><th>Precio</th><th>Subtotal</th></tr></thead>
                          <tbody>
                            {p.detalles.map((d) => (
                              <tr key={d.id}>
                                <td>{d.producto?.nombre}</td>
                                <td>{d.talla}</td>
                                <td>{d.cantidad}</td>
                                <td>{formatoPrecio(d.precio)}</td>
                                <td>{formatoPrecio(d.precio * d.cantidad)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
