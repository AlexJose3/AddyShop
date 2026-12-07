import { Link, Navigate } from 'react-router-dom'
import { useSesion } from '../lib/sesion'
import { useSuscripcion } from '../lib/suscripcion'
import { formatoPrecio } from '../lib/formato'
import { urlRastreo } from '../lib/transportadoras'

// Suscripción: Hasura (rol "user") solo devuelve los pedidos del dueño del
// token, y avisa en cuanto cambian (pago confirmado, envío, entrega...).
const MIS_PEDIDOS = `
  subscription MisPedidos {
    pedidos(order_by: { fecha: desc }) {
      id total estado estado_envio transportadora numero_guia fecha motivo_cancelacion
      nombre_envio direccion_envio ciudad_envio
      detalles { id talla cantidad precio producto { nombre } }
      seguimiento(order_by: { creado_en: asc }) { id estado creado_en }
    }
  }
`

const PASOS = [
  { clave: 'recibido', titulo: 'Recibido', texto: 'Recibimos tu pedido.' },
  { clave: 'pagado', titulo: 'Pagado', texto: 'Tu pago fue confirmado.' },
  { clave: 'preparando', titulo: 'Preparando', texto: 'Estamos alistando tus prendas.' },
  // Lo que pasa en la transportadora (en bodega, en reparto...) se ve en su
  // página de rastreo, con el botón que aparece junto a la guía.
  { clave: 'enviado', titulo: 'Enviado', texto: 'Tu paquete va con la transportadora. Rastréalo con tu guía.' },
  { clave: 'entregado', titulo: 'Entregado', texto: '¡Disfrútalo!' },
]
const NOMBRES = {
  recibido: 'Pedido recibido', pendiente: 'Pendiente de pago', pagado: 'Pago confirmado',
  fallido: 'Pago rechazado', cancelado: 'Pedido cancelado', preparando: 'Preparando el pedido',
  enviado: 'Enviado', en_reparto: 'En reparto', entregado: 'Entregado',
}

// Igual que PEDIDO_VENCE_HORAS del backend (src/vencimiento.js).
const HORAS_PARA_PAGAR = 24
const venceEl = (p) => new Date(new Date(p.fecha).getTime() + HORAS_PARA_PAGAR * 3600 * 1000)

const fechaCorta = (f) => new Date(f).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

// En qué paso va: el estado del envío manda; si no hay envío, el del pago.
function pasoActual(p) {
  if (p.estado_envio) return PASOS.findIndex((s) => s.clave === p.estado_envio)
  return p.estado === 'pagado' ? 1 : 0
}

// Fecha más reciente en que el pedido llegó a ese paso (si se corrigió, la última).
function fechaDePaso(p, clave) {
  const eventos = p.seguimiento.filter((s) => s.estado === clave)
  return eventos.length ? eventos[eventos.length - 1].creado_en : null
}

function Seguimiento({ pedido }) {
  if (pedido.estado === 'cancelado' || pedido.estado === 'fallido') {
    const fecha = fechaDePaso(pedido, pedido.estado)
    return (
      <p className={`seguimiento-aviso estado-${pedido.estado}`}>
        {pedido.estado === 'fallido'
          ? 'El pago fue rechazado. Puedes intentarlo de nuevo desde el carrito.'
          : pedido.motivo_cancelacion === 'sin_pago'
            ? `Este pedido se canceló porque no recibimos el pago en ${HORAS_PARA_PAGAR} horas. Si aún quieres las prendas, haz un pedido nuevo desde el carrito.`
            : 'Este pedido fue cancelado.'}
        {fecha && <small> {fechaCorta(fecha)}</small>}
      </p>
    )
  }

  const actual = pasoActual(pedido)
  return (
    <ol className="seguimiento" aria-label={`Seguimiento: ${PASOS[actual].titulo}`}>
      {PASOS.map((paso, i) => {
        const fecha = i <= actual ? fechaDePaso(pedido, paso.clave) : null
        const clase = i < actual ? 'hecho' : i === actual ? 'actual' : ''
        return (
          <li key={paso.clave} className={clase} aria-current={i === actual ? 'step' : undefined}>
            <span className="seguimiento-punto" aria-hidden="true">{i < actual ? '✓' : ''}</span>
            <div>
              <strong>{paso.titulo}</strong>
              {i === actual && <span className="seguimiento-texto">{pedido.estado === 'pendiente'
                    ? `Esperando la confirmación del pago. Si no se paga antes del ${fechaCorta(venceEl(pedido))}, se cancelará automáticamente.`
                    : paso.texto}</span>}
              {fecha && <small>{fechaCorta(fecha)}</small>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export default function MisPedidos() {
  const { usuario, token } = useSesion()
  const { datos, error, conectado } = useSuscripcion(MIS_PEDIDOS, token)

  if (!usuario) return <Navigate to="/login" state={{ desde: '/mis-pedidos' }} replace />
  if (error && !datos) return <p className="mensaje error">{error}</p>
  if (!datos) return <p className="mensaje">Cargando tus pedidos…</p>

  const pedidos = datos.pedidos
  return (
    <section className="carrito">
      <div className="mis-pedidos-titulo">
        <h1>Mis pedidos</h1>
        <span className={conectado ? 'en-vivo' : 'en-vivo desconectado'}>
          {conectado ? 'En vivo' : 'Reconectando…'}
        </span>
      </div>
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
                <strong>{formatoPrecio(p.total)}</strong>
              </div>

              <Seguimiento pedido={p} />

              {(p.transportadora || p.numero_guia) && (
                <div className="guia-envio">
                  <span>
                    {p.transportadora && <>Transportadora: <strong>{p.transportadora}</strong></>}
                    {p.transportadora && p.numero_guia && ' · '}
                    {p.numero_guia && <>Guía: <strong>{p.numero_guia}</strong></>}
                  </span>
                  {urlRastreo(p.transportadora, p.numero_guia) && p.estado !== 'cancelado' && (
                    <a
                      className="boton boton-rastreo"
                      href={urlRastreo(p.transportadora, p.numero_guia)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Rastrear en {p.transportadora} ↗
                    </a>
                  )}
                </div>
              )}

              <details className="pedido-mas">
                <summary>Ver productos e historial</summary>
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
                <ul className="historial">
                  {[...p.seguimiento].reverse().map((s) => (
                    <li key={s.id}>
                      <span>{NOMBRES[s.estado] ?? s.estado}</span>
                      <small>{new Date(s.creado_en).toLocaleString('es-CO')}</small>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
