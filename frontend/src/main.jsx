import React from "react";
import ReactDOM from "react-dom/client";
import {
  ApolloClient,
  InMemoryCache,
  ApolloLink,
  HttpLink,
  from,
} from "@apollo/client";
import { onError } from "@apollo/client/link/error";
import { ApolloProvider } from "@apollo/client/react";
import App from "./App";
import "./index.css";

const userServiceUrl = import.meta.env.VITE_USER_URL || "http://localhost:4001/graphql";
const profileServiceUrl = import.meta.env.VITE_PROFILE_URL || "http://localhost:4006/graphql";
const sessionServiceUrl = import.meta.env.VITE_SESSION_URL || "http://localhost:4007/graphql";
const notificationServiceUrl = import.meta.env.VITE_NOTIFICATION_URL || "http://localhost:4005/graphql";
const matchingServiceUrl = import.meta.env.VITE_MATCHING_URL || "http://localhost:4003/graphql";
const messagingServiceUrl = import.meta.env.VITE_MESSAGING_URL || "http://localhost:4008/graphql";
const availabilityServiceUrl = import.meta.env.VITE_AVAILABILITY_URL || "http://localhost:4002/graphql";

const serviceLinks = {
  user: new HttpLink({ uri: userServiceUrl }),
  profile: new HttpLink({ uri: profileServiceUrl }),
  session: new HttpLink({ uri: sessionServiceUrl }),
  notification: new HttpLink({ uri: notificationServiceUrl }),
  matching: new HttpLink({ uri: matchingServiceUrl }),
  messaging: new HttpLink({ uri: messagingServiceUrl }),
  availability: new HttpLink({ uri: availabilityServiceUrl }),
};

const sessionOperations = [
  "CreateStudySession",
  "RespondToSessionInvitation",
  "JoinSession",
  "LeaveSession",
  "CancelSession",
  "GetUpcomingSessions",
  "GetPastSessions",
  "GetSessionAcceptedMembers",
  "GetPendingInvitations",
  "GetSessionById",
];

const notificationOperations = [
  "GetNotifications",
  "GetUnreadNotifications",
  "GetUnreadCount",
  "MarkAsRead",
  "onMarkAsRead",
  "MarkAllAsRead",
  "DeleteNotification",
  "UpdateNotificationMessage",
];

const profileOperations = [
  "GetProfile",
  "GetProfileByUserId",
  "UpdateProfile",
  "CreateProfile",
  "SaveProfile",
  "AddCourse",
  "AddTopic",
  "SetPreference",
  "UpdatePreference",
  "CreateOrUpdateProfile",
  "UpdateCourse",
  "DeleteCourse",
  "UpdateTopic",
  "DeleteTopic",
  "GetAllProfiles",
  "GetCourseSuggestions",
];

const matchingOperations = [
  "GetMatches",
  "GetMatch",
  "CreateMatch",
  "UpdateMatch",
  "DeleteMatch",
  "GetPendingMatches",
  "AcceptMatch",
  "RejectMatch",
  "GetRecommendations",
  "GenerateRecommendations",
  "CreateBuddyRequest",
  "AcceptBuddyRequest",
  "RejectBuddyRequest",
  "GetIncomingBuddyRequests",
  "GetOutgoingBuddyRequests",
  "GetConnections",
];

const messagingOperations = [
  "GetMessages",
  "SendMessage",
  "GetConversation",
  "GetConversations",
  "GetConversationMessages",
  "GetDirectConversation",
  "DeleteMessage",
  "MarkMessageAsRead",
  "MarkMessagesAsRead",
  "CreateConversation",
];

const availabilityOperations = [
  "GetAvailability",
  "GetAvailabilityByDay",
  "CreateAvailability",
  "UpdateAvailability",
  "DeleteAvailability",
  "SetAvailability",
  "GetUserAvailability",
];

function resolveServiceKey(operationName) {
  if (sessionOperations.includes(operationName)) return "session";
  if (notificationOperations.includes(operationName)) return "notification";
  if (profileOperations.includes(operationName)) return "profile";
  if (matchingOperations.includes(operationName)) return "matching";
  if (messagingOperations.includes(operationName)) return "messaging";
  if (availabilityOperations.includes(operationName)) return "availability";
  return "user";
}

const contextUriLink = new ApolloLink((operation, forward) => {
  const contextUri = operation.getContext().uri;
  if (contextUri) {
    return new HttpLink({ uri: contextUri }).request(operation);
  }
  return forward(operation);
});

const routerLink = new ApolloLink((operation, forward) => {
  const serviceKey = resolveServiceKey(operation.operationName);
  return serviceLinks[serviceKey].request(operation, forward);
});

const errorLink = onError(({ graphQLErrors, networkError, operation }) => {
  if (graphQLErrors?.length) {
    graphQLErrors.forEach((err) => {
      console.error(
        `[GraphQL:${operation.operationName}] ${err.message}`,
        err.extensions || ""
      );
    });
  }

  if (networkError) {
    console.error(
      `[Network:${operation.operationName}] ${networkError.message}`,
      networkError
    );
  }
});

const client = new ApolloClient({
  link: from([errorLink, contextUriLink, routerLink]),
  cache: new InMemoryCache(),
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ApolloProvider client={client}>
      <App />
    </ApolloProvider>
  </React.StrictMode>
);

export { client };
