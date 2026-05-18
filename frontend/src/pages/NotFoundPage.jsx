import { Link } from "react-router-dom";
import { getHomePath } from "../utils/auth";
import "./NotFoundPage.css";

export default function NotFoundPage() {
  return (
    <div className="not-found-page">
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist.</p>
      <Link to={getHomePath()} className="not-found-link">
        Go home
      </Link>
    </div>
  );
}
