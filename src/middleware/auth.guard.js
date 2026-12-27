import { authService } from "../services/auth.service.js";
import { getMyProfile } from "../services/user.service.js";

export async function requireActiveUser() {
  const { data: sessionData, error: sessionError } = await authService.getSession();
  if (sessionError || !sessionData.session) {
    window.location.replace("/");
    return null;
  }

  try {
    const profile = await getMyProfile();
    const expiresAt = profile.access_until
      ? new Date(profile.access_until).getTime()
      : NaN;
    const expired = !Number.isFinite(expiresAt) || expiresAt < Date.now();

    if (profile.status !== "active" || expired) {
      await authService.signOut();
      window.location.replace("/?blocked=1");
      return null;
    }
    return profile;
  } catch (error) {
    console.error("Falha ao validar perfil:", error);
    await authService.signOut();
    window.location.replace("/");
    return null;
  }
}
