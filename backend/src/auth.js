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
// Valida el JWT de la cabecera Authorization. Devuelve { usuarioId, rol }
// o null si no hay token o no es válido.
function leerSesion(req) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) return null;
  try {
    const datos = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const claims = datos['https://hasura.io/jwt/claims'] || {};
    return { usuarioId: Number(claims['x-hasura-user-id']), rol: claims['x-hasura-default-role'] };
  } catch {
    return null;
  }
}

// Middleware: cualquier usuario con sesión válida.
function conSesion(req, res, next) {
  const sesion = leerSesion(req);
  if (!sesion) return res.status(401).json({ error: 'Inicia sesión de nuevo.' });
  req.usuarioId = sesion.usuarioId;
  next();
}

function soloAdmin(req, res, next) {
  const sesion = leerSesion(req);
  if (!sesion) return res.status(401).json({ error: 'Sesión vencida o inválida.' });
  if (sesion.rol !== 'tienda_admin') return res.status(403).json({ error: 'Solo administradores.' });
  req.usuarioId = sesion.usuarioId;
  next();
}

module.exports = { emitirToken, conSesion, soloAdmin };