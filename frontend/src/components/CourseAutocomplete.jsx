import { useEffect, useMemo, useState } from "react";
import { gql } from "@apollo/client";
import { useLazyQuery } from "@apollo/client/react";
import API_CONFIG from "../config/api";

const GET_COURSE_SUGGESTIONS = gql`
  query GetCourseSuggestions($query: String) {
    getCourseSuggestions(query: $query)
  }
`;

const DEFAULT_COURSES = [
  "Calculus I",
  "Calculus II",
  "Linear Algebra",
  "Discrete Mathematics",
  "Data Structures",
  "Algorithms",
  "Operating Systems",
  "Database Systems",
  "Computer Networks",
  "Software Engineering",
  "Machine Learning",
  "Introduction to Programming",
  "Object-Oriented Programming",
  "Web Development",
  "Statistics",
  "Physics I",
  "Chemistry I",
  "Organic Chemistry",
  "Microeconomics",
  "Macroeconomics",
];

export default function CourseAutocomplete({
  value,
  onChange,
  placeholder = "Enter a course",
  inputClassName = "",
  listId,
}) {
  const [open, setOpen] = useState(false);
  const suggestionListId = listId || `course-suggestions-${Math.random().toString(36).slice(2)}`;

  const [fetchSuggestions, { data, loading }] = useLazyQuery(GET_COURSE_SUGGESTIONS, {
    fetchPolicy: "network-only",
    context: { uri: API_CONFIG.PROFILE_SERVICE },
  });

  useEffect(() => {
    const trimmed = value.trim();
    if (trimmed.length < 1) {
      return;
    }

    const timer = setTimeout(() => {
      fetchSuggestions({ variables: { query: trimmed } }).catch(() => {});
    }, 200);

    return () => clearTimeout(timer);
  }, [value, fetchSuggestions]);

  const suggestions = useMemo(() => {
    const remote = Array.isArray(data?.getCourseSuggestions) ? data.getCourseSuggestions : [];
    const normalized = value.trim().toLowerCase();
    const merged = [...new Set([...remote, ...DEFAULT_COURSES])];

    if (!normalized) {
      return merged.slice(0, 12);
    }

    return merged
      .filter((course) => course.toLowerCase().includes(normalized))
      .slice(0, 12);
  }, [data, value]);

  const showSuggestions = open && suggestions.length > 0 && value.trim().length > 0;

  return (
    <div className="course-autocomplete" style={{ position: "relative", flex: 1 }}>
      <input
        type="text"
        className={inputClassName}
        placeholder={placeholder}
        value={value}
        list={suggestionListId}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        autoComplete="off"
      />
      <datalist id={suggestionListId}>
        {suggestions.map((course) => (
          <option key={course} value={course} />
        ))}
      </datalist>
      {showSuggestions && (
        <ul className="course-suggestions-dropdown" role="listbox">
          {loading && <li className="course-suggestion-muted">Loading...</li>}
          {suggestions.map((course) => (
            <li key={course}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(course);
                  setOpen(false);
                }}
              >
                {course}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
