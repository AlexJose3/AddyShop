import { Link } from 'react-router-dom'

export default function Inicio() {
  return (
    <section className="eslogan">
      <h1>Tu estilo, a un clic de distancia.</h1>
      <Link to="/catalogo" className="boton boton-claro">Ver catálogo</Link>
    </section>
  )
}
