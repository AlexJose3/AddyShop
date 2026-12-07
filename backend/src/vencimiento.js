// Cancelación automática de pedidos sin pagar.
//
// Cada 15 minutos busca los pedidos que siguen "pendiente" después de
// PEDIDO_VENCE_HORAS (24 por defecto) y los cancela con motivo 'sin_pago'.
// - Antes de cancelar, si el pedido tiene una transacción de Wompi, le
//   pregunta a Wompi su estado real: así no se cancela un pedido que sí se
//   pagó pero cuyo aviso no llegó (por ejemplo, sin webhook en local).
// - El UPDATE vuelve a exigir estado = 'pendiente': si un pago entra justo en
//   ese momento, gana el pago. Y si Wompi aprueba DESPUÉS de cancelado, el
//   pedido pasa a "pagado" igual (ver aplicarTransaccion en pagos.js).
// - El trigger de la base deja la cancelación en el historial del pedido.
const pool = require('./db');
const { aplicarTransaccion } = require('./pagos');

const HORAS = Number(process.env.PEDIDO_VENCE_HORAS) > 0 ? Number(process.env.PEDIDO_VENCE_HORAS) : 24;
const CADA_MS = 15 * 60 * 1000;

async function revisarEnWompi(transaccionId) {
  const api = (process.env.WOMPI_API_URL || '').replace(/\/$/, '');
  if (!api) return;
  const respuesta = await fetch(`${api}/transactions/${encodeURIComponent(transaccionId)}`);
  if (!respuesta.ok) throw new Error(`Wompi respondió ${respuesta.status}`);
  const { data: tx } = await respuesta.json();
  await aplicarTransaccion(tx);
}

async function cancelarVencidos() {
  const { rows: vencidos } = await pool.query(
    `SELECT id, wompi_transaccion_id FROM pedidos
      WHERE estado = 'pendiente' AND fecha < now() - make_interval(hours => $1)`,
    [HORAS]
  );
  if (vencidos.length === 0) return [];

  for (const p of vencidos.filter((v) => v.wompi_transaccion_id)) {
    try {
      await revisarEnWompi(p.wompi_transaccion_id);
    } catch (err) {
      // Si Wompi no responde se cancela igual: un pago tardío lo revive.
      console.warn(`No se pudo revisar en Wompi el pedido ${p.id}: ${err.message}`);
    }
  }

  const { rows } = await pool.query(
    `UPDATE pedidos SET estado = 'cancelado', motivo_cancelacion = 'sin_pago', cancelado_en = now()
      WHERE id = ANY($1) AND estado = 'pendiente' AND fecha < now() - make_interval(hours => $2)
      RETURNING id`,
    [vencidos.map((v) => v.id), HORAS]
  );
  const ids = rows.map((r) => r.id);
  if (ids.length) console.log(`Pedidos cancelados por no pagarse en ${HORAS} h: ${ids.join(', ')}`);
  return ids;
}

function iniciarVencimiento() {
  const correr = () => cancelarVencidos().catch((err) => console.error('Error cancelando pedidos vencidos:', err));
  correr(); // al arrancar, por si el servidor estuvo apagado
  setInterval(correr, CADA_MS).unref();
}

module.exports = { cancelarVencidos, iniciarVencimiento, HORAS };
