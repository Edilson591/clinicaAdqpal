import { Link } from "react-router-dom";
import "../styles/not-found.css";

export default function NotFoundPage() {
  return (
    <main id="main-content" className="not-found">
      <div className="not-found__card">
        <img className="not-found__logo" src="/logo-adqpal.png" alt="Instituto ADQPAL" />
        <p className="not-found__code" aria-label="Erro 404">404</p>
        <h1>Página não encontrada</h1>
        <p className="not-found__description">
          A página que você procura não existe ou pode ter sido movida.
          Confira o endereço ou volte para a página de acesso.
        </p>
        <Link className="not-found__button" to="/login">Voltar para o acesso</Link>
        <div className="not-found__footer">Instituto ADQPAL</div>
      </div>
    </main>
  );
}
