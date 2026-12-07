import { Fragment, useCallback, useEffect, useState } from 'react'
import { useHasura } from '../../lib/useHasura'
import { useSesion } from '../../lib/sesion'
import { formatoPrecio } from '../../lib/formato'
import { TRANSPORTADORAS, urlRastreo } from '../../lib/transportadoras'

const ESTADOS = ['pendiente', 'pagado', 'fallido', 'cancelado']
const ENVIOS = [
  ['', 'Sin iniciar'],
  ['preparando', 'Preparando'],
  ['enviado', 'Enviado'],
  ['entregado', 'Entregado'],
]
const NOMBRE_ENVIO = Object.fromEntries(ENVIOS)

const LISTA = `
  query PedidosAdmin {
    pedidos(order_by: { fecha: desc }) {
      id total estado estado_envio transportadora numero_guia aviso_envio_en fecha motivo_cancelacion pago_confirmado_en wompi_referencia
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
  const { token } = useSesion()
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

  // El envío se guarda con el backend: así, al pasar a "enviado", le llega
  // el correo al cliente. Cada cambio queda en el historial que él ve.
  async function guardarEnvio(pedido, envio) {
    setError('')
    try {
      const res = await fetch(`/api/admin/pedidos/${pedido.id}/envio`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(envio),
      })
      const datos = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(datos.error || 'No se pudo guardar el envío.')
      cargar()
      return datos
    } catch (e) {
      setError(e.message)
      return null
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
            <tr><th>#</th><th>Cliente</th><th>Total</th><th>Fecha</th><th>Estado</th><th>Envío</th><th></th></tr>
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
                    {p.estado === 'cancelado' && p.motivo_cancelacion === 'sin_pago' && (
                      <><br /><small>Automático: sin pago en 24 h</small></>
                    )}
                  </td>
                  <td>
                    {p.estado_envio
                      ? <span className={`estado estado-${p.estado_envio}`}>{NOMBRE_ENVIO[p.estado_envio]}</span>
                      : <small>{p.estado === 'pagado' ? 'Por preparar' : '—'}</small>}
                  </td>
                  <td>
                    <button className="enlace-boton" onClick={() => setAbierto(abierto === p.id ? null : p.id)}>
                      {abierto === p.id ? 'Ocultar' : 'Ver detalle'}
                    </button>
                  </td>
                </tr>
                {abierto === p.id && (
                  <tr className="detalle">
                    <td colSpan={7}>
                      {p.estado === 'pagado' ? (
                        <EditorEnvio pedido={p} onGuardar={guardarEnvio} />
                      ) : (
                        <p className="ayuda">El envío se puede actualizar cuando el pedido esté pagado.</p>
                      )}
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

// Formulario corto para avanzar el envío y dar la guía al cliente.
function EditorEnvio({ pedido, onGuardar }) {
  const [envio, setEnvio] = useState({
    estado_envio: pedido.estado_envio ?? '',
    // Si solo hay una transportadora, viene ya elegida.
    transportadora: pedido.transportadora ?? (Object.keys(TRANSPORTADORAS).length === 1 ? Object.keys(TRANSPORTADORAS)[0] : ''),
    numero_guia: pedido.numero_guia ?? '',
  })
  const [guardando, setGuardando] = useState(false)
  const [resultado, setResultado] = useState(null)
  const cambio = (campo) => (e) => {
    setResultado(null)
    setEnvio((v) => ({ ...v, [campo]: e.target.value }))
  }

  async function guardar(e) {
    e.preventDefault()
    setGuardando(true)
    const respuesta = await onGuardar(pedido, {
      estado_envio: envio.estado_envio || null,
      transportadora: envio.transportadora || null,
      numero_guia: guiaLimpia || null,
    })
    setGuardando(false)
    setResultado(respuesta)
  }

  const avisado = pedido.aviso_envio_en
    ? `Correo de envío mandado el ${new Date(pedido.aviso_envio_en).toLocaleString('es-CO')}.`
    : 'Al guardar como "Enviado" le llega un correo al cliente con la guía y el botón para rastrearla.'
  const formato = TRANSPORTADORAS[envio.transportadora]
  // La guía sin espacios ni guiones ("560 0000-0000" → "56000000000").
  const guiaLimpia = envio.numero_guia.replace(/[\s-]/g, '')
  const guiaMal = Boolean(guiaLimpia && formato && !formato.guia.test(guiaLimpia))
  const rastreo = !guiaMal ? urlRastreo(envio.transportadora, guiaLimpia) : null

  return (
    <form className="envio-admin" onSubmit={guardar}>
      <label>
        Estado del envío
        <select value={envio.estado_envio} onChange={cambio('estado_envio')}>
          {ENVIOS.map(([valor, nombre]) => <option key={valor} value={valor}>{nombre}</option>)}
        </select>
      </label>
      <label>
        Transportadora
        <select value={envio.transportadora} onChange={cambio('transportadora')}>
          <option value="">—</option>
          {Object.keys(TRANSPORTADORAS).map((t) => <option key={t}>{t}</option>)}
        </select>
      </label>
      <label>
        Número de guía
        <input
          value={envio.numero_guia}
          onChange={cambio('numero_guia')}
          inputMode="numeric"
          maxLength={20}
          placeholder={formato?.formato}
          required={envio.estado_envio === 'enviado'}
          aria-invalid={guiaMal}
        />
      </label>
      <button className="boton" disabled={guardando || guiaMal}>{guardando ? 'Guardando…' : 'Guardar envío'}</button>
      {resultado?.correo === 'enviado' && <span className="ayuda">Guardado. Le enviamos un correo al cliente avisando que va en camino.</span>}
      {resultado?.correo === 'fallo' && <span className="error">Guardado, pero el correo no salió. Guarda de nuevo como "Enviado" para reintentar.</span>}
      {resultado && !resultado.correo && <span className="ayuda">Guardado. El cliente ya lo ve.</span>}
      {guiaMal && <span className="error">La guía de {envio.transportadora} debe tener {formato.formato}.</span>}
      {rastreo && <a className="envio-rastreo" href={rastreo} target="_blank" rel="noreferrer">Probar rastreo ↗</a>}
      <p className="ayuda envio-nota">{avisado}</p>
    </form>
  )
}
