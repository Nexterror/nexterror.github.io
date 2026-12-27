// A autorização real também é aplicada no banco e nas Edge Functions.
// Este guard apenas direciona a interface; não substitui RLS.
export function requireAdmin(profile) {
  if (!profile || profile.role !== "admin") {
    window.location.replace("/app.html");
    return false;
  }
  return true;
}
