import React, { useMemo, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@apollo/client/react";
import WhyCard from "../components/WhyCard";
import BuddyCard from "../components/BuddyCard";
import API_CONFIG from "../config/api";
import { GET_ALL_USERS } from "../graphql/queries/user";
import { GET_ALL_PROFILES } from "../graphql/queries/profiles";
import { getAvatarUrl } from "../utils/avatar";
import "./LandingPage.css";

const PROFILE_GRAPHQL = API_CONFIG.PROFILE_SERVICE;

const placeholderBuddies = [
  {
    id: "placeholder-1",
    userId: "placeholder-1",
    name: "Rahma",
    major: "Computer Science",
    year: "3rd Year",
    studyStyle: "Group-focused",
    courses: ["Algorithms", "Databases"],
    avatarSrc: getAvatarUrl({ userId: "placeholder-1", name: "Rahma" }),
    avatarAlt: "Rahma avatar",
  },
  {
    id: "placeholder-2",
    userId: "placeholder-2",
    name: "Omar",
    major: "Software Engineering",
    year: "2nd Year",
    studyStyle: "Project-driven",
    courses: ["Web Dev", "UI/UX"],
    avatarSrc: getAvatarUrl({ userId: "placeholder-2", name: "Omar" }),
    avatarAlt: "Omar avatar",
  },
  {
    id: "placeholder-3",
    userId: "placeholder-3",
    name: "Layla",
    major: "Information Systems",
    year: "4th Year",
    studyStyle: "Morning study sessions",
    courses: ["Networks", "Security"],
    avatarSrc: getAvatarUrl({ userId: "placeholder-3", name: "Layla" }),
    avatarAlt: "Layla avatar",
  },
];

const LandingPage = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const userId = localStorage.getItem("userId");
    const token = localStorage.getItem("token");
    if (userId && token) {
      navigate("/dashboard", { replace: true });
    }
  }, [navigate]);

  const handleConnectClick = (e, userId) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/signup");
    } else {
      navigate(`/match/${userId}`);
    }
  };

  const {
    data: usersData,
    loading: usersLoading,
    error: usersError,
  } = useQuery(GET_ALL_USERS);

  const {
    data: profilesData,
    loading: profilesLoading,
    error: profilesError,
  } = useQuery(GET_ALL_PROFILES, {
    context: { uri: PROFILE_GRAPHQL },
  });

  // Merge users with profiles to build buddy cards.
  const buddyCards = useMemo(() => {
    const users = usersData?.getAllUsers || [];
    const profiles = profilesData?.getAllProfiles || [];
    const userById = new Map(users.map((user) => [user.id, user]));

    const allCards = profiles.reduce((acc, profile) => {
      const user = userById.get(profile.userId);
      if (!user) return acc;

      const courses = profile.courses?.map((course) => course.name) || [];

      acc.push({
        id: profile.id || profile.userId,
        userId: profile.userId,
        name: user.name,
        major: profile.major,
        year: profile.academicYear,
        studyStyle: profile.preferences?.style,
        courses,
        avatarSrc: getAvatarUrl({
          userId: profile.userId,
          name: user.name,
          avatarUrl: profile.avatarUrl,
        }),
        avatarAlt: `${user.name} avatar`,
      });

      return acc;
    }, []);

    // Return max 6 randomly selected users
    if (allCards.length <= 6) {
      return allCards;
    }

    // Fisher-Yates shuffle to pick 6 random users
    const shuffled = [...allCards].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, 6);
  }, [usersData, profilesData]);

  const isLoading = usersLoading || profilesLoading;
  const hasError = usersError || profilesError;
  const showFallbackBuddies =
    !isLoading && (hasError || buddyCards.length === 0);
  const buddyCardsToRender = showFallbackBuddies
    ? placeholderBuddies
    : buddyCards;

  return (
    <div className="landing-container">
      <div className="thq-landing-page-elm">
        {/* Hero / Title Section */}
        <div className="thq-title-elm">
          <span className="thq-text-elm10">StudyBuddy</span>
          <span className="thq-text-elm11">Connect &amp; Lock In</span>
          <Link className="thq-button-elm1" to="/signup">
            <span className="thq-text-elm12">Get Started</span>
          </Link>
        </div>

        {/* Why Study Buddy Section */}
        <div className="thq-whycard-elm">
          <span className="thq-text-elm14">
            “Why do I need a Study Buddy? “
          </span>
          <div className="thq-frame3-elm">
            <WhyCard
              title="Get more done"
              iconSrc="/icon-books.svg"
              description="Hold each other accountable to finish tasks more quickly"
            />
            <WhyCard
              title="Make new friends"
              iconSrc="/icon-friends.svg"
              description="Can't go wrong with more connections!"
            />
            <WhyCard
              title="Make it fun"
              iconSrc="/icon-fun.svg"
              description="Better than studying alone; at least suffer together"
            />
          </div>
        </div>

        {/* Explore Section */}
        <div className="thq-explore-buddies-elm">
          <span className="thq-text-elm13">Explore Potential Buddies</span>
          <p className="thq-explore-subtitle">Find your perfect study partner</p>
        </div>

        {/* Buddy Cards */}
        <div className="thq-buddy-grid">
          {isLoading ? (
            <p>Loading buddies...</p>
          ) : (
            <>
              {showFallbackBuddies && (
                <p className="thq-buddy-fallback-message">
                  Unable to load buddies right now. Here are some sample
                  profiles for you to explore.
                </p>
              )}
              {buddyCardsToRender.length === 0 ? (
                <p>No buddies to show yet.</p>
              ) : (
                buddyCardsToRender.map((buddy) => (
                  <div
                    key={buddy.id}
                    className="buddy-card-container"
                  >
                    <BuddyCard
                      name={buddy.name}
                      major={buddy.major}
                      year={buddy.year}
                      studyStyle={buddy.studyStyle}
                      courses={buddy.courses}
                      avatarSrc={buddy.avatarSrc}
                      avatarAlt={buddy.avatarAlt}
                      userId={buddy.userId}
                      onConnect={(e) => handleConnectClick(e, buddy.userId)}
                    />
                  </div>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default LandingPage;
