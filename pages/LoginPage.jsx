import { useAuth0 } from "@auth0/auth0-react";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

const LoginPage = () => {
  const { isAuthenticated, loginWithRedirect, isLoading } = useAuth0();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/chat", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-primary-500">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary-400 mx-auto"></div>
          <p className="mt-4 text-primary-100 text-lg">Cargando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-primary-500 px-4">
      <div className="bg-white/10 backdrop-blur-lg rounded-2xl shadow-2xl p-8 max-w-md w-full border border-primary-400/20">
        <div className="text-center">
          {/* Logo */}
          <div className="bg-white rounded-2xl p-4 mb-6 inline-block shadow-lg">
            <img
              src="/unnamed.jpg"
              alt="CharlApp"
              className="w-40 h-40 mx-auto object-contain"
            />
          </div>

          {/* Título */}
          <h1 className="text-3xl font-bold text-white mb-4">
            Bienvenido a CharlApp
          </h1>

          {/* Descripción */}
          <p className="text-primary-100 mb-8">
            Conecta con tu equipo en tiempo real
          </p>

          {/* Botón de inicio de sesión */}
          <button
            onClick={() => loginWithRedirect()}
            className="w-full bg-primary-500 hover:bg-primary-600 text-white font-bold py-4 px-6 rounded-xl transition-all duration-200 shadow-lg hover:shadow-primary-500/50 hover:scale-105"
          >
            Iniciar Sesión
          </button>

          {/* Decoración */}
          <div className="mt-6 flex items-center justify-center space-x-2">
            <div className="h-1 w-12 bg-gradient-to-r from-transparent to-primary-400 rounded"></div>
            <div className="h-2 w-2 bg-primary-400 rounded-full"></div>
            <div className="h-1 w-12 bg-gradient-to-l from-transparent to-primary-400 rounded"></div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
