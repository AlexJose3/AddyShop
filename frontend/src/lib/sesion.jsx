import { createContext, useCallback, useContext, useEffect, useState } from 'react'

const CLAVE = 'addyshop.sesion'
const SesionContext = createContext(null)

// Lee el campo "exp" del JWT (segundos). Solo para saber cuándo vence:
// la firma la valida Hasura, nunca el navegador.
function expiracionMs(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const { exp } = JSON.parse(atob(base64))
    return exp * 1000
  } catch {
    return 0
  }
}

function leerGuardada() {
  try {
    const sesion = JSON.parse(sessionStorage.getItem(CLAVE))
    if (sesion?.token && expiracionMs(sesion.token) > Date.now()) return sesion
  } catch {
    /* sesión corrupta: se ignora */
  }
  sessionStorage.removeItem(CLAVE)
  return null
}

export function SesionProvider({ children }) {
  const [sesion, setSesion] = useState(leerGuardada)

  const cerrarSesion = useCallback(() => {
    sessionStorage.removeItem(CLAVE)
    setSesion(null)
  }, [])

  const iniciarSesion = useCallback(async (usuario, password) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, password }),
    })
    const datos = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(datos.error || 'No se pudo iniciar sesión.')

    const nueva = { token: datos.token, usuario: datos.usuario }
    sessionStorage.setItem(CLAVE, JSON.stringify(nueva))
    setSesion(nueva)
    return nueva.usuario
  }, [])

  // Cierra la sesión sola cuando el token vence (hoy dura 15 minutos).
  useEffect(() => {
    if (!sesion) return
    const restante = expiracionMs(sesion.token) - Date.now()
    const temporizador = setTimeout(cerrarSesion, Math.max(restante, 0))
    return () => clearTimeout(temporizador)
  }, [sesion, cerrarSesion])

  const valor = {
    token: sesion?.token ?? null,
    usuario: sesion?.usuario ?? null,
    esAdmin: sesion?.usuario?.rol === 'admin',
    iniciarSesion,
    cerrarSesion,
  }
  return <SesionContext.Provider value={valor}>{children}</SesionContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSesion() {
  return useContext(SesionContext)
}
