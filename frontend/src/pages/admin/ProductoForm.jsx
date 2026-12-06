import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { subirImagen, useHasura } from '../../lib/useHasura'
import { useSesion } from '../../lib/sesion'
import { IMAGEN_VACIA, urlImagen } from '../../lib/formato'
import { CAMPOS_MEDIDAS, filasParaGuardar, medidaParaCampo, TALLAS } from '../../lib/medidas'

const CATEGORIAS = ['Conjunto', 'Pantalones', 'Vestidos', 'Chaquetas', 'Zapatos', 'Accesorios']
const VACIO = {
  nombre: '', categoria: 'Conjunto', descripcion: '', precio: '', precio_anterior: '',
  stock: '1', estado: 'activo', destacado: false, imagen: '', tallas: [],
  nota_ajuste: '', medidas: {},
}

const OBTENER = `
  query Producto($id: Int!) {
    productos_by_pk(id: $id) {
      nombre categoria descripcion precio precio_anterior stock estado destacado imagen nota_ajuste
      tallas { talla }
      medidas { talla busto cintura cadera largo }
    }
  }
`
// Hasura ejecuta todos los campos de una mutación en una sola transacción:
// si falla insertar las tallas o las medidas, tampoco se guarda el producto.
const CREAR = `
  mutation Crear($producto: productos_insert_input!) {
    insert_productos_one(object: $producto) { id }
  }
`
const ACTUALIZAR = `
  mutation Actualizar(
    $id: Int!
    $cambios: productos_set_input!
    $tallas: [producto_tallas_insert_input!]!
    $medidas: [producto_medidas_insert_input!]!
  ) {
    update_productos_by_pk(pk_columns: { id: $id }, _set: $cambios) { id }
    delete_producto_medidas(where: { producto_id: { _eq: $id } }) { affected_rows }
    delete_producto_tallas(where: { producto_id: { _eq: $id } }) { affected_rows }
    insert_producto_tallas(objects: $tallas) { affected_rows }
    insert_producto_medidas(objects: $medidas) { affected_rows }
  }
`

export default function ProductoForm() {
  const { id } = useParams()
  const esNuevo = !id
  const hasura = useHasura()
  const { token } = useSesion()
  const navigate = useNavigate()
  const [form, setForm] = useState(esNuevo ? VACIO : null)
  const [archivo, setArchivo] = useState(null)
  const [vistaPrevia, setVistaPrevia] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (esNuevo) return
    hasura(OBTENER, { id: Number(id) })
      .then(({ productos_by_pk: p }) => {
        if (!p) return setError('El producto no existe.')
        setForm({
          ...p,
          descripcion: p.descripcion ?? '',
          precio: String(p.precio),
          precio_anterior: p.precio_anterior == null ? '' : String(p.precio_anterior),
          stock: String(p.stock),
          tallas: p.tallas.map((t) => t.talla),
          nota_ajuste: p.nota_ajuste ?? '',
          medidas: Object.fromEntries(
            p.medidas.map((m) => [
              m.talla,
              Object.fromEntries(CAMPOS_MEDIDAS.map(([c]) => [c, medidaParaCampo(m[c])])),
            ])
          ),
        })
      })
      .catch((e) => setError(e.message))
  }, [id, esNuevo, hasura])

  // Libera la URL temporal de la vista previa al cambiar de archivo.
  useEffect(() => () => vistaPrevia && URL.revokeObjectURL(vistaPrevia), [vistaPrevia])

  if (!form) return error ? <p className="error">{error}</p> : <p className="mensaje">Cargando…</p>

  const cambiar = (campo) => (e) =>
    setForm({ ...form, [campo]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  function alternarTalla(talla) {
    setForm({
      ...form,
      tallas: form.tallas.includes(talla) ? form.tallas.filter((t) => t !== talla) : [...form.tallas, talla],
    })
  }

  function cambiarMedida(talla, campo, valor) {
    setForm({ ...form, medidas: { ...form.medidas, [talla]: { ...form.medidas[talla], [campo]: valor } } })
  }

  function elegirArchivo(e) {
    const elegido = e.target.files[0]
    if (!elegido) return
    if (elegido.size > 5 * 1024 * 1024) {
      setError('La imagen supera 5 MB.')
      e.target.value = ''
      return
    }
    setError('')
    setArchivo(elegido)
    setVistaPrevia(URL.createObjectURL(elegido))
  }

  async function guardar(e) {
    e.preventDefault()
    setError('')
    if (form.tallas.length === 0) return setError('Elige al menos una talla.')
    if (!archivo && !form.imagen) return setError('Sube una imagen del producto.')
    let filasMedidas
    try {
      filasMedidas = filasParaGuardar(form.medidas, form.tallas)
    } catch (err) {
      return setError(err.message)
    }

    setGuardando(true)
    try {
      const imagen = archivo ? await subirImagen(archivo, token) : form.imagen
      const cambios = {
        nombre: form.nombre.trim(),
        categoria: form.categoria,
        descripcion: form.descripcion.trim() || null,
        precio: Number(form.precio),
        precio_anterior: form.precio_anterior === '' ? null : Number(form.precio_anterior),
        stock: Number(form.stock),
        estado: form.estado,
        destacado: form.destacado,
        imagen,
        nota_ajuste: form.nota_ajuste.trim() || null,
      }
      const tallasOrdenadas = TALLAS.filter((t) => form.tallas.includes(t))

      if (esNuevo) {
        await hasura(CREAR, {
          producto: {
            ...cambios,
            tallas: { data: tallasOrdenadas.map((talla) => ({ talla })) },
            medidas: { data: filasMedidas },
          },
        })
      } else {
        const productoId = Number(id)
        await hasura(ACTUALIZAR, {
          id: productoId,
          cambios,
          tallas: tallasOrdenadas.map((talla) => ({ producto_id: productoId, talla })),
          medidas: filasMedidas.map((fila) => ({ ...fila, producto_id: productoId })),
        })
      }
      navigate('/admin/productos')
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  const imagenActual = vistaPrevia || (form.imagen ? urlImagen(form.imagen) : IMAGEN_VACIA)

  return (
    <>
      <div className="admin-titulo">
        <h1>{esNuevo ? 'Nuevo producto' : 'Editar producto'}</h1>
        <Link to="/admin/productos">← Volver</Link>
      </div>

      <form className="form-admin" onSubmit={guardar}>
        <div className="form-imagen">
          <img src={imagenActual} alt="" onError={(e) => { e.currentTarget.src = IMAGEN_VACIA }} />
          <label className="boton boton-secundario">
            {form.imagen || archivo ? 'Cambiar imagen' : 'Elegir imagen'}
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={elegirArchivo} hidden />
          </label>
          <small>JPG, PNG o WEBP. Máximo 5 MB.</small>
        </div>

        <div className="form-campos">
          <label>Nombre<input value={form.nombre} onChange={cambiar('nombre')} required maxLength={255} /></label>
          <label>
            Categoría
            <select value={form.categoria} onChange={cambiar('categoria')}>
              {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label>Descripción<textarea rows={3} value={form.descripcion} onChange={cambiar('descripcion')} /></label>
          <div className="fila">
            <label>Precio<input type="number" min="0" step="100" value={form.precio} onChange={cambiar('precio')} required /></label>
            <label>Precio anterior<input type="number" min="0" step="100" value={form.precio_anterior} onChange={cambiar('precio_anterior')} placeholder="Opcional" /></label>
            <label>Stock<input type="number" min="0" value={form.stock} onChange={cambiar('stock')} required /></label>
          </div>
          <fieldset>
            <legend>Tallas</legend>
            {TALLAS.map((t) => (
              <label key={t} className="check">
                <input type="checkbox" checked={form.tallas.includes(t)} onChange={() => alternarTalla(t)} /> {t}
              </label>
            ))}
          </fieldset>

          <fieldset className="medidas">
            <legend>Guía de medidas (cm)</legend>
            <p className="ayuda">
              Opcional. Escribe las medidas de cada talla marcada para que la clienta elija con más seguridad.
            </p>
            {form.tallas.length === 0 ? (
              <p className="ayuda">Marca al menos una talla para escribir sus medidas.</p>
            ) : (
              <table className="tabla-medidas">
                <thead>
                  <tr>
                    <th>Talla</th>
                    {CAMPOS_MEDIDAS.map(([campo, etiqueta]) => <th key={campo}>{etiqueta}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {TALLAS.filter((t) => form.tallas.includes(t)).map((talla) => (
                    <tr key={talla}>
                      <th scope="row">{talla}</th>
                      {CAMPOS_MEDIDAS.map(([campo, etiqueta]) => (
                        <td key={campo}>
                          <input
                            inputMode="decimal"
                            placeholder="cm"
                            value={form.medidas[talla]?.[campo] ?? ''}
                            onChange={(e) => cambiarMedida(talla, campo, e.target.value)}
                            aria-label={`${etiqueta} de la talla ${talla} en centímetros`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <label>
              Nota de ajuste
              <input
                value={form.nota_ajuste}
                onChange={cambiar('nota_ajuste')}
                maxLength={255}
                placeholder="Ej: Talla de la modelo: S. Queda ajustado en la cadera."
              />
            </label>
          </fieldset>

          <div className="fila">
            <label>
              Estado
              <select value={form.estado} onChange={cambiar('estado')}>
                <option value="activo">Activo</option>
                <option value="inactivo">Inactivo</option>
              </select>
            </label>
            <label className="check">
              <input type="checkbox" checked={form.destacado} onChange={cambiar('destacado')} /> Destacado
            </label>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </>
  )
}
