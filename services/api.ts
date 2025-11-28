import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5158/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

let interceptorsSetup = false;
let getTokenFunction = null;

// Setup axios interceptors
export const setupAxiosInterceptors = (getAccessTokenSilently: any, logout: any) => {
  // Guardar la función para usar en el interceptor (siempre actualizar)
  getTokenFunction = getAccessTokenSilently;
  
  // Solo configurar el interceptor una vez
  if (interceptorsSetup) {
    return;
  }
  interceptorsSetup = true;

  // Request interceptor - inject Auth0 token
  api.interceptors.request.use(
    async (config) => {
      if (!getTokenFunction) {
        return config;
      }

      try {
        // Get token from Auth0 with proper scopes
        const token = await getTokenFunction({
          authorizationParams: {
            audience: import.meta.env.VITE_AUTH0_AUDIENCE || 'https://charlapp',
            scope: 'openid profile email',
          },
        });
        
        // Inject token into Authorization header
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
          // Solo mostrar el header Authorization
          console.log('📋 Header Authorization:', config.headers.Authorization?.substring(0, 30) + '...');
        }
      } catch (error) {
        // Error silencioso
      }
      
      return config;
    },
    (error) => {
      return Promise.reject(error);
    }
  );

  // Response interceptor - handle 401 errors
  api.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401) {
        // No hacer logout automático
        // logout({ logoutParams: { returnTo: window.location.origin } });
      }
      return Promise.reject(error);
    }
  );
};

export default api;

