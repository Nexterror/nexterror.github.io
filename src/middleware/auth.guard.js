import { authService } from "../services/auth.service.js";
import { getMyProfile } from "../services/user.service.js";

// Proteção de rota: exige sessão e perfil ativo dentro do prazo de acesso.
export async function requireActiveUser() {
  const { data: sessionData } = await authService.getSession();
  if (!sessionData.session) {
    window.location.replace("/");
    return null;
  }

  try {
    const profile = await getMyProfile();
    const expired = profile.access_until && new Date(profile.access_until) < new Date();

    if (profile.status !== "active" || expired) {
      await authService.signOut();
      window.location.replace("/?blocked=1");
      return null;
    }
    return profile;
  } catch (error) {
    console.error("Falha ao validar o perfil:", error);
    await authService.signOut();
    window.location.replace("/");
    return null;
  }
}
