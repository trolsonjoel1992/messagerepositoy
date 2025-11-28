import { useEffect, useState } from "react";
import api from "../services/api";

const ChatSidebar = ({
  currentUser,
  onSelectUser,
  onSelectGroup,
  onLogout,
  selectedUserId,
  selectedGroupId,
  onUserProfileLoaded,
}) => {
  const [users, setUsers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [activeTab, setActiveTab] = useState("users");
  const [loading, setLoading] = useState(true);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [showAddMembers, setShowAddMembers] = useState(null); // ID del grupo al que se añadirán miembros
  const [showRemoveMembers, setShowRemoveMembers] = useState(null); // ID del grupo del que se quitarán miembros
  const [currentUserId, setCurrentUserId] = useState(null); // ID del usuario actual

  useEffect(() => {
    // Esperar un poco para que el interceptor esté listo
    const timer = setTimeout(() => {
      loadData();
    }, 500); // Esperar 500ms para que el interceptor se configure
    
    return () => clearTimeout(timer);
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      // PRIMERO: Enviar perfil del usuario actual si está disponible
      if (currentUser && currentUser.email && currentUser.name) {
        try {
          const profileResponse = await api.post("/auth/me", {
            email: currentUser.email,
            name: currentUser.name,
            picture: currentUser.picture
          });
          // Notificar al padre con el ID del usuario
          if (profileResponse.data?.id && onUserProfileLoaded) {
            onUserProfileLoaded(profileResponse.data.id);
            setCurrentUserId(profileResponse.data.id);
          }
        } catch (error) {
          // Error silencioso
        }
      }
      
      // SEGUNDO: Verificar usuario actual y obtener ID si no se obtuvo antes
      const meResponse = await api.get("/auth/me");
      // Notificar al padre con el ID del usuario si no se había obtenido antes
      if (meResponse.data?.id && onUserProfileLoaded) {
        onUserProfileLoaded(meResponse.data.id);
      }
      
      // DESPUÉS: Cargar usuarios y grupos
      const [usersRes, groupsRes] = await Promise.all([
        api.get("/auth/users"),
        api.get("/groups"),
      ]);

      // Filter out current user from users list
      const filteredUsers = usersRes.data.filter(
        (u) => u.email !== currentUser?.email
      );
      setUsers(filteredUsers);
      setGroups(groupsRes.data);
    } catch (error) {
      // Error silencioso
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) return;
    
    try {
      const response = await api.post("/groups", {
        name: newGroupName,
        description: "",
        memberIds: selectedMemberIds
      });
      
      setShowCreateGroup(false);
      setNewGroupName("");
      setSelectedMemberIds([]);
      await loadData();
    } catch (error) {
      alert("Error al crear el grupo. Intenta de nuevo.");
    }
  };

  const handleAddMembers = async (groupId) => {
    if (selectedMemberIds.length === 0) return;
    
    try {
      for (const userId of selectedMemberIds) {
        await api.post(`/groups/${groupId}/members`, {
          userId: userId
        });
      }
      
      setShowAddMembers(null);
      setSelectedMemberIds([]);
      await loadData();
    } catch (error) {
      alert("Error al añadir miembros. Intenta de nuevo.");
    }
  };

  const toggleMemberSelection = (userId) => {
    setSelectedMemberIds(prev => 
      prev.includes(userId) 
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  return (
    <div className="w-80 bg-slate-800 border-r border-primary-900/30 flex flex-col h-screen overflow-hidden">
      {/* Header */}
      <div className="p-4 bg-primary-500 border-b border-primary-600">
        <div className="flex items-center space-x-3">
          <img
            src={currentUser?.picture || "https://via.placeholder.com/40"}
            alt={currentUser?.name}
            className="w-10 h-10 rounded-full"
          />
          <div className="flex-1 min-w-0">
            <p className="text-white font-semibold truncate">
              {currentUser?.name}
            </p>
            <p className="text-gray-400 text-sm truncate">
              {currentUser?.email}
            </p>
          </div>
              <button
                onClick={onLogout}
                className="p-2 text-white/80 hover:text-white hover:bg-primary-600 rounded-lg transition-colors"
                title="Cerrar Sesión"
              >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
              />
            </svg>
          </button>
        </div>
      </div>

          {/* Tabs */}
          <div className="flex border-b border-primary-900/30">
            <button
              onClick={() => setActiveTab("users")}
              className={`flex-1 py-3 px-4 font-semibold transition-all ${
                activeTab === "users"
                  ? "text-primary-400 border-b-2 border-primary-500 bg-primary-900/30"
                  : "text-gray-400 hover:text-primary-300 hover:bg-primary-900/20"
              }`}
            >
              Usuarios
            </button>
            <button
              onClick={() => setActiveTab("groups")}
              className={`flex-1 py-3 px-4 font-semibold transition-all ${
                activeTab === "groups"
                  ? "text-primary-400 border-b-2 border-primary-500 bg-primary-900/30"
                  : "text-gray-400 hover:text-primary-300 hover:bg-primary-900/20"
              }`}
            >
              Grupos
            </button>
          </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
            {loading ? (
              <div className="flex items-center justify-center h-32">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
              </div>
            ) : (
              <>
                {activeTab === "users" && (
                  <div className="divide-y divide-primary-900/20">
                    {users.length === 0 ? (
                      <div className="p-4 text-center text-gray-500">
                        No se encontraron usuarios
                      </div>
                    ) : (
                      users.map((user) => (
                        <button
                          key={user.id}
                          onClick={() => onSelectUser(user)}
                          className={`w-full p-4 flex items-center space-x-3 hover:bg-primary-900/30 transition-colors ${
                            selectedUserId === user.id ? "bg-primary-900/40 border-l-2 border-primary-500" : ""
                          }`}
                        >
                      <img
                        src={user.picture || "https://via.placeholder.com/40"}
                        alt={user.name}
                        className="w-10 h-10 rounded-full"
                      />
                      <div className="flex-1 text-left min-w-0">
                        <p className="text-white font-medium truncate">
                          {user.name}
                        </p>
                        <p className="text-gray-400 text-sm truncate">
                          {user.email}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}

            {activeTab === "groups" && (
              <>
                <div className="p-3 border-b border-primary-900/30">
                  <button
                    onClick={() => setShowCreateGroup(true)}
                    className="w-full py-2 px-4 bg-primary-500 hover:bg-primary-600 text-white rounded-lg font-medium transition-colors flex items-center justify-center space-x-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    <span>Crear Grupo</span>
                  </button>
                </div>
                <div className="divide-y divide-primary-900/20">
                  {groups.length === 0 ? (
                    <div className="p-4 text-center text-gray-500">
                      No se encontraron grupos
                    </div>
                  ) : (
                    groups.map((group) => (
                      <div
                        key={group.id}
                        className={`hover:bg-primary-900/30 transition-colors ${
                          selectedGroupId === group.id ? "bg-primary-900/40 border-l-2 border-primary-500" : ""
                        }`}
                      >
                        <button
                          onClick={() => onSelectGroup(group)}
                          className="w-full p-4 text-left"
                        >
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 bg-primary-500 rounded-full flex items-center justify-center">
                              <svg
                                className="w-6 h-6 text-white"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                                />
                              </svg>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-white font-medium truncate">
                                {group.name}
                              </p>
                              <p className="text-gray-400 text-sm">
                                {group.memberCount} miembros
                              </p>
                            </div>
                          </div>
                          {group.description && (
                            <p className="mt-2 text-gray-500 text-sm truncate">
                              {group.description}
                            </p>
                          )}
                        </button>
                        <div className="px-4 pb-3 flex gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowAddMembers(group.id);
                            }}
                            className="flex-1 text-sm text-primary-400 hover:text-primary-300 transition-colors"
                            title="Añadir miembros"
                          >
                            + Añadir
                          </button>
                          {group.createdBy === currentUserId && (
                            <>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setShowRemoveMembers(group.id);
                                }}
                                className="flex-1 text-sm text-red-400 hover:text-red-300 transition-colors"
                                title="Quitar miembros"
                              >
                                - Quitar
                              </button>
                              <button
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  if (confirm(`¿Estás seguro de que quieres eliminar el grupo "${group.name}"?`)) {
                                    try {
                                      await api.delete(`/groups/${group.id}`);
                                      loadData();
                                    } catch (error) {
                                      alert('Error al eliminar el grupo');
                                    }
                                  }
                                }}
                                className="text-sm text-red-500 hover:text-red-400 transition-colors"
                                title="Eliminar grupo"
                              >
                                🗑️
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* Modal Quitar Miembros */}
      {showRemoveMembers && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-slate-800 rounded-lg p-6 w-96 max-w-[90vw] border border-primary-900/30">
            <h3 className="text-white text-xl font-semibold mb-4">Quitar Miembros</h3>
            <div className="mb-4 max-h-64 overflow-y-auto">
              {groups.find(g => g.id === showRemoveMembers)?.members
                .filter(memberId => memberId !== groups.find(g => g.id === showRemoveMembers)?.createdBy)
                .map((memberId) => {
                  const member = users.find(u => u.id === memberId);
                  if (!member) return null;
                  return (
                    <div key={memberId} className="flex items-center justify-between p-2 hover:bg-slate-700/50 rounded">
                      <div className="flex items-center space-x-3">
                        <img src={member.picture || "https://via.placeholder.com/32"} alt={member.name} className="w-8 h-8 rounded-full" />
                        <span className="text-white">{member.name}</span>
                      </div>
                      <button
                        onClick={async () => {
                          try {
                            await api.delete(`/groups/${showRemoveMembers}/members/${memberId}`);
                            loadData();
                            setShowRemoveMembers(null);
                          } catch (error) {
                            alert('Error al quitar miembro');
                          }
                        }}
                        className="text-red-400 hover:text-red-300 transition-colors"
                      >
                        Quitar
                      </button>
                    </div>
                  );
                })}
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setShowRemoveMembers(null)}
                className="px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-600 transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Crear Grupo */}
      {showCreateGroup && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-slate-800 rounded-lg p-6 w-96 max-w-[90vw] border border-primary-900/30">
            <h3 className="text-white text-xl font-semibold mb-4">Crear Nuevo Grupo</h3>
            
            <input
              type="text"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="Nombre del grupo"
              className="w-full px-4 py-2 bg-slate-700 text-white rounded-lg border border-primary-900/30 focus:outline-none focus:border-primary-500 mb-4"
            />

            <div className="mb-4 max-h-64 overflow-y-auto">
              <p className="text-gray-400 text-sm mb-2">Selecciona miembros:</p>
              {users.map((user) => (
                <label
                  key={user.id}
                  className="flex items-center space-x-3 p-2 hover:bg-slate-700/50 rounded cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedMemberIds.includes(user.id)}
                    onChange={() => toggleMemberSelection(user.id)}
                    className="w-4 h-4 text-primary-500 rounded focus:ring-primary-500"
                  />
                  <img
                    src={user.picture || "https://via.placeholder.com/32"}
                    alt={user.name}
                    className="w-8 h-8 rounded-full"
                  />
                  <span className="text-white text-sm">{user.name}</span>
                </label>
              ))}
            </div>

            <div className="flex space-x-3">
              <button
                onClick={() => {
                  setShowCreateGroup(false);
                  setNewGroupName("");
                  setSelectedMemberIds([]);
                }}
                className="flex-1 py-2 px-4 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreateGroup}
                disabled={!newGroupName.trim()}
                className="flex-1 py-2 px-4 bg-primary-500 hover:bg-primary-600 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Crear
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Añadir Miembros */}
      {showAddMembers && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-slate-800 rounded-lg p-6 w-96 max-w-[90vw] border border-primary-900/30">
            <h3 className="text-white text-xl font-semibold mb-4">Añadir Miembros</h3>
            
            <div className="mb-4 max-h-64 overflow-y-auto">
              <p className="text-gray-400 text-sm mb-2">Selecciona usuarios para añadir:</p>
              {users.map((user) => (
                <label
                  key={user.id}
                  className="flex items-center space-x-3 p-2 hover:bg-slate-700/50 rounded cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedMemberIds.includes(user.id)}
                    onChange={() => toggleMemberSelection(user.id)}
                    className="w-4 h-4 text-primary-500 rounded focus:ring-primary-500"
                  />
                  <img
                    src={user.picture || "https://via.placeholder.com/32"}
                    alt={user.name}
                    className="w-8 h-8 rounded-full"
                  />
                  <span className="text-white text-sm">{user.name}</span>
                </label>
              ))}
            </div>

            <div className="flex space-x-3">
              <button
                onClick={() => {
                  setShowAddMembers(null);
                  setSelectedMemberIds([]);
                }}
                className="flex-1 py-2 px-4 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={() => handleAddMembers(showAddMembers)}
                disabled={selectedMemberIds.length === 0}
                className="flex-1 py-2 px-4 bg-primary-500 hover:bg-primary-600 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Añadir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatSidebar;

