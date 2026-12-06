const jwt = require('jsonwebtoken');

function emitirToken(usuario) {
  if (!process.env.JWT_SECRET) {
    throw new Error('Falta JWT_SECRET en las variables de entorno.');
  }

  // El rol 'admin' de tu tabla se traduce a 'tienda_admin' en Hasura
  const rolHasura = usuario.rol === 'admin' ? 'tienda_admin' : 'user';

  return jwt.sign(
    {
      sub: String(usuario.id),
      'https://hasura.io/jwt/claims': {
        'x-hasura-allowed-roles': [rolHasura],
        'x-hasura-default-role': rolHasura,
        'x-hasura-user-id': String(usuario.id),
      },
    },
    process.env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '15m' }
  );
}

// Middleware: deja pasar solo peticiones con un JWT válido de administrador.
// Usa la misma clave y el mismo algoritmo que Hasura para validar la firma.
function soloAdmin(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Inicia sesión.' });
  }
  try {
    const datos = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const claims = datos['https://hasura.io/jwt/claims'] || {};
    if (claims['x-hasura-default-role'] !== 'tienda_admin') {
      return res.status(403).json({ error: 'Solo administradores.' });
    }
    req.usuarioId = Number(claims['x-hasura-user-id']);
    next();
  } catch {
    return res.status(401).json({ error: 'Sesión vencida o inválida.' });
  }
}

module.exports = { emitirToken, soloAdmin };