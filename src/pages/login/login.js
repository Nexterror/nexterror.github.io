import { authService } from "../../services/auth.service.js";
import { getMyProfile } from "../../services/user.service.js";

const form = document.querySelector("#login-form");
const message = document.querySelector("#login-message");

function hasActiveAccess(profile) {
  if (!profile || profile.status !== "active" || !profile.access_until) return false;
  const expiry = new Date(profile.access_until).getTime();
  return Number.isFinite(expiry) && expiry >= Date.now();
}

async function redirectByRole() {
  const profile = await getMyProfile();

  if (!hasActiveAccess(profile)) {
    await authService.signOut();
    message.textContent = "Seu acesso está suspenso ou venceu. Entre em contato com o administrador.";
    return false;
  }

  if (profile.role === "admin") {
    window.location.replace("./admin.html");
    return true;
  }
  if (profile.role === "client") {
    window.location.replace("./app.html");
    return true;
  }
  throw new Error("Tipo de usuário não reconhecido.");
}

const params = new URLSearchParams(window.location.search);
if (params.get("blocked") === "1") {
  message.textContent = "Seu acesso está suspenso ou venceu. Entre em contato com o administrador.";
}

const { data: existing, error: sessionError } = await authService.getSession();
if (sessionError) console.error(sessionError);
if (existing?.session) {
  try {
    await redirectByRole();
  } catch (error) {
    console.error("Falha ao redirecionar sessão existente:", error);
    await authService.signOut();
    message.textContent = "Não foi possível validar seu perfil. Entre novamente.";
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Verificando...";
  message.textContent = "";

  try {
    const email = form.elements.email.value.trim().toLowerCase();
    const password = form.elements.password.value;
    const { error } = await authService.signIn(email, password);
    if (error) throw error;
    await redirectByRole();
  } catch (error) {
    console.error("Erro no login:", error);
    message.textContent = error.message || "Não foi possível entrar.";
  } finally {
    button.disabled = false;
    button.innerHTML = 'Entrar na plataforma <span>→</span>';
  }
});
