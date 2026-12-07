// Pago con Wompi (Web Checkout).
//
// 1. POST /pedidos            Crea el pedido "pendiente" con los precios de la
//                             base (nunca los del navegador) y devuelve los
//                             datos firmados para ir al checkout de Wompi.
// 2. Wompi cobra y redirige a /pago/resultado?id=<transacción>.
// 3. GET /pagos/confirmar     El frontend pide confirmar: el backend le
//                             pregunta a Wompi el estado REAL de la transacción.
// 4. POST /webhooks/wompi     Wompi avisa los cambios de estado (firma
//                             verificada). Solo llega si el backend es público.
//
// Los pasos 3 y 4 usan la misma función, aplicarTransaccion(), que es
// idempotente: si llega dos veces el mismo "aprobado", no descuenta stock dos veces.
const crypto = require('crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const pool = require('./db');
const { conSesion } = require('./auth');

const TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const CHECKOUT_URL = 'https://checkout.wompi.co/p/';
const MONEDA = 'COP';

function config() {
  const faltan = ['WOMPI_PUBLIC_KEY', 'WOMPI_INTEGRITY_SECRET', 'WOMPI_EVENTS_SECRET', 'WOMPI_API_URL']
    .filter((k) => !process.env[k]);
  if (faltan.length) throw new Error(`Faltan variables de Wompi: ${faltan.join(', ')}`);
  return {
    llavePublica: process.env.WOMPI_PUBLIC_KEY,
    secretoIntegridad: process.env.WOMPI_INTEGRITY_SECRET,
    secretoEventos: process.env.WOMPI_EVENTS_SECRET,
    api: process.env.WOMPI_API_URL.replace(/\/$/, ''),
    frontend: (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, ''),
  };
}

const sha256 = (texto) => crypto.createHash('sha256').update(texto).digest('hex');
const aCentavos = (pesos) => Math.round(Number(pesos) * 100);

// Compara sin filtrar por tiempos cuánto coincidió (evita ataques de tiempo).
function iguales(a, b) {
  const x = Buffer.from(String(a).toLowerCase());
  const y = Buffer.from(String(b).toLowerCase());
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// ---------------------------------------------------------------------
// Validación de lo que manda el navegador
// ---------------------------------------------------------------------
const texto = (v, max) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');

function leerPedido(cuerpo) {
  const items = Array.isArray(cuerpo?.items) ? cuerpo.items : [];
  if (items.length === 0 || items.length > 50) throw new ErrorUsuario('El carrito está vacío.');

  // Junta líneas repetidas (mismo producto y talla).
  const lineas = new Map();
  for (const item of items) {
    const id = Number(item?.id);
    const cantidad = Number(item?.cantidad);
    const talla = String(item?.talla ?? '');
    if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(cantidad) || cantidad <= 0 || cantidad > 99 || !TALLAS.includes(talla)) {
      throw new ErrorUsuario('El carrito tiene datos inválidos. Vacíalo y vuelve a agregar los productos.');
    }
    const clave = `${id}|${talla}`;
    const previa = lineas.get(clave);
    lineas.set(clave, { id, talla, cantidad: (previa?.cantidad ?? 0) + cantidad });
  }

  const envio = cuerpo?.envio || {};
  const datos = {
    nombre: texto(envio.nombre, 150),
    direccion: texto(envio.direccion, 255),
    ciudad: texto(envio.ciudad, 100),
    codigoPostal: texto(envio.codigoPostal, 20) || null,
    telefono: texto(envio.telefono, 30).replace(/[\s-]/g, ''),
  };
  if (!datos.nombre || !datos.direccion || !datos.ciudad || !datos.telefono) {
    throw new ErrorUsuario('Completa los datos de envío.');
  }
  if (!/^\d{7,15}$/.test(datos.telefono)) throw new ErrorUsuario('El teléfono de envío no es válido.');

  return { lineas: [...lineas.values()], envio: datos };
}

class ErrorUsuario extends Error {}

// ---------------------------------------------------------------------
// Aplicar el estado de una transacción de Wompi a su pedido
// ---------------------------------------------------------------------
const ESTADOS = { APPROVED: 'pagado', DECLINED: 'fallido', ERROR: 'fallido', VOIDED: 'cancelado', PENDING: 'pendiente' };

async function aplicarTransaccion(tx) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const { rows } = await cliente.query(
      'SELECT id, total, estado FROM pedidos WHERE wompi_referencia = $1 FOR UPDATE',
      [tx.reference]
    );
    const pedido = rows[0];
    if (!pedido) {
      await cliente.query('ROLLBACK');
      return null;
    }

    // Ya estaba pagado: no se toca (evita descontar stock dos veces).
    if (pedido.estado === 'pagado') {
      await cliente.query('ROLLBACK');
      return { pedidoId: pedido.id, estado: 'pagado' };
    }

    // El monto cobrado tiene que ser exactamente el total del pedido.
    if (tx.currency !== MONEDA || Number(tx.amount_in_cents) !== aCentavos(pedido.total)) {
      console.error(`Wompi: monto distinto en pedido ${pedido.id} (transacción ${tx.id}).`);
      await cliente.query('ROLLBACK');
      return { pedidoId: pedido.id, estado: pedido.estado, alerta: 'monto' };
    }

    const nuevo = ESTADOS[tx.status] || 'pendiente';

    // Un pedido cancelado (por ejemplo, por no pagarse en 24 h) solo cambia si
    // Wompi confirma que SÍ se cobró: el dinero ya está, así que se respeta.
    if (pedido.estado === 'cancelado' && nuevo !== 'pagado') {
      await cliente.query('ROLLBACK');
      return { pedidoId: pedido.id, estado: 'cancelado' };
    }
    if (pedido.estado === 'cancelado') {
      console.warn(`Pago tardío: el pedido ${pedido.id} estaba cancelado y Wompi lo aprobó. Pasa a pagado.`);
    }

    if (nuevo === 'pagado') {
      // Descuenta el stock. Si otro cliente se llevó la última unidad
      // mientras éste pagaba, el pedido queda pagado igual (el dinero ya se
      // cobró) y se deja aviso en el log para que la tienda lo resuelva.
      const { rows: detalles } = await cliente.query(
        'SELECT producto_id, SUM(cantidad)::int AS cantidad FROM pedido_detalles WHERE pedido_id = $1 GROUP BY producto_id',
        [pedido.id]
      );
      for (const d of detalles) {
        const r = await cliente.query(
          'UPDATE productos SET stock = stock - $1 WHERE id = $2 AND stock >= $1',
          [d.cantidad, d.producto_id]
        );
        if (r.rowCount === 0) {
          await cliente.query('UPDATE productos SET stock = 0 WHERE id = $1', [d.producto_id]);
          console.warn(`Sobreventa: producto ${d.producto_id} en pedido ${pedido.id}. Revisar inventario.`);
        }
      }
      await cliente.query(
        `UPDATE pedidos SET estado = 'pagado', wompi_transaccion_id = $2, pago_confirmado_en = now(),
             motivo_cancelacion = NULL, cancelado_en = NULL
         WHERE id = $1`,
        [pedido.id, tx.id]
      );
    } else if (nuevo !== pedido.estado) {
      await cliente.query(
        'UPDATE pedidos SET estado = $2, wompi_transaccion_id = $3 WHERE id = $1',
        [pedido.id, nuevo, tx.id]
      );
    }
    await cliente.query('COMMIT');
    return { pedidoId: pedido.id, estado: nuevo };
  } catch (err) {
    await cliente.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    cliente.release();
  }
}

// ---------------------------------------------------------------------
// Rutas
// ---------------------------------------------------------------------
const router = express.Router();
const limitePedidos = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { error: 'Demasiados intentos. Espera unos minutos.' } });
const limiteConfirmar = rateLimit({ windowMs: 60 * 1000, max: 30, message: { error: 'Demasiadas consultas.' } });

router.post('/pedidos', limitePedidos, conSesion, async (req, res) => {
  let datos;
  try {
    datos = leerPedido(req.body);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  let cfg;
  try {
    cfg = config();
  } catch (err) {
    console.error(err.message);
    return res.status(500).json({ error: 'El pago no está configurado.' });
  }

  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');

    // Precios, estado y stock salen de la base, bloqueando las filas.
    const ids = [...new Set(datos.lineas.map((l) => l.id))];
    const { rows: productos } = await cliente.query(
      `SELECT p.id, p.nombre, p.precio, p.stock, p.estado,
              ARRAY(SELECT talla FROM producto_tallas t WHERE t.producto_id = p.id) AS tallas
         FROM productos p WHERE p.id = ANY($1::int[]) FOR UPDATE`,
      [ids]
    );
    const porId = new Map(productos.map((p) => [p.id, p]));

    let totalCentavos = 0;
    const pedidoPorProducto = new Map();
    for (const l of datos.lineas) {
      const p = porId.get(l.id);
      if (!p || p.estado !== 'activo') throw new ErrorUsuario('Un producto del carrito ya no está disponible.');
      if (!p.tallas.includes(l.talla)) throw new ErrorUsuario(`"${p.nombre}" ya no tiene la talla ${l.talla}.`);
      pedidoPorProducto.set(p.id, (pedidoPorProducto.get(p.id) ?? 0) + l.cantidad);
      if (pedidoPorProducto.get(p.id) > p.stock) {
        throw new ErrorUsuario(`De "${p.nombre}" solo quedan ${p.stock} unidades.`);
      }
      l.precio = Number(p.precio);
      totalCentavos += aCentavos(p.precio) * l.cantidad;
    }
    if (totalCentavos <= 0) throw new ErrorUsuario('El total del pedido no es válido.');

    const referencia = `ADDY-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const { rows } = await cliente.query(
      `INSERT INTO pedidos (usuario_id, wompi_referencia, total, estado, nombre_envio,
                            direccion_envio, ciudad_envio, codigo_postal, telefono_envio, fecha)
       VALUES ($1, $2, $3, 'pendiente', $4, $5, $6, $7, $8, now()) RETURNING id`,
      [req.usuarioId, referencia, totalCentavos / 100, datos.envio.nombre, datos.envio.direccion,
        datos.envio.ciudad, datos.envio.codigoPostal, datos.envio.telefono]
    );
    const pedidoId = rows[0].id;
    for (const l of datos.lineas) {
      await cliente.query(
        'INSERT INTO pedido_detalles (pedido_id, producto_id, talla, cantidad, precio) VALUES ($1, $2, $3, $4, $5)',
        [pedidoId, l.id, l.talla, l.cantidad, l.precio]
      );
    }
    const { rows: usuarios } = await cliente.query('SELECT email, username FROM users WHERE id = $1', [req.usuarioId]);
    await cliente.query('COMMIT');

    // Firma de integridad: Wompi rechaza el pago si alguien cambia el monto o
    // la referencia en la URL, porque la firma ya no coincidiría.
    const firma = sha256(`${referencia}${totalCentavos}${MONEDA}${cfg.secretoIntegridad}`);
    const url = new URL(CHECKOUT_URL);
    url.searchParams.set('public-key', cfg.llavePublica);
    url.searchParams.set('currency', MONEDA);
    url.searchParams.set('amount-in-cents', String(totalCentavos));
    url.searchParams.set('reference', referencia);
    url.searchParams.set('signature:integrity', firma);
    url.searchParams.set('redirect-url', `${cfg.frontend}/pago/resultado`);
    if (usuarios[0]?.email) url.searchParams.set('customer-data:email', usuarios[0].email);
    url.searchParams.set('customer-data:full-name', datos.envio.nombre);
    url.searchParams.set('customer-data:phone-number', datos.envio.telefono);
    url.searchParams.set('customer-data:phone-number-prefix', '+57');

    res.status(201).json({ pedidoId, referencia, total: totalCentavos / 100, urlPago: url.toString() });
  } catch (err) {
    await cliente.query('ROLLBACK').catch(() => {});
    if (err instanceof ErrorUsuario) return res.status(409).json({ error: err.message });
    console.error('Error creando pedido:', err);
    res.status(500).json({ error: 'No se pudo crear el pedido.' });
  } finally {
    cliente.release();
  }
});

// No pide sesión: al volver de Wompi el token (15 min) pudo vencer. Es
// seguro porque el estado se le pregunta a Wompi, no al navegador, y solo
// se responde el estado del pedido.
router.get('/pagos/confirmar', limiteConfirmar, async (req, res) => {
  const id = String(req.query.id || '');
  if (!/^[\w-]{5,64}$/.test(id)) return res.status(400).json({ error: 'Transacción inválida.' });

  try {
    const cfg = config();
    const respuesta = await fetch(`${cfg.api}/transactions/${encodeURIComponent(id)}`);
    if (respuesta.status === 404) return res.status(404).json({ error: 'Wompi no encontró esa transacción.' });
    if (!respuesta.ok) throw new Error(`Wompi respondió ${respuesta.status}`);
    const { data: tx } = await respuesta.json();

    const resultado = await aplicarTransaccion(tx);
    if (!resultado) return res.status(404).json({ error: 'No hay un pedido con esa referencia.' });
    res.json({ pedidoId: resultado.pedidoId, estado: resultado.estado, referencia: tx.reference, estadoWompi: tx.status });
  } catch (err) {
    console.error('Error confirmando pago:', err);
    res.status(502).json({ error: 'No se pudo consultar el pago. Intenta de nuevo en un momento.' });
  }
});

// Eventos de Wompi. La firma se calcula con el secreto de eventos: un
// atacante no puede fabricar un "APPROVED" sin conocerlo.
router.post('/webhooks/wompi', async (req, res) => {
  try {
    const cfg = config();
    const { data, signature, timestamp, event } = req.body || {};
    const propiedades = Array.isArray(signature?.properties) ? signature.properties : [];
    const valores = propiedades.map((ruta) => ruta.split('.').reduce((o, k) => o?.[k], data)).join('');
    const esperado = sha256(`${valores}${timestamp}${cfg.secretoEventos}`);
    if (!signature?.checksum || !iguales(esperado, signature.checksum)) {
      return res.status(401).json({ error: 'Firma inválida.' });
    }
    if (event === 'transaction.updated' && data?.transaction) {
      await aplicarTransaccion(data.transaction);
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Error en webhook Wompi:', err);
    res.status(500).json({ error: 'Error procesando el evento.' });
  }
});

module.exports = router;
module.exports.aplicarTransaccion = aplicarTransaccion;
