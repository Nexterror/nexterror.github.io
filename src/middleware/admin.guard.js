export function requireAdmin(profile) {
  if (!profile || profile.role !== "admin") {
    window.location.replace("/app.html");
    return false;
  }
  return true;
}
