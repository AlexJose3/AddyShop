import { useEffect, useRef } from 'react'
import { CAMPOS_MEDIDAS, formatearMedida, ordenarPorTalla } from '../lib/medidas'
import { WHATSAPP_ENLACE as WHATSAPP_TIENDA } from '../lib/tienda'

// Ventana "¿Cuál es mi talla?" del catálogo. Usa <dialog> nativo:
// cierra con Esc, atrapa el foco y es accesible sin librerías.
export default function GuiaTallas({ producto, alCerrar }) {
  const ref = useRef(null)

  // No se llama close() al desmontar: el evento "close" volvería a llamar
  // alCerrar y, en modo estricto de React, la ventana se cerraría sola.
  // Al quitar el <dialog> del DOM, el navegador lo cierra por su cuenta.
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal()
  }, [])

  const filas = [...producto.medidas].sort(ordenarPorTalla)
  // Solo se muestran las columnas que tienen al menos un dato.
  const columnas = CAMPOS_MEDIDAS.filter(([campo]) => filas.some((f) => f[campo] != null))
  const nota = producto.nota_ajuste?.trim()
  const mensaje = `Hola, quiero saber qué talla me queda en el producto "${producto.nombre}".`

  return (
    <dialog
      ref={ref}
      className="guia-tallas"
      aria-labelledby="guia-titulo"
      onCancel={(e) => {
        e.preventDefault()
        alCerrar()
      }}
      onClick={(e) => e.target === ref.current && alCerrar()}
    >
      <button className="guia-cerrar" onClick={alCerrar} aria-label="Cerrar guía de tallas">×</button>
      <h3 id="guia-titulo">¿Cuál es mi talla?</h3>
      <p className="guia-producto">{producto.nombre}</p>

      {columnas.length > 0 ? (
        <>
          <table className="tabla-medidas">
            <thead>
              <tr>
                <th>Talla</th>
                {columnas.map(([campo, etiqueta]) => <th key={campo}>{etiqueta}</th>)}
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.talla}>
                  <th scope="row">{f.talla}</th>
                  {columnas.map(([campo]) => <td key={campo}>{formatearMedida(f[campo])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="ayuda">Medidas en centímetros. Mídete con una cinta métrica y compara con la tabla.</p>
        </>
      ) : (
        <p className="ayuda">
          Este producto todavía no tiene tabla de medidas. Escríbenos y te ayudamos a elegir tu talla.
        </p>
      )}

      {nota && <p className="guia-nota">{nota}</p>}

      <a
        className="boton boton-whatsapp"
        href={`https://wa.me/${WHATSAPP_TIENDA}?text=${encodeURIComponent(mensaje)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        Asesoría por WhatsApp
      </a>
    </dialog>
  )
}
