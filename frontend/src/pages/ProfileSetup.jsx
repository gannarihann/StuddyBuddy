import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { gql } from "@apollo/client";
import { useMutation } from "@apollo/client/react";
import CourseAutocomplete from "../components/CourseAutocomplete";
import { MAJOR_OPTIONS } from "../constants/majors";
import "./ProfileSetup.css";
import { useRef, useEffect } from "react";

const academicYears = [
  "Year 1",
  "Year 2",
  "Year 3",
  "Year 4",
  "Year 5",
  "Year 6",
  "Year 7",
];

const CREATE_PROFILE = gql`
  mutation CreateProfile(
    $userId: String!
    $major: String
    $academicYear: String
    $bio: String
  ) {
    createProfile(
      userId: $userId
      major: $major
      academicYear: $academicYear
      bio: $bio
    ) {
      id
      userId
      major
      academicYear
    }
  }
`;

const ADD_COURSE = gql`
  mutation AddCourse($profileId: String!, $name: String!) {
    addCourse(profileId: $profileId, name: $name) {
      id
      name
    }
  }
`;

const ADD_TOPIC = gql`
  mutation AddTopic($profileId: String!, $name: String!) {
    addTopic(profileId: $profileId, name: $name) {
      id
      name
    }
  }
`;

export default function ProfileSetup() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    major: "",
    academicYear: "",
    bio: "",
    courses: [""],
    studyTopics: [""],
  });
  const [yearOpen, setYearOpen] = useState(false);
  const [majorOpen, setMajorOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);

  const [createProfile] = useMutation(CREATE_PROFILE);
  const [addCourse] = useMutation(ADD_COURSE);
  const [addTopic] = useMutation(ADD_TOPIC);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setMajorOpen(false);
        setYearOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const userId = localStorage.getItem("userId");
      if (!userId) {
        setError("You must be logged in first.");
        setLoading(false);
        return;
      }

      if (!form.major) {
        setError("Please choose your major.");
        setLoading(false);
        return;
      }

      // Create profile
      const { data } = await createProfile({
        variables: {
          userId,
          major: form.major,
          academicYear: form.academicYear,
          bio: form.bio.trim(),
        },
      });

      const profileId = data.createProfile.id;
      localStorage.setItem("profileId", profileId);

      // Add courses (filter out empty strings)
      const courseList = form.courses
        .filter((c) => c.trim() !== "")
        .map((c) => c.trim());
      for (const name of courseList) {
        await addCourse({ variables: { profileId, name } });
      }

      // Add topics (filter out empty strings)
      const topicList = form.studyTopics
        .filter((t) => t.trim() !== "")
        .map((t) => t.trim());
      for (const name of topicList) {
        await addTopic({ variables: { profileId, name } });
      }

      // Mark onboarding step 1 done
      localStorage.setItem("profileSetupDone", "true");

      navigate("/study-preferences");
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleAddCourse = () => {
    setForm((prev) => ({
      ...prev,
      courses: [...prev.courses, ""],
    }));
  };

  const handleRemoveCourse = (index) => {
    setForm((prev) => {
      const newCourses = [...prev.courses];
      newCourses.splice(index, 1);
      // Ensure at least one input remains
      if (newCourses.length === 0) {
        return { ...prev, courses: [""] };
      }
      return { ...prev, courses: newCourses };
    });
  };

  const handleAddTopic = () => {
    setForm((prev) => ({
      ...prev,
      studyTopics: [...prev.studyTopics, ""],
    }));
  };

  const handleRemoveTopic = (index) => {
    setForm((prev) => {
      const newTopics = [...prev.studyTopics];
      newTopics.splice(index, 1);
      if (newTopics.length === 0) {
        return { ...prev, studyTopics: [""] };
      }
      return { ...prev, studyTopics: newTopics };
    });
  };

  const handleCourseChange = (index, value) => {
    setForm((prev) => {
      const newCourses = [...prev.courses];
      newCourses[index] = value;
      return { ...prev, courses: newCourses };
    });
  };

  const handleTopicChange = (index, value) => {
    setForm((prev) => {
      const newTopics = [...prev.studyTopics];
      newTopics[index] = value;
      return { ...prev, studyTopics: newTopics };
    });
  };

  return (
    <div className="ps-body">
      <div className="ps-image-panel">
        <img
          src="https://i.pinimg.com/736x/ae/cf/2e/aecf2e46ccb7efbef79cbab6f8538ac8.jpg"
          alt="Study desk"
          className="ps-bg-image"
        />
      </div>

      <div className="ps-form-panel">
        <h1 className="ps-title">Profile Setup</h1>
        <div className="ps-card">
          <p className="ps-card-subtitle">Setup your profile</p>
          {error && <p className="ps-error">{error}</p>}

          <form onSubmit={handleSave} className="ps-form" ref={dropdownRef}>
            <div className="ps-field">
              <label>Major</label>
              <div className="ps-dropdown-wrapper">
                <button
                  type="button"
                  className="ps-dropdown-btn"
                  onClick={() => setMajorOpen(!majorOpen)}
                >
                  <span style={{ color: form.major ? "var(--navy)" : "var(--teal)" }}>
                    {form.major || "Choose your Major"}
                  </span>
                  <span className="ps-arrow">▾</span>
                </button>
                {majorOpen && (
                  <ul className="ps-dropdown-list">
                    {MAJOR_OPTIONS.map((major) => (
                      <li
                        key={major}
                        onClick={() => {
                          setForm({ ...form, major });
                          setMajorOpen(false);
                        }}
                      >
                        {major}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="ps-field">
              <label>Academic Year</label>
              <div className="ps-dropdown-wrapper">
                <button
                  type="button"
                  className="ps-dropdown-btn"
                  onClick={() => setYearOpen(!yearOpen)}
                >
                  <span style={{ color: form.academicYear ? "var(--navy)" : "var(--teal)" }}>
                    {form.academicYear || "Choose your Academic Year"}
                  </span>
                  <span className="ps-arrow">▾</span>
                </button>
                {yearOpen && (
                  <ul className="ps-dropdown-list">
                    {academicYears.map((y) => (
                      <li
                        key={y}
                        onClick={() => {
                          setForm({ ...form, academicYear: y });
                          setYearOpen(false);
                        }}
                      >
                        {y}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="ps-field">
              <label>Courses</label>
              <div className="input-list">
                {form.courses.map((course, index) => (
                  <div key={index} className="input-item">
                    <CourseAutocomplete
                      value={course}
                      onChange={(value) => handleCourseChange(index, value)}
                      listId={`course-setup-${index}`}
                    />
                    {form.courses.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveCourse(index)}
                        className="remove-btn"
                      >
                        -
                      </button>
                    )}
                  </div>
                ))}
                <button type="button" onClick={handleAddCourse} className="add-btn">
                  +
                </button>
              </div>
            </div>

            <div className="ps-field">
              <label>Study Topics</label>
              <div className="input-list">
                {form.studyTopics.map((topic, index) => (
                  <div key={index} className="input-item">
                    <input
                      type="text"
                      placeholder="Enter a study topic"
                      value={topic}
                      onChange={(e) => handleTopicChange(index, e.target.value)}
                    />
                    {form.studyTopics.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveTopic(index)}
                        className="remove-btn"
                      >
                        -
                      </button>
                    )}
                  </div>
                ))}
                <button type="button" onClick={handleAddTopic} className="add-btn">
                  +
                </button>
              </div>
            </div>

            <div className="ps-field">
              <label>Bio</label>
              <textarea
                rows={4}
                placeholder="Tell others about yourself, your study goals, and what you're looking for in a buddy..."
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                required
              />
            </div>

            <button type="submit" className="ps-save-btn" disabled={loading}>
              {loading ? "Saving..." : "Save & Continue →"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}