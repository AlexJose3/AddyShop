// Expone en Hasura las columnas de la cancelación automática (solo lectura).
// Uso: node db/hasura_cancelacion.js   (lee HASURA_ADMIN_SECRET de ../.env)
// Es idempotente: se puede volver a ejecutar.
const fs = require('fs')
const path = require('path')

const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8')
    .split(/\r?\n/).filter((l) => l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^"|"$/g, '')])
)
const URL = process.env.HASURA_URL || 'http://localhost:8080/v1/metadata'
const source = 'default'
const NUEVAS = ['cancelado_en', 'motivo_cancelacion']

async function meta(type, args) {
  const res = await fetch(URL, {
    method: 'POST',
    headers: { 'x-hasura-admin-secret': env.HASURA_ADMIN_SECRET, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, args }),
  })
  const cuerpo = await res.json()
  if (!res.ok) throw new Error(`${type}: ${JSON.stringify(cuerpo)}`)
  return cuerpo
}

async function reemplazar(accion, role, permission) {
  const args = { source, table: { schema: 'public', name: 'pedidos' }, role }
  await meta(`pg_drop_${accion}_permission`, args).catch(() => {})
  await meta(`pg_create_${accion}_permission`, { ...args, permission })
}

;(async () => {
  await meta('reload_metadata', { reload_sources: true })
  const { sources } = await meta('export_metadata', {})
  const pedidos = sources.find((s) => s.name === source).tables.find((t) => t.table.name === 'pedidos')
  // Todos los que ya leen pedidos pueden leer el motivo; nadie lo escribe por Hasura.
  for (const p of pedidos.select_permissions || []) {
    await reemplazar('select', p.role, { ...p.permission, columns: [...new Set([...p.permission.columns, ...NUEVAS])] })
  }
  for (const p of pedidos.update_permissions || []) {
    await reemplazar('update', p.role, { ...p.permission, columns: p.permission.columns.filter((c) => !NUEVAS.includes(c)) })
  }
  console.log('Hasura actualizado: cancelación automática lista.')
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
