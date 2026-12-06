// Registra producto_medidas y productos.nota_ajuste en Hasura (metadata).
// Uso: node db/hasura_medidas.js   (lee HASURA_ADMIN_SECRET de ../.env)
// Es idempotente: se puede volver a ejecutar.
const fs = require('fs')
const path = require('path')

const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8')
    .split(/\r?\n/).filter((l) => l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^"|"$/g, '')])
)
const URL = process.env.HASURA_URL || 'http://localhost:8080/v1/metadata'

async function meta(type, args, { ignorar = [] } = {}) {
  const res = await fetch(URL, {
    method: 'POST',
    headers: { 'x-hasura-admin-secret': env.HASURA_ADMIN_SECRET, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, args }),
  })
  const cuerpo = await res.json()
  if (!res.ok && !ignorar.includes(cuerpo.code)) throw new Error(`${type}: ${JSON.stringify(cuerpo)}`)
  return cuerpo
}

const source = 'default'
const tabla = (name) => ({ schema: 'public', name })
const COLUMNAS = ['id', 'producto_id', 'talla', 'busto', 'cintura', 'cadera', 'largo']
const SOLO_ACTIVOS = { producto: { estado: { _eq: 'activo' } } }

;(async () => {
  // 1. Tabla y relaciones
  await meta('pg_track_table', { source, table: tabla('producto_medidas') }, { ignorar: ['already-tracked'] })
  await meta('pg_create_object_relationship', {
    source, table: tabla('producto_medidas'), name: 'producto',
    using: { foreign_key_constraint_on: 'producto_id' },
  }, { ignorar: ['already-exists'] })
  await meta('pg_create_array_relationship', {
    source, table: tabla('productos'), name: 'medidas',
    using: { foreign_key_constraint_on: { table: tabla('producto_medidas'), column: 'producto_id' } },
  }, { ignorar: ['already-exists'] })

  // 2. Permisos de producto_medidas
  const permisos = [
    ['select', 'anonymous', { columns: COLUMNAS, filter: SOLO_ACTIVOS }],
    ['select', 'user', { columns: COLUMNAS, filter: SOLO_ACTIVOS }],
    ['select', 'tienda_admin', { columns: COLUMNAS, filter: {} }],
    ['insert', 'tienda_admin', { columns: COLUMNAS.filter((c) => c !== 'id'), check: {} }],
    ['update', 'tienda_admin', { columns: ['busto', 'cintura', 'cadera', 'largo'], filter: {}, check: {} }],
    ['delete', 'tienda_admin', { filter: {} }],
  ]
  for (const [accion, role, permission] of permisos) {
    const args = { source, table: tabla('producto_medidas'), role }
    await meta(`pg_drop_${accion}_permission`, args, { ignorar: ['not-exists', 'permission-denied', 'not-found'] }).catch(() => {})
    await meta(`pg_create_${accion}_permission`, { ...args, permission })
  }

  // 3. Agregar nota_ajuste a los permisos que ya tiene productos
  const { sources } = await meta('export_metadata', {})
  const productos = sources.find((s) => s.name === source).tables.find((t) => t.table.name === 'productos')
  for (const accion of ['select', 'insert', 'update']) {
    for (const p of productos[`${accion}_permissions`] || []) {
      if (p.permission.columns.includes('nota_ajuste')) continue
      const args = { source, table: tabla('productos'), role: p.role }
      await meta(`pg_drop_${accion}_permission`, args)
      await meta(`pg_create_${accion}_permission`, {
        ...args,
        permission: { ...p.permission, columns: [...p.permission.columns, 'nota_ajuste'] },
      })
    }
  }
  console.log('Hasura actualizado: producto_medidas y nota_ajuste listos.')
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
