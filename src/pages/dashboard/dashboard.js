import { supabase } from "../../config/supabase.js";
import { authService } from "../../services/auth.service.js";
import { getMyProfile, listMyFiles, uploadMyFile, createMyFileLink } from "../../services/user.service.js";
import { requireActiveUser } from "../../middleware/auth.guard.js";

const profile = await requireActiveUser();
if (!profile) throw new Error("Acesso não autorizado.");

if (profile.role === "admin") {
  window.location.replace("/admin.html");
} else {
  const displayName = profile.full_name || profile.email || "Cliente";
  document.querySelector("#welcome-name").textContent = displayName.split(" ")[0];
  document.querySelector("#side-name").textContent = displayName;
  document.querySelector("#avatar").textContent = displayName.charAt(0).toUpperCase();
  document.querySelector("#access-date").textContent = new Date(profile.access_until).toLocaleDateString("pt-BR");
  document.querySelector("#access-status").textContent = "Acesso ativo";
}

document.querySelector("#logout").addEventListener("click", async () => {
  await authService.signOut();
  window.location.replace("/");
});

const fileList = document.querySelector("#file-list");
const fileMessage = document.querySelector("#file-message");

async function renderFiles() {
  try {
    const files = await listMyFiles();
    document.querySelector("#file-count").textContent = files.length;
    if (!files.length) {
      fileList.innerHTML = '<p class="muted">Sua pasta ainda está vazia. Envie seu primeiro documento.</p>';
      return;
    }
    fileList.innerHTML = "";
    for (const file of files) {
      const path = `${profile.id}/${file.name}`;
      const row = document.createElement("div");
      row.className = "file-row";
      const name = document.createElement("b");
      name.className = "file-name";
      name.textContent = file.name;
      const size = document.createElement("small");
      size.textContent = file.metadata?.size ? `${(file.metadata.size / 1024).toFixed(1)} KB` : "Arquivo";
      const open = document.createElement("button");
      open.className = "btn btn-quiet";
      open.textContent = "Abrir";
      open.addEventListener("click", async () => {
        try {
          const url = await createMyFileLink(path);
          window.open(url, "_blank", "noopener");
        } catch (error) { fileMessage.textContent = error.message; }
      });
      row.append(name, size, open);
      fileList.append(row);
    }
  } catch (error) {
    fileMessage.textContent = error.message;
  }
}

document.querySelector("#file-input").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  fileMessage.textContent = "Enviando arquivo...";
  try {
    await uploadMyFile(file);
    fileMessage.textContent = "Arquivo enviado com sucesso.";
    await renderFiles();
  } catch (error) {
    fileMessage.textContent = error.message;
  } finally {
    event.target.value = "";
  }
});

await renderFiles();

// Se a sessão for encerrada em outra aba, retorna para a tela de login.
supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") window.location.replace("/");
});
