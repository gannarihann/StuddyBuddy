import { useState, useRef, useEffect, useCallback } from "react";
import "./ChatApp.css";
import API_CONFIG from "../config/api";
import { getAvatarUrl } from "../utils/avatar";

const messagingServiceUrl = API_CONFIG.MESSAGING_SERVICE;
const userServiceUrl = API_CONFIG.USER_SERVICE;
const matchingServiceUrl = API_CONFIG.MATCHING_SERVICE;

const GET_CONVERSATIONS_QUERY = `
  query GetConversations($userId: String!) {
    getConversations(userId: $userId) {
      id
      participant1Id
      participant2Id
      updatedAt
      unreadCount
      lastMessage {
        id
        content
        createdAt
      }
    }
  }
`;

const GET_CONVERSATION_MESSAGES_QUERY = `
  query GetConversationMessages($conversationId: String!) {
    getConversationMessages(conversationId: $conversationId) {
      id
      conversationId
      senderId
      senderName
      content
      createdAt
      isRead
      readAt
    }
  }
`;

const SEND_MESSAGE_MUTATION = `
  mutation SendMessage(
    $conversationId: String!
    $senderId: String!
    $senderName: String
    $content: String!
  ) {
    sendMessage(
      conversationId: $conversationId
      senderId: $senderId
      senderName: $senderName
      content: $content
    ) {
      id
      conversationId
      senderId
      senderName
      content
      createdAt
      isRead
      readAt
    }
  }
`;

const MARK_AS_READ_MUTATION = `
  mutation MarkMessagesAsRead($conversationId: String!, $userId: String!) {
    markMessagesAsRead(conversationId: $conversationId, userId: $userId) {
      id
    }
  }
`;

const GET_ALL_USERS_QUERY = `
  query GetAllUsers {
    getAllUsers {
      id
      name
    }
  }
`;

const GET_CONNECTIONS_QUERY = `
  query GetConnections($userId: String!) {
    getConnections(userId: $userId) {
      id
      fromUserId
      toUserId
      status
    }
  }
`;

const CREATE_CONVERSATION_MUTATION = `
  mutation CreateConversation($participant1Id: String!, $participant2Id: String!) {
    createConversation(participant1Id: $participant1Id, participant2Id: $participant2Id) {
      id
      participant1Id
      participant2Id
    }
  }
`;

function formatTime(timestamp) {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }).toLowerCase();
}

async function runGraphQL(query, variables = {}, serviceUrl = messagingServiceUrl) {
  const response = await fetch(serviceUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });

  const result = await response.json();

  if (!response.ok || result.errors) {
    const message = result.errors?.[0]?.message || "Request failed";
    console.error(`[ChatApp] GraphQL error (${serviceUrl}):`, message, result.errors);
    throw new Error(message);
  }

  return result.data;
}

function getMessagingWebSocketUrl(serviceUrl) {
  return serviceUrl
    .replace(/^http:/i, "ws:")
    .replace(/^https:/i, "wss:")
    .replace(/\/graphql\/?$/i, "");
}

function normalizeIncomingMessage(payload) {
  return {
    id: payload.messageId || `${payload.conversationId}-${payload.timestamp || Date.now()}`,
    conversationId: payload.conversationId,
    senderId: payload.senderId,
    senderName: payload.senderName,
    content: payload.content,
    createdAt: payload.timestamp || new Date().toISOString(),
    isRead: false,
    readAt: null,
  };
}

function updateConversationsWithIncomingMessage(conversations, incomingMessage, activeConversationId) {
  const alreadyExists = (conv) =>
    Array.isArray(conv.messages) &&
    conv.messages.some((message) => String(message.id) === String(incomingMessage.id));

  return conversations
    .map((conv) => {
      if (String(conv.id) !== String(incomingMessage.conversationId)) {
        return conv;
      }

      const nextMessages = alreadyExists(conv)
        ? conv.messages
        : [...(conv.messages || []), incomingMessage];

      return {
        ...conv,
        messages: nextMessages,
        updatedAt: incomingMessage.createdAt,
        unreadCount:
          String(conv.id) === String(activeConversationId)
            ? 0
            : (conv.unreadCount || 0) + 1,
        lastMessage: {
          id: incomingMessage.id,
          content: incomingMessage.content,
          createdAt: incomingMessage.createdAt,
        },
      };
    })
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

export default function ChatApp() {
  const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
  const currentUserId = String(
    localStorage.getItem("userId") || storedUser.id || storedUser.userId || ""
  );
  const currentUserName =
    localStorage.getItem("userName") ||
    localStorage.getItem("username") ||
    storedUser.name ||
    storedUser.username ||
    storedUser.loginUsername ||
    storedUser.actual_username ||
    currentUserId ||
    "Me";
  const [userNamesById, setUserNamesById] = useState({});

  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState("");
  const [headerOffset, setHeaderOffset] = useState(0);
  const [showStartChatModal, setShowStartChatModal] = useState(false);
  const [connections, setConnections] = useState([]);
  const [availableBuddies, setAvailableBuddies] = useState([]);
  const [loadingBuddies, setLoadingBuddies] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    document.body.classList.add("chatapp-fullscreen");

    const updateHeaderOffset = () => {
      const header = document.querySelector(".header");
      if (!header) {
        setHeaderOffset(0);
        return;
      }
      const rect = header.getBoundingClientRect();
      setHeaderOffset(Math.max(0, Math.round(rect.bottom)));
    };

    updateHeaderOffset();
    window.addEventListener("resize", updateHeaderOffset);

    return () => {
      document.body.classList.remove("chatapp-fullscreen");
      window.removeEventListener("resize", updateHeaderOffset);
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const loadConversations = useCallback(async () => {
    if (!currentUserId) return;

    setLoadingConversations(true);
    setError("");

    try {
      const conversationsData = await runGraphQL(GET_CONVERSATIONS_QUERY, { userId: currentUserId });

      const usersData = await runGraphQL(GET_ALL_USERS_QUERY, {}, userServiceUrl).catch((err) => {
        console.warn("[ChatApp] Failed to load user directory:", err);
        return null;
      });

      const userDirectory = Object.fromEntries(
        (Array.isArray(usersData?.getAllUsers) ? usersData.getAllUsers : []).map((user) => [
          String(user.id),
          user.name || String(user.id),
        ])
      );
      setUserNamesById(userDirectory);
      const loaded = Array.isArray(conversationsData?.getConversations)
        ? conversationsData.getConversations
        : [];

      setConversations(loaded);
      setActiveConversationId((prev) => {
        if (prev && loaded.some((conv) => String(conv.id) === String(prev))) return prev;
        return loaded[0]?.id || null;
      });
    } catch (err) {
      console.error("[ChatApp] Error loading conversations:", err);
      setError(`Failed to load conversations: ${err.message}`);
    } finally {
      setLoadingConversations(false);
    }
  }, [currentUserId]);

  const loadConnections = useCallback(async () => {
    if (!currentUserId) return;

    setLoadingBuddies(true);
    try {
      const connectionsData = await runGraphQL(
        GET_CONNECTIONS_QUERY,
        { userId: currentUserId },
        matchingServiceUrl
      );

      const conns = Array.isArray(connectionsData?.getConnections)
        ? connectionsData.getConnections
        : [];
      setConnections(conns);

      // Filter connections to find those without existing conversations
      const conversationParticipants = new Set();
      conversations.forEach((conv) => {
        conversationParticipants.add(String(conv.participant1Id));
        conversationParticipants.add(String(conv.participant2Id));
      });

      const buddies = conns
        .map((conn) => {
          const otherUserId =
            String(conn.fromUserId) === String(currentUserId)
              ? conn.toUserId
              : conn.fromUserId;
          return {
            id: otherUserId,
            name: userNamesById[otherUserId] || `User ${otherUserId}`,
            avatar: getAvatarUrl({ userId: otherUserId }),
          };
        })
        .filter(
          (buddy) =>
            !conversationParticipants.has(String(buddy.id))
        );

      setAvailableBuddies(buddies);
    } catch (err) {
      console.error("[ChatApp] Error loading connections:", err);
    } finally {
      setLoadingBuddies(false);
    }
  }, [currentUserId, conversations, userNamesById]);

  useEffect(() => {
    if (!currentUserId) {
      setError("No user ID found. Please log in first.");
      return;
    }

    loadConversations();
  }, [currentUserId, loadConversations]);

  useEffect(() => {
    if (showStartChatModal) {
      loadConnections();
    }
  }, [showStartChatModal, loadConnections]);

  useEffect(() => {
    const pendingUserId = localStorage.getItem("pendingChatUserId");
    if (!pendingUserId || conversations.length === 0) {
      return;
    }

    const match = conversations.find((conversation) => {
      const p1 = String(conversation.participant1Id);
      const p2 = String(conversation.participant2Id);
      return p1 === pendingUserId || p2 === pendingUserId;
    });

    if (match) {
      setActiveConversationId(match.id);
      localStorage.removeItem("pendingChatUserId");
    }
  }, [conversations]);

  useEffect(() => {
    if (!activeConversationId || !currentUserId) {
      setMessages([]);
      return;
    }

    let cancelled = false;

    const loadMessages = async () => {
      setLoadingMessages(true);
      try {
        const data = await runGraphQL(
          GET_CONVERSATION_MESSAGES_QUERY,
          { conversationId: activeConversationId },
          messagingServiceUrl
        );

        if (!cancelled) {
          setMessages(Array.isArray(data?.getConversationMessages) ? data.getConversationMessages : []);
        }

        runGraphQL(MARK_AS_READ_MUTATION, {
          conversationId: activeConversationId,
          userId: currentUserId,
        }).catch(() => {});
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to load messages");
          setMessages([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingMessages(false);
        }
      }
    };

    loadMessages();

    return () => {
      cancelled = true;
    };
  }, [activeConversationId, currentUserId]);

  useEffect(() => {
    if (!currentUserId) return;

    const socket = new WebSocket(getMessagingWebSocketUrl(messagingServiceUrl));

    socket.addEventListener("open", () => {
      socket.send(
        JSON.stringify({
          type: "authenticate",
          userId: currentUserId,
        })
      );
    });

    socket.addEventListener("message", (event) => {
      let payload;

      try {
        payload = JSON.parse(event.data);
      } catch {
        return;
      }

      if (payload.type !== "new_message" || String(payload.senderId) === String(currentUserId)) {
        return;
      }

      const incomingMessage = normalizeIncomingMessage(payload);

      setConversations((prev) =>
        updateConversationsWithIncomingMessage(prev, incomingMessage, activeConversationId)
      );

      if (String(incomingMessage.conversationId) === String(activeConversationId)) {
        setMessages((prev) => {
          if (prev.some((message) => String(message.id) === String(incomingMessage.id))) {
            return prev;
          }
          return [...prev, incomingMessage];
        });
      }
    });

    socket.addEventListener("error", () => {
      // Ignore socket errors; the chat still works with manual reloads.
    });

    return () => {
      socket.close();
    };
  }, [activeConversationId, currentUserId]);

  const resolveUserName = (userId) => {
    const normalizedUserId = String(userId || "");
    if (!normalizedUserId) return "Unknown user";
    if (normalizedUserId === currentUserId) return currentUserName;
    return userNamesById[normalizedUserId] || normalizedUserId;
  };

  const contacts = conversations
    .map((conv) => {
      const participant1Id = String(conv?.participant1Id || "");
      const participant2Id = String(conv?.participant2Id || "");
      let otherUserId = "Unknown user";

      if (participant1Id === currentUserId) {
        otherUserId = participant2Id || "Unknown user";
      } else if (participant2Id === currentUserId) {
        otherUserId = participant1Id || "Unknown user";
      } else {
        otherUserId = participant2Id || participant1Id || "Unknown user";
      }

      return {
        id: conv.id,
        conversationId: conv.id,
        name: resolveUserName(otherUserId),
        avatar: getAvatarUrl({ userId: otherUserId, name: resolveUserName(otherUserId) }),
        lastMessage: conv.lastMessage?.content || "No messages yet",
      };
    })
    .filter((contact) =>
      String(contact.name || "").toLowerCase().includes(search.toLowerCase())
    );

  const activeContact =
    conversations
      .map((conv) => {
        const participant1Id = String(conv?.participant1Id || "");
        const participant2Id = String(conv?.participant2Id || "");
        const otherUserId =
          participant1Id === currentUserId
            ? participant2Id
            : participant2Id === currentUserId
              ? participant1Id
              : participant2Id || participant1Id || "Unknown user";

        return {
          conversationId: conv.id,
          name: resolveUserName(otherUserId) || "Unknown user",
          avatar: getAvatarUrl({ userId: otherUserId, name: resolveUserName(otherUserId) }),
        };
      })
      .find((contact) => contact.conversationId === activeConversationId) ||
    null;

  const startNewChat = async (buddyId) => {
    try {
      const data = await runGraphQL(CREATE_CONVERSATION_MUTATION, {
        participant1Id: currentUserId,
        participant2Id: buddyId,
      });

      const newConversation = data.createConversation;
      if (newConversation) {
        setConversations((prev) => [newConversation, ...prev]);
        setActiveConversationId(newConversation.id);
        setShowStartChatModal(false);
        await loadConnections();
      }
    } catch (err) {
      console.error("[ChatApp] Error creating conversation:", err);
      setError(`Failed to start chat: ${err.message}`);
    }
  };

  const sendMessage = () => {
    const trimmed = input.trim();
    if (!trimmed || !activeConversationId || !currentUserId) return;

    const submitMessage = async () => {
      try {
        const data = await runGraphQL(SEND_MESSAGE_MUTATION, {
          conversationId: activeConversationId,
          senderId: currentUserId,
          senderName: currentUserName,
          content: trimmed,
        });

        const newMessage = data.sendMessage;
        setMessages((prev) => [...prev, newMessage]);
        setConversations((prev) =>
          prev
            .map((conv) =>
              conv.id === activeConversationId
                ? {
                    ...conv,
                    messages: [...(conv.messages || []), newMessage],
                    updatedAt: newMessage.createdAt,
                    lastMessage: {
                      id: newMessage.id,
                      content: newMessage.content,
                      createdAt: newMessage.createdAt,
                    },
                  }
                : conv
            )
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
        );

        setInput("");
      } catch (err) {
        setError(err.message || "Failed to send message");
      }
    };

    submitMessage();
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const uiMessages = messages.map((msg) => {
    const isMe = String(msg.senderId) === String(currentUserId);
    const senderSeed = isMe ? currentUserName : msg.senderId;
    return {
      id: msg.id,
      sender: isMe ? "me" : "other",
      text: msg.content,
      time: formatTime(msg.createdAt),
      avatar: getAvatarUrl({ userId: isMe ? currentUserId : msg.senderId, name: senderSeed }),
      senderName: msg.senderName || (isMe ? currentUserName : resolveUserName(msg.senderId)),
    };
  });

  const grouped = uiMessages.reduce((acc, msg) => {
    const last = acc[acc.length - 1];
    if (last && last.sender === msg.sender) {
      last.messages.push(msg);
    } else {
      acc.push({ sender: msg.sender, messages: [msg] });
    }
    return acc;
  }, []);

  return (
    <div className="chat-root" style={{ "--chat-header-offset": `${headerOffset}px` }}>
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <span className="sidebar-title">Chats</span>
        </div>
        <div className="search-wrapper">
          <input
            className="search-input"
            type="text"
            placeholder="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </div>
        <button
          onClick={() => setShowStartChatModal(true)}
          style={{
            width: "calc(100% - 16px)",
            margin: "8px",
            padding: "8px 12px",
            backgroundColor: "#2a9d8f",
            color: "#fff",
            border: "none",
            borderRadius: "6px",
            cursor: "pointer",
            fontSize: "12px",
            fontWeight: "600",
          }}
        >
          + Start New Chat
        </button>
        <div style={{ color: "#fff", fontSize: "12px", padding: "8px" }}>
        </div>
        {error && <div style={{ color: "#ffcccc", fontSize: "11px", padding: "8px", whiteSpace: "pre-wrap" }}>{error}</div>}
        <ul className="contact-list">
          {contacts.map((contact) => (
            <li
              key={contact.id}
              className={`contact-item ${activeConversationId === contact.conversationId ? "active" : ""}`}
              onClick={() => setActiveConversationId(contact.conversationId)}
            >
              <div className="avatar-wrap">
                <img src={contact.avatar} alt={contact.name} className="avatar" />
                <span className="online-dot" />
              </div>
              <div className="contact-info">
                <span className="contact-name">{contact.name}</span>
                {contact.lastMessage && (
                  <span className="contact-preview">{contact.lastMessage}</span>
                )}
              </div>
            </li>
          ))}
          {!loadingConversations && contacts.length === 0 && (
            <li className="contact-item">
              <div className="contact-info">
                <span className="contact-name">No conversations yet</span>
              </div>
            </li>
          )}
        </ul>
        <div className="sidebar-footer">
          <img
            src={getAvatarUrl({ userId: currentUserId, name: currentUserName })}
            alt="Me"
            className="avatar avatar-sm"
          />
          <span className="my-name">{currentUserName}</span>
        </div>
      </aside>

      {/* Main Chat */}
      <main className="chat-main">
        {/* Top Bar */}
        <header className="chat-header">
          <div className="chat-header-left">
            <div className="avatar-wrap">
              <img
                src={activeContact?.avatar || getAvatarUrl({ name: "unknown" })}
                alt={activeContact?.name || "No contact"}
                className="avatar"
              />
              <span className="online-dot" />
            </div>
            <div>
              <p className="chat-contact-name">{activeContact?.name || "Select a conversation"}</p>
            </div>
          </div>
          <div className="chat-header-right">
            <span className="active-status">Active </span>
           
          </div>
        </header>

        {/* Messages */}
        <div className="messages-area">
          <div className="messages-inner">
            {error && <p>{error}</p>}
            {loadingMessages && activeConversationId && <p>Loading messages...</p>}
            {grouped.map((group, gi) => (
              <div key={gi} className={`message-group ${group.sender}`}>
                {group.sender === "me" ? (
                  <>
                    <div className="bubble-stack">
                      {group.messages.map((msg, mi) => (
                        <div key={msg.id} className="bubble-row me">
                          <div className="bubble me">
                            {mi === 0 && <span className="bubble-meta">{msg.senderName}, {msg.time}</span>}
                            <p>{msg.text}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <img src={group.messages[0].avatar} alt="me" className="avatar avatar-msg" />
                  </>
                ) : (
                  <>
                    <img src={group.messages[0].avatar} alt="other" className="avatar avatar-msg" />
                    <div className="bubble-stack">
                      {group.messages.map((msg, mi) => (
                        <div key={msg.id} className="bubble-row other">
                          <div className="bubble other">
                            {mi === 0 && <span className="bubble-meta">{msg.senderName}, {msg.time}</span>}
                            <p>{msg.text}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ))}
            {!loadingMessages && activeConversationId && grouped.length === 0 && (
              <p>No messages yet. Say hello!</p>
            )}
            {!activeConversationId && !loadingConversations && (
              <p>Select a conversation to start chatting.</p>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input */}
        <div className="input-bar">
          <input
            className="message-input"
            type="text"
            placeholder="Enter your message"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKey}
          />
          <button className="send-btn" onClick={sendMessage} disabled={!input.trim()} title="Send">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </div>
      </main>

      {/* Start New Chat Modal */}
      {showStartChatModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => setShowStartChatModal(false)}
        >
          <div
            style={{
              backgroundColor: "#fff",
              borderRadius: "12px",
              width: "90%",
              maxWidth: "400px",
              maxHeight: "80vh",
              display: "flex",
              flexDirection: "column",
              boxShadow: "0 10px 40px rgba(0, 0, 0, 0.3)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                padding: "16px",
                borderBottom: "1px solid #eee",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <h3 style={{ margin: 0, color: "#324055", fontFamily: '"Playfair Display", Georgia, serif' }}>
                Start New Chat
              </h3>
              <button
                onClick={() => setShowStartChatModal(false)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "24px",
                  cursor: "pointer",
                  color: "#666",
                }}
              >
                ×
              </button>
            </div>

            <div
              style={{
                flex: 1,
                overflowY: "auto",
                padding: "12px",
              }}
            >
              {loadingBuddies ? (
                <div style={{ padding: "20px", textAlign: "center", color: "#666" }}>
                  Loading...
                </div>
              ) : availableBuddies.length === 0 ? (
                <div style={{ padding: "20px", textAlign: "center", color: "#666" }}>
                  No available buddies to chat with
                </div>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                  {availableBuddies.map((buddy) => (
                    <li
                      key={buddy.id}
                      style={{
                        padding: "12px",
                        borderBottom: "1px solid #eee",
                        display: "flex",
                        alignItems: "center",
                        cursor: "pointer",
                        transition: "background 0.2s",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#f5f5f5")}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                      onClick={() => startNewChat(buddy.id)}
                    >
                      <img
                        src={buddy.avatar}
                        alt={buddy.name}
                        style={{
                          width: "40px",
                          height: "40px",
                          borderRadius: "50%",
                          marginRight: "12px",
                          objectFit: "cover",
                        }}
                      />
                      <span style={{ color: "#324055", fontWeight: "500" }}>
                        {buddy.name}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

