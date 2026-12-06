import { createContext, useCallback, useContext, useEffect, useState } from 'react'

const CLAVE = 'addyshop.sesion'
const CANAL = 'addyshop.sesion'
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
    sessionStorage.removeItem('addyshop.aviso-cerrado')
    setSesion(null)
  }, [])

  // Llama al backend y, si responde bien, guarda la sesión que devuelve.
  const pedirSesion = useCallback(async (ruta, cuerpo, mensajeError) => {
    const res = await fetch(ruta, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
    })
    const datos = await res.json().catch(() => ({}))
    if (!res.ok) {
      const error = new Error(datos.error || mensajeError)
      error.campo = datos.campo
      throw error
    }

    const nueva = { token: datos.token, usuario: datos.usuario }
    sessionStorage.setItem(CLAVE, JSON.stringify(nueva))
    setSesion(nueva)
    return nueva.usuario
  }, [])

  const iniciarSesion = useCallback(
    (usuario, password) => pedirSesion('/api/auth/login', { usuario, password }, 'No se pudo iniciar sesión.'),
    [pedirSesion]
  )

  // Crea la cuenta y deja a la persona con la sesión iniciada.
  const registrarse = useCallback(
    (datos) => pedirSesion('/api/auth/registro', datos, 'No se pudo crear la cuenta.'),
    [pedirSesion]
  )

  // Al confirmar el correo, actualiza la sesión guardada para quitar el aviso.
  const aplicarVerificado = useCallback((usuarioId) => {
    setSesion((actual) => {
      if (!actual || actual.usuario.id !== usuarioId) return actual
      const nueva = { ...actual, usuario: { ...actual.usuario, verificado: true } }
      sessionStorage.setItem(CLAVE, JSON.stringify(nueva))
      return nueva
    })
  }, [])

  // El enlace del correo se abre en otra pestaña: se avisa a las demás
  // pestañas abiertas de la tienda para que también quiten el aviso.
  const marcarVerificado = useCallback((usuarioId) => {
    aplicarVerificado(usuarioId)
    if ('BroadcastChannel' in window) {
      const canal = new BroadcastChannel(CANAL)
      canal.postMessage({ tipo: 'verificado', usuarioId })
      canal.close()
    }
  }, [aplicarVerificado])

  useEffect(() => {
    if (!('BroadcastChannel' in window)) return
    const canal = new BroadcastChannel(CANAL)
    canal.onmessage = (e) => {
      if (e.data?.tipo === 'verificado' && Number.isInteger(e.data.usuarioId)) aplicarVerificado(e.data.usuarioId)
    }
    return () => canal.close()
  }, [aplicarVerificado])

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
    registrarse,
    marcarVerificado,
    cerrarSesion,
  }
  return <SesionContext.Provider value={valor}>{children}</SesionContext.Provider>
}

// A dónde mandar a alguien después de entrar: a la página de la que venía,
// salvo que sea del panel admin y no sea administrador (o no haya destino).
// eslint-disable-next-line react-refresh/only-export-components
export function destinoTrasEntrar(desde, usuario) {
  if (!desde || desde === '/login' || desde === '/registro') return '/catalogo'
  if (desde.startsWith('/admin') && usuario?.rol !== 'admin') return '/catalogo'
  return desde
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSesion() {
  return useContext(SesionContext)
}
