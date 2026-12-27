import { authService } from "../../services/auth.service.js";
import { getMyProfile } from "../../services/user.service.js";
import { requireActiveUser } from "../../middleware/auth.guard.js";
import { requireAdmin } from "../../middleware/admin.guard.js";
import { listClients, createClientAccount, renewClient, setClientStatus } from "../../services/admin.service.js";

const profile = await requireActiveUser();
if (!profile) throw new Error("Acesso não autorizado.");
if (!requireAdmin(profile)) throw new Error("Permissão administrativa necessária.");

const tbody = document.querySelector("#clients-body");
const message = document.querySelector("#create-message");

document.querySelector("#admin-logout").addEventListener("click", async () => {
  await authService.signOut();
  window.location.replace("/");
});

function dateLabel(value) {
  return value ? new Date(value).toLocaleDateString("pt-BR") : "—";
}

async function renderClients() {
  tbody.innerHTML = '<tr><td colspan="4">Carregando clientes...</td></tr>';
  try {
    const clients = await listClients();
    const now = new Date();
    const isExpired = (client) => !client.access_until || new Date(client.access_until) < now || client.status !== "active";
    document.querySelector("#total-clients").textContent = clients.length;
    document.querySelector("#active-clients").textContent = clients.filter((c) => !isExpired(c)).length;
    document.querySelector("#blocked-clients").textContent = clients.filter(isExpired).length;

    if (!clients.length) {
      tbody.innerHTML = '<tr><td colspan="4">Nenhum cliente cadastrado ainda.</td></tr>';
      return;
    }
    tbody.innerHTML = "";
    clients.forEach((client) => {
      const blocked = isExpired(client);
      const tr = document.createElement("tr");
      const identity = document.createElement("td");
      identity.innerHTML = `<b></b><span class="client-email"></span>`;
      identity.querySelector("b").textContent = client.full_name || "Sem nome";
      identity.querySelector(".client-email").textContent = client.email || "";
      const status = document.createElement("td");
      status.innerHTML = `<span class="pill ${blocked ? "blocked" : "active"}">${blocked ? "Bloqueado" : "Ativo"}</span>`;
      const due = document.createElement("td");
      due.textContent = dateLabel(client.access_until);
      const actions = document.createElement("td");
      const group = document.createElement("div");
      group.className = "action-group";
      const renew = document.createElement("button");
      renew.className = "btn btn-primary";
      renew.textContent = "+30 dias";
      renew.addEventListener("click", async () => {
        renew.disabled = true;
        try { await renewClient(client.id, 30); await renderClients(); }
        catch (error) { alert(error.message); renew.disabled = false; }
      });
      const toggle = document.createElement("button");
      toggle.className = "btn btn-quiet";
      toggle.textContent = blocked ? "Desbloquear" : "Bloquear";
      toggle.addEventListener("click", async () => {
        try {
          await setClientStatus(client.id, blocked ? "active" : "blocked");
          await renderClients();
        } catch (error) { alert(error.message); }
      });
      group.append(renew, toggle);
      actions.append(group);
      tr.append(identity, status, due, actions);
      tbody.append(tr);
    });
  } catch (error) {
    tbody.innerHTML = `<tr><td colspan="4">Erro: ${error.message}</td></tr>`;
  }
}

document.querySelector("#create-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  button.disabled = true;
  message.textContent = "Criando conta e pasta pessoal...";
  try {
    await createClientAccount({
      fullName: form.fullName.value.trim(),
      email: form.email.value.trim(),
      password: form.password.value
    });
    message.textContent = "Cliente criado com 30 dias de acesso.";
    form.reset();
    await renderClients();
  } catch (error) {
    message.textContent = error.message || "Não foi possível criar o cliente.";
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#refresh").addEventListener("click", renderClients);
await renderClients();
