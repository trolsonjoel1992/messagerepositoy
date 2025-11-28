import { useAuth0 } from '@auth0/auth0-react';
import { useEffect, useState, useRef } from 'react';
import { setupAxiosInterceptors } from '../services/api';
import api from '../services/api';
import { createConnection, onReceiveDirectMessage, onReceiveGroupMessage, onMessageSent, onMessageRead, stopConnection } from '../services/signalr';
import ChatSidebar from '../components/ChatSidebar';
import ChatWindow from '../components/ChatWindow';

const ChatPage = () => {
  const { user, logout, getAccessTokenSilently } = useAuth0();
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [messages, setMessages] = useState([]);
  const [signalrReady, setSignalrReady] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(null);
  const signalrInitialized = useRef(false);

  // Configurar listener de SignalR que filtra por conversación actual
  useEffect(() => {
    if (!signalrReady || !currentUserId) {
      return;
    }

    const handleDirectMessage = (message) => {
      if (!currentUserId) {
        return;
      }
      
      // CRÍTICO: Solo procesar mensajes directos (sin groupId)
      if (message.groupId) {
        return;
      }
      
      // Solo procesar si hay un usuario seleccionado (no grupo)
      if (!selectedUser || selectedGroup) {
        return;
      }
      
      // El mensaje es para mí si el recipientId es mi ID
      const isForMe = message.recipientId === currentUserId;
      // El mensaje es de la conversación actual si el senderId es el usuario seleccionado
      const isFromSelectedUser = message.senderId === selectedUser.id;
      
      // Agregar mensaje si:
      // 1. Es para mí Y es de la conversación actual (el otro usuario me envía un mensaje)
      if (isForMe && isFromSelectedUser) {
        setMessages(prev => {
          // Evitar duplicados por ID o por contenido similar
          const exists = prev.some(m => {
            if (m.id === message.id) return true;
            // No comparar mensajes optimistas con reales
            if (m.isOptimistic) return false;
            if (m.content === message.content && 
                m.senderId === message.senderId && 
                Math.abs(new Date(m.timestamp || 0) - new Date(message.timestamp || 0)) < 2000) {
              return true;
            }
            return false;
          });
          if (exists) {
            return prev;
          }
          return [...prev, message];
        });
      }
    };

    const handleGroupMessage = (message) => {
      // CRÍTICO: Solo procesar si hay un grupo seleccionado (no usuario)
      if (!selectedGroup || selectedUser) {
        return;
      }
      
      // Solo agregar si el mensaje es del grupo seleccionado
      if (message.groupId === selectedGroup.id) {
        setMessages(prev => {
          const exists = prev.some(m => {
            if (m.id === message.id) return true;
            if (m.isOptimistic) return false;
            if (m.content === message.content && 
                m.senderId === message.senderId && 
                Math.abs(new Date(m.timestamp || 0) - new Date(message.timestamp || 0)) < 2000) {
              return true;
            }
            return false;
          });
          if (exists) {
            return prev;
          }
          return [...prev, message];
        });
      }
    };

    const handleMessageRead = (messageDto) => {
      // Validar que el mensaje tiene un ID
      if (!messageDto || !messageDto.id) {
        return;
      }
      
      // El backend ahora envía el mensaje completo actualizado (MessageDto)
      // Actualizar el mensaje en la lista con los datos completos
      setMessages(prev => {
        const messageIndex = prev.findIndex(m => m.id === messageDto.id);
        
        if (messageIndex === -1) {
          // Aún así, intentar agregar el mensaje si es de la conversación actual
          if (selectedUser && messageDto.recipientId === selectedUser.id && messageDto.senderId === currentUserId) {
            return [...prev, messageDto];
          }
          if (selectedGroup && messageDto.groupId === selectedGroup.id && messageDto.senderId === currentUserId) {
            return [...prev, messageDto];
          }
          return prev;
        }
        
        // Crear un nuevo array usando map para que React detecte el cambio
        // Forzar creación de nuevo array para que React detecte el cambio
        const updated = [...prev];
        updated[messageIndex] = { 
          ...messageDto,
          // Preservar propiedades locales si es necesario
          isOptimistic: prev[messageIndex].isOptimistic
        };
        
        return updated;
      });
    };

    const handleMessageSent = (message) => {
      // Cuando envías un mensaje, reemplazar el mensaje optimista con el real
      // Si es mensaje directo (sin groupId)
      if (!message.groupId && selectedUser && !selectedGroup) {
        if (message.senderId === currentUserId && message.recipientId === selectedUser.id) {
          setMessages(prev => {
            // Remover mensaje optimista si existe
            const withoutOptimistic = prev.filter(m => !m.isOptimistic || m.content !== message.content);
            // Verificar si el mensaje real ya existe
            const exists = withoutOptimistic.some(m => m.id === message.id);
            if (exists) return withoutOptimistic;
            // Agregar mensaje real
            return [...withoutOptimistic, message];
          });
        }
      } 
      // Si es mensaje de grupo
      else if (message.groupId && selectedGroup && !selectedUser) {
        if (message.groupId === selectedGroup.id && message.senderId === currentUserId) {
          setMessages(prev => {
            // Remover mensaje optimista si existe
            const withoutOptimistic = prev.filter(m => !m.isOptimistic || m.content !== message.content);
            // Verificar si el mensaje real ya existe
            const exists = withoutOptimistic.some(m => m.id === message.id);
            if (exists) return withoutOptimistic;
            // Agregar mensaje real
            return [...withoutOptimistic, message];
          });
        }
      }
    };

    // Configurar listeners
    onReceiveDirectMessage(handleDirectMessage);
    onReceiveGroupMessage(handleGroupMessage);
    onMessageSent(handleMessageSent);
    onMessageRead(handleMessageRead);

    // Cleanup - remover listeners cuando cambia la conversación
    return () => {
      // Los listeners se removerán automáticamente cuando se configuren nuevos
    };
  }, [signalrReady, selectedUser, selectedGroup, currentUserId]);

  useEffect(() => {
    // Solo inicializar una vez
    if (signalrInitialized.current) return;
    signalrInitialized.current = true;

    const initialize = async () => {
      try {
        // Primero configurar interceptores
        setupAxiosInterceptors(getAccessTokenSilently, logout);
        
        // Esperar un poco para que el interceptor se configure
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Obtener token para verificar que funciona
        const token = await getAccessTokenSilently({
          authorizationParams: {
            audience: import.meta.env.VITE_AUTH0_AUDIENCE || 'https://charlapp',
            scope: 'openid profile email',
          }
        });
        
        // PRIMERO: Enviar perfil del usuario al backend ANTES de inicializar SignalR
        if (user && user.email && user.name) {
          try {
            console.log('Enviando perfil al backend:', user.name, user.email);
            const profileResponse = await api.post("/auth/me", {
              email: user.email,
              name: user.name,
              picture: user.picture
            });
            // Guardar el ID del usuario actual
            if (profileResponse.data?.id) {
              setCurrentUserId(profileResponse.data.id);
            }
          } catch (error) {
            // Error silencioso
          }
        }
        
        // Inicializar SignalR
        await createConnection(() => Promise.resolve(token));
        setSignalrReady(true);

      } catch (error) {
        // Error silencioso
      }
    };

    initialize();

    return () => {
      stopConnection();
      signalrInitialized.current = false;
    };
  }, []); // Sin dependencias para evitar el loop

  const handleLogout = () => {
    stopConnection();
    logout({ logoutParams: { returnTo: window.location.origin } });
  };

  return (
    <div className="h-screen flex bg-slate-950 overflow-hidden">
      <ChatSidebar
        currentUser={user}
        onSelectUser={(user) => {
          setSelectedUser(user);
          setSelectedGroup(null);
          setMessages([]);
        }}
        onSelectGroup={(group) => {
          setSelectedGroup(group);
          setSelectedUser(null);
          setMessages([]);
        }}
        onLogout={handleLogout}
        selectedUserId={selectedUser?.id}
        selectedGroupId={selectedGroup?.id}
        onUserProfileLoaded={(userId) => {
          if (userId && !currentUserId) {
            setCurrentUserId(userId);
          }
        }}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        {selectedUser || selectedGroup ? (
          <ChatWindow
            selectedUser={selectedUser}
            selectedGroup={selectedGroup}
            messages={messages}
            setMessages={setMessages}
            signalrReady={signalrReady}
            currentUserId={currentUserId}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center bg-slate-900">
            <div className="text-center">
              <svg 
                className="mx-auto h-24 w-24 text-gray-600" 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={1.5} 
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" 
                />
              </svg>
              <h3 className="mt-6 text-2xl font-semibold text-gray-300">
                Selecciona una conversación
              </h3>
              <p className="mt-2 text-gray-500">
                Elige un usuario o grupo de la barra lateral para comenzar a chatear
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatPage;
