import * as signalR from "@microsoft/signalr";

const SIGNALR_URL =
  import.meta.env.VITE_API_URL?.replace("/api", "") || "http://localhost:5158";

let connection: signalR.HubConnection | null = null;

export const createConnection = async (
  getAccessToken: () => Promise<string>
) => {
  if (connection) {
    return connection;
  }

  const token = await getAccessToken();

  connection = new signalR.HubConnectionBuilder()
    .withUrl(`${SIGNALR_URL}/hubs/chat`, {
      accessTokenFactory: () => token,
      skipNegotiation: false,
    })
    .withAutomaticReconnect()
    .configureLogging(signalR.LogLevel.Information)
    .build();

  try {
    await connection.start();
  } catch (err) {
    throw err;
  }

  return connection;
};

export const getConnection = () => {
  if (!connection) {
    throw new Error(
      "SignalR connection not initialized. Call createConnection first."
    );
  }
  return connection;
};

export const stopConnection = async () => {
  if (connection) {
    await connection.stop();
    connection = null;
  }
};

export const onReceiveDirectMessage = (callback: (message: any) => void) => {
  if (connection) {
    connection.off("ReceiveDirectMessage");
    connection.on("ReceiveDirectMessage", callback);
  }
};

export const onReceiveGroupMessage = (callback: (message: any) => void) => {
  if (connection) {
    connection.off("ReceiveGroupMessage");
    connection.on("ReceiveGroupMessage", callback);
  }
};

export const onMessageSent = (callback: (message: any) => void) => {
  if (connection) {
    connection.off("MessageSent");
    connection.on("MessageSent", callback);
  }
};

export const onMessageRead = (callback: (data: any) => void) => {
  if (connection) {
    connection.off("MessageRead");
    connection.on("MessageRead", (data) => {
      try {
        callback(data);
      } catch (error) {
        // Error silencioso
      }
    });
  }
};

export const onUserTyping = (callback: (data: any) => void) => {
  if (connection) {
    connection.off("UserTyping");
    connection.on("UserTyping", callback);
  }
};

export const sendDirectMessage = async (
  recipientId: string,
  content: string
) => {
  if (connection) {
    await connection.invoke("SendDirectMessage", recipientId, content);
  }
};

export const sendGroupMessage = async (groupId: string, content: string) => {
  if (connection) {
    await connection.invoke("SendGroupMessage", groupId, content);
  }
};

export const joinGroup = async (groupId: string) => {
  if (connection) {
    await connection.invoke("JoinGroup", groupId);
  }
};

export const leaveGroup = async (groupId: string) => {
  if (connection) {
    await connection.invoke("LeaveGroup", groupId);
  }
};

export const notifyTyping = async (recipientId?: string, groupId?: string) => {
  if (connection) {
    await connection.invoke("UserTyping", recipientId, groupId);
  }
};
