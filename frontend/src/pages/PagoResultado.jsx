import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useCarrito } from '../lib/carrito'

// Wompi vuelve aquí con ?id=<transacción>. El resultado se le pide al
// backend, que lo consulta directamente a Wompi: los parámetros de la URL
// no se usan para decidir si se pagó.
const ESPERA_MS = 3000
const MAX_INTENTOS = 20 // ~1 minuto esperando pagos pendientes (PSE, Nequi…)

const TEXTOS = {
  pagado: { titulo: '¡Pago aprobado!', texto: 'Gracias por tu compra. Te contactaremos para coordinar el envío.' },
  pendiente: { titulo: 'Pago en proceso', texto: 'Wompi todavía está confirmando tu pago. Esta página se actualiza sola.' },
  fallido: { titulo: 'El pago no se aprobó', texto: 'No se hizo ningún cobro. Puedes intentarlo de nuevo con otro medio de pago.' },
  cancelado: { titulo: 'Pago anulado', texto: 'La transacción fue anulada.' },
}

export default function PagoResultado() {
  const [params] = useSearchParams()
  const id = params.get('id')
  const { vaciar } = useCarrito()
  const [resultado, setResultado] = useState(null)
  const [error, setError] = useState(id ? '' : 'No llegó la información del pago.')

  useEffect(() => {
    if (!id) return
    let activo = true
    let intentos = 0
    let temporizador

    async function consultar() {
      intentos += 1
      try {
        const res = await fetch(`/api/pagos/confirmar?id=${encodeURIComponent(id)}`)
        const datos = await res.json().catch(() => ({}))
        if (!activo) return
        if (!res.ok) throw new Error(datos.error || 'No se pudo consultar el pago.')
        setResultado(datos)
        setError('')
        if (datos.estado === 'pagado') vaciar()
        if (datos.estado === 'pendiente' && intentos < MAX_INTENTOS) {
          temporizador = setTimeout(consultar, ESPERA_MS)
        }
      } catch (err) {
        if (!activo) return
        setError(err.message)
        if (intentos < 3) temporizador = setTimeout(consultar, ESPERA_MS)
      }
    }
    consultar()
    return () => {
      activo = false
      clearTimeout(temporizador)
    }
  }, [id, vaciar])

  if (error && !resultado) {
    return (
      <section className="resultado">
        <h1>No pudimos confirmar el pago</h1>
        <p>{error}</p>
        <Link to="/mis-pedidos" className="boton">Ver mis pedidos</Link>
      </section>
    )
  }
  if (!resultado) return <p className="mensaje">Confirmando tu pago con Wompi…</p>

  const { titulo, texto } = TEXTOS[resultado.estado] ?? TEXTOS.pendiente
  return (
    <section className={`resultado resultado-${resultado.estado}`}>
      <div className="resultado-icono" aria-hidden="true">
        {resultado.estado === 'pagado' ? '✓' : resultado.estado === 'pendiente' ? '…' : '✕'}
      </div>
      <h1>{titulo}</h1>
      <p>{texto}</p>
      <p className="ayuda">Pedido #{resultado.pedidoId} · Referencia {resultado.referencia}</p>
      <div className="resultado-acciones">
        {resultado.estado === 'fallido' || resultado.estado === 'cancelado' ? (
          <Link to="/carrito" className="boton">Volver al carrito</Link>
        ) : (
          <Link to="/catalogo" className="boton">Seguir comprando</Link>
        )}
        <Link to="/mis-pedidos">Ver mis pedidos</Link>
      </div>
    </section>
  )
}
