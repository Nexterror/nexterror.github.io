import { supabase } from "../config/supabase.js";

// Busca somente o perfil associado ao usuário autenticado.
export async function getMyProfile() {
  const { data: userResult, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!userResult.user) throw new Error("Sessão não encontrada.");

  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, status, access_until, created_at")
    .eq("id", userResult.user.id)
    .single();

  if (error) throw error;
  return data;
}

export async function getMyWorkspace() {
  const { data, error } = await supabase
    .from("workspaces")
    .select("id, owner_id, name, created_at")
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function listMyFiles() {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Sessão não encontrada.");

  const { data, error } = await supabase.storage
    .from("client-files")
    .list(auth.user.id, { sortBy: { column: "created_at", order: "desc" } });

  if (error) throw error;
  return (data || []).filter((file) => file.name !== ".keep");
}

export async function uploadMyFile(file) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Sessão não encontrada.");

  // O caminho começa pelo UUID do próprio usuário; as políticas Storage validam esse prefixo.
  const safeName = file.name.replace(/[^\w.\-() ]/g, "_");
  const path = `${auth.user.id}/${Date.now()}-${safeName}`;
  const { data, error } = await supabase.storage
    .from("client-files")
    .upload(path, file, { upsert: false });

  if (error) throw error;
  return data;
}

export async function createMyFileLink(path) {
  const { data, error } = await supabase.storage
    .from("client-files")
    .createSignedUrl(path, 60 * 5);

  if (error) throw error;
  return data.signedUrl;
}
