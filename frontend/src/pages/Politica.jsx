import { useEffect } from 'react'
import { Link, NavLink, useParams } from 'react-router-dom'
import { POLITICA_VERSION, TIENDA, faltanDatos } from '../lib/tienda'
import { POLITICAS } from '../lib/politicas'

const Contacto = () => (
  <ul>
    <li>Responsables: {TIENDA.responsables}</li>
    <li>Dirección: {TIENDA.direccion}, {TIENDA.ciudad}</li>
    <li>Correo: {TIENDA.correo}</li>
    <li>WhatsApp: {TIENDA.whatsapp}</li>
  </ul>
)

const Datos = () => (
  <>
    <p>
      Esta política explica cómo {TIENDA.nombre} trata tus datos personales, de acuerdo con la Ley 1581 de 2012
      y sus normas reglamentarias.
    </p>
    <h2>Quién responde por tus datos</h2>
    <Contacto />
    <h2>Qué datos pedimos</h2>
    <ul>
      <li>Para tu cuenta: nombre, correo, celular y contraseña. La contraseña se guarda cifrada y nadie puede leerla.</li>
      <li>Para tus pedidos: nombre de quien recibe, dirección, ciudad, código postal y celular de contacto.</li>
      <li>De tus compras: productos, valor, estado del pago y del envío.</li>
    </ul>
    <p>No guardamos los datos de tu tarjeta ni de tu cuenta bancaria: los escribes directamente en Wompi.</p>
    <h2>Para qué los usamos</h2>
    <ul>
      <li>Crear tu cuenta, verificar tu correo y ayudarte a recuperar la contraseña.</li>
      <li>Procesar, cobrar y entregar tus pedidos, e informarte en qué van.</li>
      <li>Atender cambios, devoluciones, garantías y reclamos.</li>
      <li>Cumplir obligaciones legales y contables.</li>
    </ul>
    <p>No los vendemos ni los usamos para enviarte publicidad.</p>
    <h2>Con quién los compartimos</h2>
    <p>
      Solo con quienes hacen posible tu compra: Wompi (pagos), la transportadora (entrega) y el proveedor de correo
      con el que te enviamos los avisos. También con las autoridades, cuando la ley lo exija.
    </p>
    <h2>Tus derechos</h2>
    <ul>
      <li>Conocer, actualizar y corregir tus datos.</li>
      <li>Pedir prueba de la autorización que nos diste.</li>
      <li>Saber qué uso les hemos dado.</li>
      <li>Revocar la autorización o pedir que los borremos, salvo que debamos conservarlos por ley.</li>
      <li>Consultarlos gratis y presentar quejas ante la Superintendencia de Industria y Comercio.</li>
    </ul>
    <h2>Cómo ejercerlos</h2>
    <p>
      Escríbenos a {TIENDA.correo} con tu nombre, lo que necesitas y un medio para responderte. Respondemos
      las consultas en máximo 10 días hábiles y los reclamos en máximo 15 días hábiles. Si necesitamos más tiempo,
      te avisamos el motivo y la nueva fecha, dentro de los límites de la ley.
    </p>
    <h2>Menores de edad</h2>
    <p>La tienda está dirigida a mayores de 18 años. Si eres menor, la compra debe hacerla tu representante legal.</p>
    <h2>Datos guardados en tu navegador</h2>
    <p>Guardamos en tu navegador el carrito y tu sesión para que la tienda funcione. No usamos cookies de publicidad.</p>
    <h2>Vigencia</h2>
    <p>
      Versión {POLITICA_VERSION}, vigente desde esa fecha. Conservamos tus datos mientras tengas cuenta o mientras
      la ley lo exija. Si cambiamos algo importante, te lo informaremos antes.
    </p>
  </>
)

const Devoluciones = () => (
  <>
    <h2>Derecho de retracto</h2>
    <p>
      Puedes arrepentirte de tu compra dentro de los 5 días hábiles siguientes a la entrega, sin explicar el motivo.
      Devuelve la prenda en las mismas condiciones en que la recibiste; el transporte de esa devolución va por tu cuenta.
      Te reintegramos todo lo que pagaste en máximo 15 días calendario desde que ejerces el derecho.
    </p>
    <p>La ley exceptúa algunos casos, como los bienes de uso personal y los hechos a tu medida.</p>
    <h2>Cambios de talla</h2>
    <p>
      Tienes {TIENDA.diasCambio} desde la entrega para pedir un cambio de talla, si hay unidades disponibles. La prenda
      debe estar sin uso, sin lavar y con etiquetas. Costo del envío del cambio: {TIENDA.costoCambio}.
    </p>
    <h2>Garantía</h2>
    <p>
      Si la prenda llega defectuosa o no es la que pediste, escríbenos con tu número de pedido y fotos. La garantía
      es de {TIENDA.garantia} desde la entrega y no tiene costo para ti: primero se repara la prenda y, si no es posible
      o la falla se repite, puedes elegir entre el cambio o la devolución del dinero.
    </p>
    <h2>Reversión del pago</h2>
    <p>
      Si pagaste por medios electrónicos, puedes pedir la reversión cuando hubo fraude, no pediste la compra, no
      recibiste el producto, llegó defectuoso o no es el que compraste. Tienes 5 días hábiles desde que lo supiste,
      o desde que debías recibirlo, para reclamarnos y avisar a tu banco o al emisor del medio de pago.
    </p>
    <h2>Cómo pedirlo</h2>
    <Contacto />
  </>
)

const Terminos = () => (
  <>
    <h2>Quién vende</h2>
    <Contacto />
    <h2>Tu cuenta</h2>
    <p>Para comprar necesitas una cuenta con datos reales. Cuida tu contraseña y avísanos si alguien más la usa.</p>
    <h2>Productos y precios</h2>
    <p>
      Los precios están en pesos colombianos. El valor definitivo es el que ves al confirmar la compra. Los colores
      pueden verse un poco distintos según la pantalla; revisa la guía de medidas antes de elegir tu talla.
    </p>
    <h2>Pago y disponibilidad</h2>
    <ul>
      <li>El pago se hace en Wompi. El pedido queda confirmado cuando Wompi aprueba el pago.</li>
      <li>Las unidades no quedan apartadas hasta que el pago se aprueba.</li>
      <li>Si un pedido no se paga en 24 horas, se cancela automáticamente.</li>
      <li>Si pagaste y ya no hay unidades, te avisamos y te devolvemos todo el dinero.</li>
    </ul>
    <h2>Envíos, cambios y devoluciones</h2>
    <p>
      Se rigen por la <Link to="/politicas/envios">política de envíos</Link> y la{' '}
      <Link to="/politicas/devoluciones">política de cambios y devoluciones</Link>.
    </p>
    <h2>Reclamos</h2>
    <p>
      Escríbenos primero para resolverlo. También puedes acudir a la{' '}
      <a href="https://www.sic.gov.co" target="_blank" rel="noreferrer">Superintendencia de Industria y Comercio</a>.
      Estos términos se rigen por la ley colombiana y no limitan tus derechos como consumidor.
    </p>
  </>
)

const Envios = () => (
  <>
    <h2>Cobertura</h2>
    <p>Enviamos a {TIENDA.cobertura}.</p>
    <h2>Tiempo de entrega</h2>
    <p>
      {TIENDA.tiempoEnvio}. Si el pedido no llega en 30 días calendario, puedes cancelar
      la compra y te devolvemos todo lo que pagaste.
    </p>
    <h2>Costo</h2>
    <p>El total que pagas en la página corresponde a los productos. Envío: {TIENDA.costoEnvio}.</p>
    <h2>Seguimiento</h2>
    <p>
      Cuando despachemos tu pedido te enviaremos un correo. El estado, la transportadora y la guía también aparecen
      en <Link to="/mis-pedidos">Mis pedidos</Link>.
    </p>
    <h2>Dirección y problemas con la entrega</h2>
    <p>
      Revisa bien la dirección antes de pagar. Si necesitas corregirla, o el paquete llega abierto o dañado, escríbenos
      lo antes posible por WhatsApp al {TIENDA.whatsapp}.
    </p>
  </>
)

const CONTENIDO = { datos: Datos, devoluciones: Devoluciones, terminos: Terminos, envios: Envios }

export default function Politica() {
  const { slug } = useParams()
  const politica = POLITICAS.find((p) => p.slug === slug)

  // Se llega desde el pie de página: hay que volver arriba.
  useEffect(() => { window.scrollTo(0, 0) }, [slug])

  if (!politica) {
    return (
      <section className="politica">
        <h1>Política no encontrada</h1>
        <Link to="/">Volver al inicio</Link>
      </section>
    )
  }

  const Contenido = CONTENIDO[slug]
  return (
    <section className="politica">
      <nav className="politica-menu" aria-label="Políticas">
        {POLITICAS.map((p) => <NavLink key={p.slug} to={`/politicas/${p.slug}`}>{p.corto}</NavLink>)}
      </nav>
      <h1>{politica.titulo}</h1>
      {faltanDatos && (
        <p className="politica-borrador" role="note">
          Borrador: los textos entre [corchetes] son de ejemplo y faltan por completar.
        </p>
      )}
      <Contenido />
    </section>
  )
}
