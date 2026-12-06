// Cliente mínimo para Hasura.
// - Sin token: Hasura usa el rol "anonymous" (solo productos activos).
// - Con token: Hasura valida la firma del JWT y aplica el rol que trae
//   (user o tienda_admin). El navegador nunca conoce el admin secret.
export async function consultar(query, variables = {}, token = null) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch('/graphql', {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  })
  const cuerpo = await res.json().catch(() => null)

  if (!res.ok || !cuerpo) throw new Error('No se pudo conectar con el servidor.')
  if (cuerpo.errors?.length) {
    const error = new Error(cuerpo.errors[0].message)
    error.codigo = cuerpo.errors[0].extensions?.code
    throw error
  }
  return cuerpo.data
}
