import { authService } from "../../services/auth.service.js";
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
  window.location.replace("./");
});

function dateLabel(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("pt-BR");
}

function isBlocked(client) {
  if (client.status !== "active" || !client.access_until) return true;
  const expiry = new Date(client.access_until).getTime();
  return !Number.isFinite(expiry) || expiry < Date.now();
}

function cell(text, className) {
  const el = document.createElement("td");
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

async function renderClients() {
  tbody.replaceChildren();
  const loading = document.createElement("tr");
  const loadingCell = cell("Carregando clientes...");
  loadingCell.colSpan = 4;
  loading.appendChild(loadingCell);
  tbody.appendChild(loading);

  try {
    const clients = await listClients();
    const active = clients.filter((client) => !isBlocked(client)).length;
    document.querySelector("#total-clients").textContent = clients.length;
    document.querySelector("#active-clients").textContent = active;
    document.querySelector("#blocked-clients").textContent = clients.length - active;
    tbody.replaceChildren();

    if (!clients.length) {
      const row = document.createElement("tr");
      const empty = cell("Nenhum cliente cadastrado ainda.");
      empty.colSpan = 4;
      row.appendChild(empty);
      tbody.appendChild(row);
      return;
    }

    for (const client of clients) {
      const blocked = isBlocked(client);
      const row = document.createElement("tr");

      const identity = document.createElement("td");
      const name = document.createElement("strong");
      name.textContent = client.full_name || "Sem nome";
      const email = document.createElement("span");
      email.className = "client-email";
      email.textContent = client.email || "";
      identity.append(name, email);

      const statusCell = document.createElement("td");
      const pill = document.createElement("span");
      pill.className = `pill ${blocked ? "blocked" : "active"}`;
      pill.textContent = blocked ? "Bloqueado" : "Ativo";
      statusCell.appendChild(pill);

      const due = cell(dateLabel(client.access_until));
      const actions = document.createElement("td");
      const group = document.createElement("div");
      group.className = "action-group";

      const renew = document.createElement("button");
      renew.className = "btn btn-primary btn-small";
      renew.textContent = "+30 dias";
      renew.addEventListener("click", async () => {
        renew.disabled = true;
        try {
          await renewClient(client.id, 30);
          await renderClients();
        } catch (error) {
          alert(error.message || "Falha ao renovar.");
          renew.disabled = false;
        }
      });

      const toggle = document.createElement("button");
      toggle.className = "btn btn-quiet btn-small";
      toggle.textContent = blocked ? "Desbloquear" : "Bloquear";
      toggle.addEventListener("click", async () => {
        toggle.disabled = true;
        try {
          await setClientStatus(client.id, blocked ? "active" : "blocked");
          await renderClients();
        } catch (error) {
          alert(error.message || "Falha ao alterar status.");
          toggle.disabled = false;
        }
      });

      group.append(renew, toggle);
      actions.appendChild(group);
      row.append(identity, statusCell, due, actions);
      tbody.appendChild(row);
    }
  } catch (error) {
    console.error("Erro ao listar clientes:", error);
    tbody.replaceChildren();
    const row = document.createElement("tr");
    const errorCell = cell(`Erro: ${error.message || "não foi possível carregar."}`);
    errorCell.colSpan = 4;
    row.appendChild(errorCell);
    tbody.appendChild(row);
  }
}

document.querySelector("#create-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  message.textContent = "Criando conta e espaço pessoal...";
  try {
    await createClientAccount({
      fullName: form.elements.fullName.value.trim(),
      email: form.elements.email.value.trim(),
      password: form.elements.password.value
    });
    message.textContent = "Cliente criado com 30 dias de acesso.";
    form.reset();
    await renderClients();
  } catch (error) {
    console.error("Erro ao criar cliente:", error);
    message.textContent = error.message || "Não foi possível criar o cliente.";
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#refresh").addEventListener("click", renderClients);
await renderClients();
