// Las mismas reglas que valida el backend. Aquí solo sirven para avisar
// antes de enviar; la validación que cuenta es la del servidor.
export const REGLAS_PASSWORD = [
  ['8 caracteres o más', (p) => p.length >= 8],
  ['Una mayúscula', (p) => /[A-Z]/.test(p)],
  ['Una minúscula', (p) => /[a-z]/.test(p)],
  ['Un número', (p) => /\d/.test(p)],
  ['Un carácter especial (@$!%*?&.#_-)', (p) => /[@$!%*?&.#_-]/.test(p)],
]
