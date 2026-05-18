export function isLoggedIn() {
  const token = localStorage.getItem("token");
  const user = localStorage.getItem("user");
  return Boolean(token && user);
}

export function getHomePath() {
  return isLoggedIn() ? "/dashboard" : "/";
}
