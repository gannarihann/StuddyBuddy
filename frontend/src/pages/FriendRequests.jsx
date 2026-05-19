import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@apollo/client/react";
import { Mail, MessageSquare, Search, Users } from "lucide-react";
import API_CONFIG from "../config/api";
import BuddyProfileModal from "../components/BuddyProfileModal";
import UserAvatar from "../components/UserAvatar";
import {
  ACCEPT_BUDDY_REQUEST,
  GET_CONNECTIONS,
  GET_INCOMING_BUDDY_REQUESTS,
  GET_OUTGOING_BUDDY_REQUESTS,
  REJECT_BUDDY_REQUEST,
} from "../graphql/queries/buddyRequests";
import { GET_ALL_USERS } from "../graphql/queries/user";
import { GET_ALL_PROFILES } from "../graphql/queries/profiles";
import { CREATE_CONVERSATION } from "../graphql/mutations";
import "./FriendRequests.css";

const MATCHING_GRAPHQL = API_CONFIG.MATCHING_SERVICE;
const PROFILE_GRAPHQL = API_CONFIG.PROFILE_SERVICE;
const MESSAGING_GRAPHQL = API_CONFIG.MESSAGING_SERVICE;

const TABS = [
  { id: "requests", label: "Requests" },
  { id: "sent", label: "Sent" },
  { id: "connections", label: "Connections" },
];

const STATUS_LABELS = {
  pending: "Pending",
  accepted: "Connected",
  rejected: "Declined",
};

const normalizeSearch = (value) => (value ?? "").toString().trim().toLowerCase();

export default function FriendRequests() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("requests");
  const [searchQuery, setSearchQuery] = useState("");
  const [actioningId, setActioningId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [selectedProfile, setSelectedProfile] = useState(null);
  const userId = localStorage.getItem("userId");

  const {
    data: incomingData,
    loading: incomingLoading,
    error: incomingError,
    refetch: refetchIncoming,
  } = useQuery(GET_INCOMING_BUDDY_REQUESTS, {
    variables: { userId: userId || "" },
    skip: !userId,
    context: { uri: MATCHING_GRAPHQL },
  });

  const {
    data: outgoingData,
    loading: outgoingLoading,
    error: outgoingError,
    refetch: refetchOutgoing,
  } = useQuery(GET_OUTGOING_BUDDY_REQUESTS, {
    variables: { userId: userId || "" },
    skip: !userId,
    context: { uri: MATCHING_GRAPHQL },
  });

  const {
    data: connectionsData,
    loading: connectionsLoading,
    error: connectionsError,
    refetch: refetchConnections,
  } = useQuery(GET_CONNECTIONS, {
    variables: { userId: userId || "" },
    skip: !userId,
    context: { uri: MATCHING_GRAPHQL },
  });

  const {
    data: usersData,
    loading: usersLoading,
    error: usersError,
  } = useQuery(GET_ALL_USERS, {
    skip: !userId,
    context: { uri: API_CONFIG.USER_SERVICE },
  });

  const {
    data: profilesData,
    loading: profilesLoading,
    error: profilesError,
  } = useQuery(GET_ALL_PROFILES, {
    skip: !userId,
    context: { uri: PROFILE_GRAPHQL },
  });

  const [acceptBuddyRequest] = useMutation(ACCEPT_BUDDY_REQUEST, {
    context: { uri: MATCHING_GRAPHQL },
  });
  const [rejectBuddyRequest] = useMutation(REJECT_BUDDY_REQUEST, {
    context: { uri: MATCHING_GRAPHQL },
  });
  const [createConversation] = useMutation(CREATE_CONVERSATION, {
    context: { uri: MESSAGING_GRAPHQL },
  });

  const requestGroups = useMemo(() => {
    const users = usersData?.getAllUsers || [];
    const profiles = profilesData?.getAllProfiles || [];
    const incomingRequests = incomingData?.getIncomingBuddyRequests || [];
    const outgoingRequests = outgoingData?.getOutgoingBuddyRequests || [];
    const connections = connectionsData?.getConnections || [];

    const usersById = new Map(users.map((user) => [user.id, user]));
    const profilesByUserId = new Map(
      profiles.map((profile) => [profile.userId, profile]),
    );

    const mapRequest = (request, otherUserId) => {
      const user = usersById.get(otherUserId);
      const profile = profilesByUserId.get(otherUserId);
      const statusKey = (request.status || "PENDING").toLowerCase();

      return {
        id: request.id,
        fromUserId: request.fromUserId,
        toUserId: request.toUserId,
        otherUserId,
        status: statusKey,
        name: user?.name || "Unknown",
        email: user?.email || "",
        major: profile?.major || "Major not set",
        academicYear: profile?.academicYear || "Year not set",
        avatarUrl: profile?.avatarUrl,
      };
    };

    return {
      incoming: incomingRequests.map((request) =>
        mapRequest(request, request.fromUserId),
      ),
      outgoing: outgoingRequests.map((request) =>
        mapRequest(request, request.toUserId),
      ),
      connections: connections.map((request) =>
        mapRequest(
          request,
          request.fromUserId === userId ? request.toUserId : request.fromUserId,
        ),
      ),
    };
  }, [
    incomingData,
    outgoingData,
    connectionsData,
    usersData,
    profilesData,
    userId,
  ]);

  const visibleRequests = useMemo(() => {
    const list =
      activeTab === "requests"
        ? requestGroups.incoming
        : activeTab === "sent"
          ? requestGroups.outgoing
          : requestGroups.connections;

    const query = normalizeSearch(searchQuery);
    if (!query) {
      return list;
    }

    return list.filter((request) => {
      const haystack = [
        request.name,
        request.email,
        request.major,
        request.academicYear,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [activeTab, requestGroups, searchQuery]);

  const isConnectionsTab = activeTab === "connections";

  const isLoading =
    incomingLoading ||
    outgoingLoading ||
    connectionsLoading ||
    usersLoading ||
    profilesLoading;
  const hasError =
    incomingError ||
    outgoingError ||
    connectionsError ||
    usersError ||
    profilesError;

  const handleAccept = async (request) => {
    if (!userId) return;
    setActionError("");
    setActioningId(request.id);
    try {
      await acceptBuddyRequest({
        variables: {
          fromUserId: request.fromUserId,
          toUserId: request.toUserId,
        },
      });
      await refetchIncoming();
      await refetchOutgoing();
      await refetchConnections();
    } catch {
      setActionError("Unable to accept this request right now.");
    } finally {
      setActioningId(null);
    }
  };

  const handleReject = async (request) => {
    if (!userId) return;
    setActionError("");
    setActioningId(request.id);
    try {
      await rejectBuddyRequest({
        variables: {
          fromUserId: request.fromUserId,
          toUserId: request.toUserId,
        },
      });
      await refetchIncoming();
      await refetchOutgoing();
      await refetchConnections();
    } catch {
      setActionError("Unable to reject this request right now.");
    } finally {
      setActioningId(null);
    }
  };

  const openProfile = (request) => {
    setSelectedProfile({
      id: request.otherUserId,
      name: request.name,
      email: request.email,
      major: request.major,
      academicYear: request.academicYear,
    });
  };

  const handleMessage = (user) => {
    if (!userId) {
      setActionError("Unable to start chat. Please log in.");
      return;
    }

    setActionError("");
    createConversation({
      variables: {
        participant1Id: userId,
        participant2Id: user.id,
      },
    })
      .then(() => {
        setSelectedProfile(null);
        navigate("/chat");
      })
      .catch((err) => {
        const errorMessage =
          err?.graphQLErrors?.[0]?.message || err?.message || "";
        setActionError(
          errorMessage || "Unable to start chat. Please try again."
        );
      });
  };

  if (!userId) {
    return (
      <div className="requests-page">
        <div className="requests-shell">
          <header className="requests-header-container">
            <h1 className="requests-title">
              <Users size={32} aria-hidden="true" />
              Study Buddy Requests
            </h1>
            <p className="requests-subtitle">Log in to view your buddy requests.</p>
          </header>
        </div>
      </div>
    );
  }

  return (
    <div className="requests-page">
      <div className="requests-shell">
        <header className="requests-header-container">
          <div>
            <h1 className="requests-title">
              <Users size={32} aria-hidden="true" />
              Study Buddy Requests
            </h1>
            <p className="requests-subtitle">Manage your study buddy connections</p>
          </div>
        </header>

        <section className="requests-card" aria-label="Buddy requests">
          <div className="requests-controls">
            <div className="requests-tabs" role="tablist" aria-label="Request views">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`requests-tab ${activeTab === tab.id ? "active" : ""}`}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSearchQuery("");
                  }}
                >
                  {tab.label}
                  <span className="requests-tab-count">
                    {requestGroups[tab.id === "requests" ? "incoming" : tab.id === "sent" ? "outgoing" : "connections"].length}
                  </span>
                </button>
              ))}
            </div>

            <label className="requests-search">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                placeholder="Search by name or email…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search buddies"
              />
            </label>
          </div>

          <div
            className={`requests-table-head ${isConnectionsTab ? "connections-layout" : ""}`}
          >
            <span>Student</span>
            {isConnectionsTab && <span>Email</span>}
            <span>Major</span>
            <span>{isConnectionsTab ? "Year" : "Availability"}</span>
            {!isConnectionsTab && <span>Status</span>}
            <span>{isConnectionsTab ? "Actions" : "Action"}</span>
          </div>

          {isLoading ? (
            <p className="requests-empty" role="status">
              Loading requests…
            </p>
          ) : hasError ? (
            <p className="requests-empty" role="alert">
              Unable to load requests right now.
            </p>
          ) : visibleRequests.length === 0 ? (
            <p className="requests-empty" role="status">
              {searchQuery ? "No matches for your search." : "No requests to show."}
            </p>
          ) : (
            <ul className="requests-list">
              {visibleRequests.map((request) => (
                <li key={request.id}>
                  <div
                    className={`requests-row ${isConnectionsTab ? "connections-layout clickable" : ""}`}
                    {...(isConnectionsTab
                      ? {
                          role: "button",
                          tabIndex: 0,
                          onClick: () => openProfile(request),
                          onKeyDown: (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              openProfile(request);
                            }
                          },
                        }
                      : {})}
                  >
                    <div className="requests-student">
                      <UserAvatar
                        userId={request.otherUserId}
                        name={request.name}
                        avatarUrl={request.avatarUrl}
                        size={44}
                        className="requests-avatar-img"
                      />
                      <div>
                        <div className="requests-name">{request.name}</div>
                        {isConnectionsTab && (
                          <span className="requests-hint">View profile</span>
                        )}
                      </div>
                    </div>

                    {isConnectionsTab ? (
                      <div className="requests-email" title={request.email}>
                        <Mail size={14} aria-hidden="true" />
                        <span>{request.email || "No email"}</span>
                      </div>
                    ) : null}

                    <div className="requests-major">{request.major}</div>
                    <div className="requests-availability">
                      {request.academicYear !== "Year not set"
                        ? request.academicYear
                        : "Flexible"}
                    </div>

                    {!isConnectionsTab && (
                      <div className={`requests-status-col ${request.status}`}>
                        {STATUS_LABELS[request.status]}
                      </div>
                    )}

                    <div
                      className="requests-actions"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                    >
                      {isConnectionsTab ? (
                        <>
                          <button
                            type="button"
                            className="requests-btn message"
                            onClick={() => handleMessage({ id: request.otherUserId, name: request.name })}
                            aria-label={`Message ${request.name}`}
                          >
                            <MessageSquare size={14} aria-hidden="true" />
                            Message
                          </button>
                          <button
                            type="button"
                            className="requests-btn view"
                            onClick={() => openProfile(request)}
                          >
                            View profile
                          </button>
                        </>
                      ) : activeTab === "requests" && request.status === "pending" ? (
                        <>
                          <button
                            type="button"
                            className="requests-btn reject"
                            onClick={() => handleReject(request)}
                            disabled={actioningId === request.id}
                          >
                            Decline
                          </button>
                          <button
                            type="button"
                            className="requests-btn accept"
                            onClick={() => handleAccept(request)}
                            disabled={actioningId === request.id}
                          >
                            Accept
                          </button>
                        </>
                      ) : (
                        <span className="requests-muted">
                          {STATUS_LABELS[request.status]}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {actionError && (
          <p className="requests-error" role="alert">
            {actionError}
          </p>
        )}
      </div>

      {selectedProfile && (
        <BuddyProfileModal
          user={selectedProfile}
          onClose={() => setSelectedProfile(null)}
          onMessage={isConnectionsTab ? handleMessage : undefined}
        />
      )}
    </div>
  );
}
