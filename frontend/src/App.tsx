import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthProvider";
import { ThemeProvider } from "./context/ThemeProvider";
import { publicRoutes } from "./routes/PublicRoutes";
import { privateRoutes } from "./routes/PrivateRoutes";
import { ConsentProvider } from "./context/ConsentProvider";
import NotFoundPage from "./pages/NotFoundPage";

function PublicCanonical() {
  const { pathname } = useLocation();
  useEffect(() => {
    const publicPaths = ["/", "/login", "/politica-de-privacidade", "/termos-de-uso", "/politica-de-cookies", "/privacidade/solicitacao"];
    const link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]') ?? document.createElement("link");
    link.rel = "canonical";
    link.href = `https://adqpal.com.br${pathname}`;
    if (publicPaths.includes(pathname)) document.head.appendChild(link);
    else link.remove();
    return () => link.remove();
  }, [pathname]);
  return null;
}

function App() {
  return (
    <BrowserRouter>
      <PublicCanonical />
      <AuthProvider>
        <ConsentProvider>
          <ThemeProvider>
            <a href="#main-content" className="skip-link">Ir para o conteúdo principal</a>
            <Routes>
              {publicRoutes}
              {privateRoutes}
              <Route path="/" element={<Navigate to="/login" replace />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </ThemeProvider>
        </ConsentProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
