// Carga en Hasura la configuración completa de la tienda (db/hasura_metadata.json):
// tablas expuestas, relaciones y permisos de los roles anonymous, user y tienda_admin.
// Uso: node db/hasura_aplicar.js   (lee HASURA_ADMIN_SECRET de ../.env)
// Se puede volver a ejecutar: reemplaza la configuración por la del archivo.
const fs = require('fs')
const path = require('path')

const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8')
    .split(/\r?\n/).filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^"|"$/g, '')])
)
const URL = process.env.HASURA_URL || 'http://localhost:8080/v1/metadata'
const metadata = JSON.parse(fs.readFileSync(path.join(__dirname, 'hasura_metadata.json'), 'utf8'))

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

;(async () => {
  await meta('replace_metadata', { allow_inconsistent_metadata: false, metadata })
  const { is_consistent, inconsistent_objects } = await meta('get_inconsistent_metadata', {})
  if (!is_consistent) throw new Error(`Hasura quedó inconsistente: ${JSON.stringify(inconsistent_objects)}`)
  console.log('Hasura configurado: tablas, relaciones y permisos cargados.')
})().catch((e) => {
  console.error(e.message)
  console.error('¿Está corriendo Hasura (docker compose up -d) y cargaste db/esquema.sql antes?')
  process.exit(1)
})
