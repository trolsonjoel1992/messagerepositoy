import { useEffect, useState, useRef } from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import api from '../services/api';
import { sendDirectMessage, sendGroupMessage, notifyTyping, onUserTyping } from '../services/signalr';

const ChatWindow = ({ 
  selectedUser, 
  selectedGroup, 
  messages,
  setMessages,
  signalrReady,
  currentUserId 
}) => {
  const { user } = useAuth0();
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const lastTypingTimeRef = useRef(0);

  useEffect(() => {
    if (selectedUser) {
      loadConversation(selectedUser.id);
    } else if (selectedGroup) {
      loadGroupMessages(selectedGroup.id);
    }
    setTypingUsers([]);
  }, [selectedUser?.id, selectedGroup?.id]);

  // Polling para verificar el estado de lectura de los mensajes (fallback si SignalR no funciona)
  useEffect(() => {
    if (!selectedUser && !selectedGroup) return;
    if (!currentUserId) return;
    
    const checkReadStatus = async () => {
      try {
        if (selectedUser) {
          const response = await api.get(`/messages/conversation/${selectedUser.id}`);
          const directMessages = response.data.filter(m => !m.groupId);
          
          setMessages(prev => {
            // Crear un mapa de los nuevos mensajes para acceso rápido
            const newMessagesMap = new Map(directMessages.map(m => [m.id, m]));
            
            // Verificar si hay cambios y actualizar
            let hasChanges = false;
            const updated = prev.map(prevMsg => {
              const newMsg = newMessagesMap.get(prevMsg.id);
              if (newMsg) {
                // Comparar isRead y readBy
                const isReadChanged = newMsg.isRead !== prevMsg.isRead;
                const readByLength = newMsg.readBy?.length || 0;
                const prevReadByLength = prevMsg.readBy?.length || 0;
                const readByChanged = readByLength !== prevReadByLength;
                
                if (isReadChanged || readByChanged) {
                  hasChanges = true;
                  // Crear un nuevo objeto completamente nuevo para forzar el re-render
                  return {
                    ...newMsg,
                    isOptimistic: prevMsg.isOptimistic
                  };
                }
                // Si no hay cambios, retornar el mensaje anterior (mismo objeto)
                return prevMsg;
              }
              return prevMsg;
            });
            
            // Solo actualizar si hay cambios reales
            return hasChanges ? updated : prev;
          });
        } else if (selectedGroup) {
          const response = await api.get(`/messages/group/${selectedGroup.id}`);
          const groupMessages = response.data.filter(m => m.groupId === selectedGroup.id);
          
          setMessages(prev => {
            // Crear un mapa de los nuevos mensajes para acceso rápido
            const newMessagesMap = new Map(groupMessages.map(m => [m.id, m]));
            
            // Verificar si hay cambios y actualizar
            let hasChanges = false;
            const updated = prev.map(prevMsg => {
              const newMsg = newMessagesMap.get(prevMsg.id);
              if (newMsg) {
                // Comparar isRead y readBy
                const isReadChanged = newMsg.isRead !== prevMsg.isRead;
                const readByLength = newMsg.readBy?.length || 0;
                const prevReadByLength = prevMsg.readBy?.length || 0;
                const readByChanged = readByLength !== prevReadByLength;
                
                if (isReadChanged || readByChanged) {
                  hasChanges = true;
                  // Crear un nuevo objeto completamente nuevo para forzar el re-render
                  return {
                    ...newMsg,
                    isOptimistic: prevMsg.isOptimistic
                  };
                }
                // Si no hay cambios, retornar el mensaje anterior (mismo objeto)
                return prevMsg;
              }
              return prevMsg;
            });
            
            // Solo actualizar si hay cambios reales
            return hasChanges ? updated : prev;
          });
        }
      } catch (error) {
        // Error silencioso
      }
    };
    
    // Ejecutar inmediatamente
    checkReadStatus();
    
    // Luego ejecutar cada 1.5 segundos (más frecuente para tiempo real)
    const interval = setInterval(checkReadStatus, 1500);
    
    return () => clearInterval(interval);
  }, [selectedUser?.id, selectedGroup?.id, currentUserId, setMessages]);

  useEffect(() => {
    if (!signalrReady) {
      return;
    }

    const handleTyping = (data) => {
      const typingUserId = data.userId;
      const typingUserName = data.userName || 'Alguien';
      
      if (selectedUser && typingUserId === selectedUser.id) {
        setTypingUsers(prev => {
          const exists = prev.find(u => u.id === typingUserId);
          if (!exists) {
            return [...prev, { id: typingUserId, name: typingUserName }];
          }
          return prev;
        });
        
        if (typingTimeoutRef.current) {
          clearTimeout(typingTimeoutRef.current);
        }
        typingTimeoutRef.current = setTimeout(() => {
          setTypingUsers(prev => prev.filter(u => u.id !== typingUserId));
        }, 3000);
      } else if (selectedGroup && data.groupId === selectedGroup.id) {
        setTypingUsers(prev => {
          const exists = prev.find(u => u.id === typingUserId);
          if (!exists) {
            return [...prev, { id: typingUserId, name: typingUserName }];
          }
          return prev;
        });
        
        if (typingTimeoutRef.current) {
          clearTimeout(typingTimeoutRef.current);
        }
        typingTimeoutRef.current = setTimeout(() => {
          setTypingUsers(prev => prev.filter(u => u.id !== typingUserId));
        }, 3000);
      }
    };

    onUserTyping(handleTyping);

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [signalrReady, selectedUser, selectedGroup]);

  useEffect(() => {
    if (!loading && messagesContainerRef.current && messages.length > 0) {
      setTimeout(() => {
        const container = messagesContainerRef.current;
        if (container) {
          container.scrollTop = container.scrollHeight;
        }
      }, 100);
    }
  }, [loading, messages.length]);

  useEffect(() => {
    if (messagesContainerRef.current && messages.length > 0) {
      const container = messagesContainerRef.current;
      setTimeout(() => {
        container.scrollTop = container.scrollHeight;
      }, 10);
    }
  }, [messages]);

  const loadConversation = async (recipientId) => {
    setLoading(true);
    setMessages([]);
    try {
      const response = await api.get(`/messages/conversation/${recipientId}`);
      const directMessages = response.data.filter(m => !m.groupId);
      setMessages(directMessages);
      
      if (directMessages.length > 0 && currentUserId) {
        setTimeout(() => {
          markMessagesAsRead(recipientId, null);
        }, 300);
      }
    } catch (error) {
      // Error silencioso
    } finally {
      setLoading(false);
    }
  };

  const loadGroupMessages = async (groupId) => {
    setLoading(true);
    setMessages([]);
    try {
      const response = await api.get(`/messages/group/${groupId}`);
      const groupMessages = response.data.filter(m => m.groupId === groupId);
      setMessages(groupMessages);
      
      if (groupMessages.length > 0 && currentUserId) {
        setTimeout(() => {
          markMessagesAsRead(null, groupId);
        }, 500);
      }
    } catch (error) {
      // Error silencioso
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const value = e.target.value;
    setNewMessage(value);
    
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    
    const now = Date.now();
    if (value.trim().length > 0 && now - lastTypingTimeRef.current > 500) {
      lastTypingTimeRef.current = now;
      
      if (signalrReady) {
        if (selectedUser) {
          notifyTyping(selectedUser.id, null);
        } else if (selectedGroup) {
          notifyTyping(null, selectedGroup.id);
        }
      }
    }
    
    typingTimeoutRef.current = setTimeout(() => {
      // El indicador se ocultará automáticamente
    }, 3000);
  };

  const markMessagesAsRead = async (recipientId, groupId) => {
    if (!currentUserId) {
      return;
    }
    
    try {
      if (recipientId) {
        await api.post(`/messages/mark-read`, { recipientId });
      } else if (groupId) {
        await api.post(`/messages/mark-read`, { groupId });
      }
    } catch (error) {
      // Error silencioso
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    
    if (!newMessage.trim() || sending) return;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    setTypingUsers([]);

    const messageContent = newMessage.trim();
    setNewMessage('');
    setSending(true);
    
    const optimisticMessage = {
      id: `temp-${Date.now()}`,
      content: messageContent,
      senderId: currentUserId || 'temp',
      senderName: user?.name || 'Tú',
      senderPicture: user?.picture,
      recipientId: selectedUser?.id,
      timestamp: new Date().toISOString(),
      isRead: false,
      isOptimistic: true
    };
    
    setMessages(prev => [...prev, optimisticMessage]);
    
    try {
      if (selectedUser && signalrReady) {
        await sendDirectMessage(selectedUser.id, messageContent);
      } else if (selectedGroup && signalrReady) {
        await sendGroupMessage(selectedGroup.id, messageContent);
      } else {
        await api.post('/messages', {
          content: messageContent,
          recipientId: selectedUser?.id,
          groupId: selectedGroup?.id
        });
      }
    } catch (error) {
      setMessages(prev => prev.filter(m => m.id !== optimisticMessage.id));
    } finally {
      setSending(false);
    }
  };

  const chatTitle = selectedUser ? selectedUser.name : selectedGroup?.name || '';
  const chatSubtitle = selectedUser 
    ? selectedUser.email 
    : selectedGroup 
      ? `${selectedGroup.memberCount} miembros` 
      : '';

  return (
    <div className="flex-1 flex flex-col bg-slate-900 overflow-hidden h-full">
      <div className="px-6 py-4 bg-primary-500 border-b border-primary-600">
        <div className="flex items-center space-x-3">
          {selectedUser ? (
            <img 
              src={selectedUser.picture || 'https://via.placeholder.com/40'} 
              alt={selectedUser.name}
              className="w-10 h-10 rounded-full"
            />
          ) : (
            <div className="w-10 h-10 bg-primary-600 rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
          )}
          <div>
            <h2 className="text-white font-semibold text-lg">{chatTitle}</h2>
            <p className="text-gray-400 text-sm">{chatSubtitle}</p>
          </div>
        </div>
      </div>

      <div 
        ref={messagesContainerRef} 
        className="overflow-y-auto p-6 custom-scrollbar"
        style={{ 
          flex: '1 1 0',
          minHeight: 0,
          maxHeight: '100%',
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'auto'
        }}
      >
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <svg className="mx-auto h-16 w-16 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <p className="mt-4 text-gray-500">Aún no hay mensajes</p>
              <p className="mt-1 text-gray-600 text-sm">¡Inicia la conversación!</p>
            </div>
          </div>
        ) : (
          <div style={{ marginTop: 'auto', paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {messages.map((message, index) => {
              const isOwnMessage = message.senderId === currentUserId;
              
              return (
                <div
                  key={`${message.id}-${message.isRead ? 'read' : 'unread'}-${message.readBy?.length || 0}-${index}`}
                  className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'} animate-slideUp`}
                >
                  <div className={`flex items-end space-x-2 max-w-lg ${isOwnMessage ? 'flex-row-reverse space-x-reverse' : ''}`}>
                    {!isOwnMessage && (
                      <img 
                        src={message.senderPicture || 'https://via.placeholder.com/32'} 
                        alt={message.senderName}
                        className="w-8 h-8 rounded-full"
                      />
                    )}
                    <div>
                      {!isOwnMessage && (
                        <p className="text-xs text-gray-400 mb-1 px-3">{message.senderName}</p>
                      )}
                      <div className={isOwnMessage ? 'message-sent' : 'message-received'}>
                        <p className="text-sm">{message.content}</p>
                        <div className={`flex items-center gap-1 mt-1 ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
                          <p className={`text-xs ${isOwnMessage ? 'text-primary-100' : 'text-gray-400'}`}>
                            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                          {isOwnMessage && (() => {
                            const isMessageRead = message.isRead || (message.readBy && message.readBy.length > 0);
                            return (
                              <span 
                                className={isMessageRead ? 'text-blue-400' : 'text-gray-500'} 
                                title={isMessageRead ? 'Leído' : 'Enviado'}
                              >
                                {isMessageRead ? (
                                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                    <path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" />
                                    <path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" transform="translate(-4 0)" />
                                  </svg>
                                ) : (
                                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                  </svg>
                                )}
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            {typingUsers.length > 0 && (
              <div className="flex justify-start animate-slideUp">
                <div className="flex items-center space-x-2 max-w-lg">
                  <div className="message-received">
                    <div className="flex items-center space-x-1">
                      <span className="text-xs text-gray-400 italic">
                        {typingUsers.map(u => u.name).join(', ')} {typingUsers.length === 1 ? 'está escribiendo' : 'están escribiendo'}...
                      </span>
                      <div className="flex space-x-1">
                        <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                        <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} style={{ height: '1px' }} />
          </div>
        )}
      </div>

      <div className="p-4 bg-primary-500 border-t border-primary-600">
        <form onSubmit={handleSendMessage} className="flex space-x-3">
          <input
            type="text"
            value={newMessage}
            onChange={handleInputChange}
            placeholder="Escribe un mensaje..."
            className="input-field flex-1"
            disabled={sending}
          />
          <button
            type="submit"
            disabled={!newMessage.trim() || sending}
            className="bg-white text-primary-500 hover:bg-gray-100 font-semibold px-6 py-3 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
          >
            {sending ? (
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatWindow;
