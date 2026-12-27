import { authService } from "../../services/auth.service.js";

const form = document.querySelector("#login-form");
const message = document.querySelector("#login-message");

// Se já existe sessão, encaminha o usuário sem exigir novo login.
const { data: existing } = await authService.getSession();
if (existing.session) window.location.replace("/app.html");

const params = new URLSearchParams(window.location.search);
if (params.get("blocked") === "1") {
  message.textContent = "Seu acesso está suspenso ou venceu. Entre em contato com o administrador.";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  button.disabled = true;
  button.textContent = "Verificando...";
  message.textContent = "";

  const email = form.email.value.trim();
  const password = form.password.value;

  try {
    const { error } = await authService.signIn(email, password);
    if (error) throw error;
    window.location.replace("/app.html");
  } catch (error) {
    message.textContent = error.message || "Não foi possível entrar.";
  } finally {
    button.disabled = false;
    button.innerHTML = 'Entrar na plataforma <span>→</span>';
  }
});
