import { authService } from "../../services/auth.service.js";
import { requireActiveUser } from "../../middleware/auth.guard.js";
import { listMyFiles, uploadMyFile, createMyFileLink } from "../../services/user.service.js";

const profile = await requireActiveUser();
if (!profile) throw new Error("Acesso não autorizado.");

document.querySelector("#user-name").textContent = profile.full_name || profile.email || "";
const message = document.querySelector("#app-message");
const filesList = document.querySelector("#files-list");

document.querySelector("#logout").addEventListener("click", async () => {
  await authService.signOut();
  window.location.replace("./");
});

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("error", isError);
}

async function renderFiles() {
  filesList.textContent = "Carregando arquivos...";
  try {
    const files = await listMyFiles();
    filesList.textContent = "";
    if (!files.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "Você ainda não enviou arquivos.";
      filesList.appendChild(empty);
      return;
    }

    for (const file of files) {
      const row = document.createElement("div");
      row.className = "file-row";
      const name = document.createElement("span");
      name.textContent = file.name;
      const open = document.createElement("button");
      open.className = "btn btn-quiet";
      open.textContent = "Abrir";
      open.addEventListener("click", async () => {
        try {
          const path = `${profile.id}/${file.name}`;
          const url = await createMyFileLink(path);
          window.open(url, "_blank", "noopener,noreferrer");
        } catch (error) {
          showMessage(error.message, true);
        }
      });
      row.append(name, open);
      filesList.appendChild(row);
    }
  } catch (error) {
    filesList.textContent = "";
    const err = document.createElement("p");
    err.className = "error";
    err.textContent = error.message || "Erro ao carregar arquivos.";
    filesList.appendChild(err);
  }
}

document.querySelector("#upload-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const file = document.querySelector("#file-input").files[0];
  if (!file) return;
  const button = event.currentTarget.querySelector("button");
  button.disabled = true;
  showMessage("Enviando arquivo...");
  try {
    await uploadMyFile(file);
    event.currentTarget.reset();
    showMessage("Arquivo enviado com sucesso.");
    await renderFiles();
  } catch (error) {
    showMessage(error.message || "Não foi possível enviar o arquivo.", true);
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#refresh-files").addEventListener("click", renderFiles);
await renderFiles();
