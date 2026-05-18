import { useEffect } from "react";
import { useQuery } from "@apollo/client/react";
import { Mail, MessageSquare, X } from "lucide-react";
import API_CONFIG from "../config/api";
import { GET_PROFILE } from "../graphql/queries/profiles";
import UserAvatar from "./UserAvatar";
import "./BuddyProfileModal.css";

export default function BuddyProfileModal({ user, onClose, onMessage }) {
  const userId = user?.id;

  const { data, loading } = useQuery(GET_PROFILE, {
    variables: { userId: userId || "" },
    skip: !userId,
    context: { uri: API_CONFIG.PROFILE_SERVICE },
  });

  const profile = data?.getProfile;

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  if (!user) {
    return null;
  }

  const courses = profile?.courses?.map((course) => course.name) || [];
  const topics = profile?.topics?.map((topic) => topic.name) || [];
  const preferences = [
    profile?.preferences?.pace,
    profile?.preferences?.mode,
    profile?.preferences?.groupSize
      ? `Group of ${profile.preferences.groupSize}`
      : null,
    profile?.preferences?.style,
  ].filter(Boolean);

  return (
    <div className="buddy-profile-backdrop" role="presentation" onClick={onClose}>
      <div
        className="buddy-profile-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="buddy-profile-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="buddy-profile-close"
          onClick={onClose}
          aria-label="Close profile"
        >
          <X size={20} />
        </button>

        <header className="buddy-profile-header">
          <UserAvatar
            userId={user.id}
            name={user.name}
            avatarUrl={profile?.avatarUrl}
            size={72}
            className="buddy-profile-avatar"
          />
          <div>
            <h2 id="buddy-profile-title">{user.name}</h2>
            {user.email && (
              <p className="buddy-profile-email">
                <Mail size={14} aria-hidden="true" />
                {user.email}
              </p>
            )}
            <p className="buddy-profile-meta">
              {[profile?.major || user.major, profile?.academicYear || user.academicYear]
                .filter(Boolean)
                .join(" · ") || "Profile details not set yet"}
            </p>
          </div>
        </header>

        {loading ? (
          <p className="buddy-profile-loading">Loading profile…</p>
        ) : (
          <div className="buddy-profile-body">
            {profile?.bio && (
              <section>
                <h3>Bio</h3>
                <p>{profile.bio}</p>
              </section>
            )}

            {courses.length > 0 && (
              <section>
                <h3>Courses</h3>
                <ul>
                  {courses.map((course) => (
                    <li key={course}>{course}</li>
                  ))}
                </ul>
              </section>
            )}

            {topics.length > 0 && (
              <section>
                <h3>Study topics</h3>
                <ul>
                  {topics.map((topic) => (
                    <li key={topic}>{topic}</li>
                  ))}
                </ul>
              </section>
            )}

            {preferences.length > 0 && (
              <section>
                <h3>Study preferences</h3>
                <ul>
                  {preferences.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        <footer className="buddy-profile-footer">
          <button type="button" className="buddy-profile-secondary" onClick={onClose}>
            Close
          </button>
          {onMessage && (
            <button
              type="button"
              className="buddy-profile-primary"
              onClick={() => onMessage(user)}
            >
              <MessageSquare size={16} aria-hidden="true" />
              Message
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
