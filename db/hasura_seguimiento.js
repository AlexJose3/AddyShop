// Registra el seguimiento de pedidos en Hasura (metadata).
// Uso: node db/hasura_seguimiento.js   (lee HASURA_ADMIN_SECRET de ../.env)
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
const COLUMNAS = ['id', 'pedido_id', 'estado', 'creado_en']
const NUEVAS = ['estado_envio', 'transportadora', 'numero_guia']

async function reemplazar(accion, nombreTabla, role, permission) {
  const args = { source, table: tabla(nombreTabla), role }
  await meta(`pg_drop_${accion}_permission`, args).catch(() => {})
  await meta(`pg_create_${accion}_permission`, { ...args, permission })
}

;(async () => {
  // 1. Tabla de historial y relaciones
  await meta('pg_track_table', { source, table: tabla('pedido_seguimiento') }, { ignorar: ['already-tracked'] })
  await meta('pg_create_object_relationship', {
    source, table: tabla('pedido_seguimiento'), name: 'pedido',
    using: { foreign_key_constraint_on: 'pedido_id' },
  }, { ignorar: ['already-exists'] })
  await meta('pg_create_array_relationship', {
    source, table: tabla('pedidos'), name: 'seguimiento',
    using: { foreign_key_constraint_on: { table: tabla('pedido_seguimiento'), column: 'pedido_id' } },
  }, { ignorar: ['already-exists'] })

  // 2. Historial: solo lectura. Cada cliente ve el de sus pedidos; lo escribe el trigger.
  await reemplazar('select', 'pedido_seguimiento', 'user', {
    columns: COLUMNAS, filter: { pedido: { usuario_id: { _eq: 'X-Hasura-User-Id' } } },
  })
  await reemplazar('select', 'pedido_seguimiento', 'tienda_admin', { columns: COLUMNAS, filter: {} })

  // 3. Columnas nuevas de pedidos: todos las leen. Nadie las cambia por Hasura:
  //    el envío se guarda con el backend (PATCH /admin/pedidos/:id/envio),
  //    que además le manda al cliente el correo de "va en camino".
  const { sources } = await meta('export_metadata', {})
  const pedidos = sources.find((s) => s.name === source).tables.find((t) => t.table.name === 'pedidos')
  for (const p of pedidos.select_permissions || []) {
    const extra = p.role === 'tienda_admin' ? [...NUEVAS, 'aviso_envio_en'] : NUEVAS
    await reemplazar('select', 'pedidos', p.role, {
      ...p.permission, columns: [...new Set([...p.permission.columns, ...extra])],
    })
  }
  const SOLO_BACKEND = [...NUEVAS, 'aviso_envio_en']
  for (const p of pedidos.update_permissions || []) {
    await reemplazar('update', 'pedidos', p.role, {
      ...p.permission, columns: p.permission.columns.filter((c) => !SOLO_BACKEND.includes(c)),
    })
  }
  console.log('Hasura actualizado: seguimiento de pedidos listo.')
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
