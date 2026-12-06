import { useEffect, useState } from 'react'
import { createClient } from 'graphql-ws'

// Suscripciones de Hasura por WebSocket: Hasura vuelve a enviar los datos
// cada vez que cambian en la base, sin que la página tenga que recargar.
// El token va al abrir la conexión y Hasura aplica los mismos permisos
// que en las consultas normales (cada cliente solo ve lo suyo).
function urlWebSocket() {
  const protocolo = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocolo}//${location.host}/graphql`
}

// Devuelve { datos, error, conectado }. Se reconecta solo si se corta la red.
export function useSuscripcion(query, token) {
  const [estado, setEstado] = useState({ datos: null, error: '', conectado: false })

  useEffect(() => {
    if (!token) return
    // Al cambiar de token (o en modo estricto) se cierra la conexión vieja:
    // sus eventos tardíos no deben pisar el estado de la nueva.
    let activo = true
    const actualizar = (cambio) => { if (activo) setEstado((e) => ({ ...e, ...cambio })) }
    const cliente = createClient({
      url: urlWebSocket(),
      connectionParams: { headers: { Authorization: `Bearer ${token}` } },
      retryAttempts: Infinity,
      shouldRetry: () => true,
      on: {
        connected: () => actualizar({ conectado: true }),
        closed: () => actualizar({ conectado: false }),
      },
    })
    const cancelar = cliente.subscribe(
      { query },
      {
        next: ({ data, errors }) => {
          if (errors?.length) actualizar({ error: errors[0].message })
          else actualizar({ datos: data, error: '' })
        },
        error: (err) => {
          const mensaje = Array.isArray(err) ? err[0]?.message : err?.message || err?.reason
          actualizar({ error: mensaje || 'Se perdió la conexión en vivo.' })
        },
        complete: () => {},
      }
    )
    return () => {
      activo = false
      cancelar()
      cliente.dispose()
    }
  }, [query, token])

  return estado
}
