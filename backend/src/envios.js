// Envío de pedidos (solo administradores).
//  - PATCH /admin/pedidos/:id/envio  { estado_envio, transportadora, numero_guia }
//    Guarda el envío y, la primera vez que el pedido pasa a "enviado",
//    le manda al cliente un correo con la transportadora y la guía.
// El historial que ve el cliente lo registra el trigger de la base.
const express = require('express');
const pool = require('./db');
const { soloAdmin } = require('./auth');
const correo = require('./correo');

const ESTADOS_ENVIO = ['preparando', 'enviado', 'entregado'];

// Transportadoras con las que trabaja la tienda: formato de su guía y su
// página de rastreo (la misma lista está en frontend/src/lib/transportadoras.js).
const TRANSPORTADORAS = {
  Coordinadora: {
    guia: /^\d{11}$/,
    formato: '11 números',
    rastreo: (guia) => `https://coordinadora.com/rastreo/rastreo-de-guia/detalle-de-rastreo-de-guia/?guia=${guia}`,
  },
};
const frontend = () => (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
const formatoPrecio = (v) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(v);

// Texto opcional de hasta 60 caracteres; vacío → null. undefined = dato inválido.
function textoCorto(valor) {
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== 'string') return undefined;
  const limpio = valor.trim().replace(/\s+/g, ' ');
  if (limpio.length > 60) return undefined;
  return limpio || null;
}

async function avisarEnvio(pedido, detalles) {
  const nombre = pedido.username.split(' ')[0];
  const misPedidos = `${frontend()}/mis-pedidos`;
  const transportadora = TRANSPORTADORAS[pedido.transportadora];
  const rastreo = transportadora && pedido.numero_guia ? transportadora.rastreo(pedido.numero_guia) : null;
  const guia = [
    pedido.transportadora && `Transportadora: ${pedido.transportadora}`,
    pedido.numero_guia && `Número de guía: ${pedido.numero_guia}`,
  ].filter(Boolean);
  const productos = detalles.map((d) => `${d.cantidad} × ${d.nombre ?? 'Producto'} (talla ${d.talla})`);

  await correo.enviarCorreo({
    para: pedido.email,
    asunto: `Tu pedido #${pedido.id} va en camino`,
    texto: [
      `Hola ${nombre},`,
      `Tu pedido #${pedido.id} ya salió de la tienda y va para ${pedido.direccion_envio}, ${pedido.ciudad_envio}.`,
      ...guia,
      '',
      ...productos,
      `Total: ${formatoPrecio(pedido.total)}`,
      '',
      ...(rastreo ? [`Rastrea tu paquete en ${pedido.transportadora}: ${rastreo}`] : []),
      `Sigue tu pedido en AddyShop: ${misPedidos}`,
    ].join('\n'),
    html: correo.plantilla({
      titulo: '¡Tu pedido va en camino!',
      saludo: `Hola ${nombre},`,
      parrafo: `Tu pedido #${pedido.id} ya salió de la tienda y va para ${pedido.direccion_envio}, ${pedido.ciudad_envio}.`,
      detalles: [...guia, ...productos, `Total: ${formatoPrecio(pedido.total)}`],
      boton: rastreo ? `Rastrear en ${pedido.transportadora}` : 'Seguir mi pedido',
      enlace: rastreo ?? misPedidos,
      secundario: rastreo ? { texto: 'Ver mi pedido en AddyShop', enlace: misPedidos } : null,
      nota: rastreo
        ? `En la página de ${pedido.transportadora} ves en qué va tu paquete hasta que llegue. También puedes verlo en "Mis pedidos".`
        : 'Puedes ver en qué va tu pedido en cualquier momento desde "Mis pedidos".',
    }),
  });
}

const router = express.Router();

router.patch('/admin/pedidos/:id/envio', soloAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const { estado_envio: estadoEnvio = null } = req.body ?? {};
  const transportadora = textoCorto(req.body?.transportadora);
  // La guía se guarda sin espacios ni guiones ("560 0000-0000" → "56000000000").
  const guiaEscrita = textoCorto(req.body?.numero_guia);
  const numeroGuia = guiaEscrita ? guiaEscrita.replace(/[\s-]/g, '') : guiaEscrita;

  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Pedido inválido.' });
  if (estadoEnvio !== null && !ESTADOS_ENVIO.includes(estadoEnvio)) {
    return res.status(400).json({ error: 'Estado de envío inválido.' });
  }
  if (transportadora === undefined || numeroGuia === undefined) {
    return res.status(400).json({ error: 'La transportadora y la guía deben tener máximo 60 caracteres.' });
  }
  if (transportadora !== null && !TRANSPORTADORAS[transportadora]) {
    return res.status(400).json({ error: 'Transportadora no disponible.' });
  }
  if (numeroGuia !== null && transportadora === null) {
    return res.status(400).json({ error: 'Elige la transportadora de la guía.' });
  }
  if (numeroGuia !== null && !TRANSPORTADORAS[transportadora].guia.test(numeroGuia)) {
    const { formato } = TRANSPORTADORAS[transportadora];
    return res.status(400).json({ error: `La guía de ${transportadora} debe tener ${formato}.` });
  }
  // El correo de "va en camino" sale al marcar Enviado: debe llevar con qué rastrearlo.
  if (estadoEnvio === 'enviado' && (transportadora === null || numeroGuia === null)) {
    return res.status(400).json({ error: 'Para marcar como Enviado elige la transportadora y escribe el número de guía.' });
  }

  const cliente = await pool.connect();
  let pedido;
  let avisar = false;
  try {
    await cliente.query('BEGIN');
    const { rows } = await cliente.query(
      `SELECT p.id, p.estado, p.aviso_envio_en FROM pedidos p WHERE p.id = $1 FOR UPDATE`,
      [id]
    );
    if (!rows[0]) {
      await cliente.query('ROLLBACK');
      return res.status(404).json({ error: 'Pedido no encontrado.' });
    }
    if (rows[0].estado !== 'pagado') {
      await cliente.query('ROLLBACK');
      return res.status(409).json({ error: 'El envío solo se puede actualizar en pedidos pagados.' });
    }

    // Se "reserva" el aviso dentro de la transacción: si se guarda dos veces
    // a la vez, solo una de las dos manda el correo.
    avisar = estadoEnvio === 'enviado' && rows[0].aviso_envio_en === null;
    const actualizado = await cliente.query(
      `UPDATE pedidos p
          SET estado_envio = $2, transportadora = $3, numero_guia = $4,
              aviso_envio_en = CASE WHEN $5 THEN now() ELSE aviso_envio_en END
         FROM users u
        WHERE p.id = $1 AND u.id = p.usuario_id
        RETURNING p.id, p.total, p.direccion_envio, p.ciudad_envio, p.transportadora,
                  p.numero_guia, u.username, u.email`,
      [id, estadoEnvio, transportadora, numeroGuia, avisar]
    );
    pedido = actualizado.rows[0];
    await cliente.query('COMMIT');
  } catch (err) {
    await cliente.query('ROLLBACK').catch(() => {});
    console.error('Error guardando envío:', err);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  } finally {
    cliente.release();
  }

  if (!avisar) return res.json({ ok: true, correo: null });

  try {
    const { rows: detalles } = await pool.query(
      `SELECT d.cantidad, d.talla, pr.nombre
         FROM pedido_detalles d LEFT JOIN productos pr ON pr.id = d.producto_id
        WHERE d.pedido_id = $1 ORDER BY d.id`,
      [id]
    );
    await avisarEnvio(pedido, detalles);
    res.json({ ok: true, correo: 'enviado' });
  } catch (err) {
    // El envío quedó guardado; se libera el aviso para que al guardar
    // de nuevo como "enviado" se intente mandar otra vez.
    console.error(`No se pudo enviar el correo de envío del pedido ${id}:`, err.message);
    await pool.query('UPDATE pedidos SET aviso_envio_en = NULL WHERE id = $1', [id]).catch(() => {});
    res.json({ ok: true, correo: 'fallo' });
  }
});

module.exports = router;
