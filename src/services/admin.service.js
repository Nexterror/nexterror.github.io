import { supabase } from "../config/supabase.js";

export async function listClients() {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, status, access_until, created_at")
    .eq("role", "client")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createClientAccount({ fullName, email, password }) {
  const { data, error } = await supabase.functions.invoke("admin-create-user", {
    body: { fullName, email, password }
  });
  if (error) {
    const detail = data?.error || error.message;
    throw new Error(detail || "Não foi possível criar a conta.");
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function renewClient(clientId, days = 30) {
  const { data, error } = await supabase.rpc("admin_renew_client", {
    p_client_id: clientId,
    p_days: days
  });
  if (error) throw error;
  return data;
}

export async function setClientStatus(clientId, status) {
  if (!["active", "blocked"].includes(status)) {
    throw new Error("Status inválido.");
  }
  const { data, error } = await supabase.rpc("admin_set_client_status", {
    p_client_id: clientId,
    p_status: status
  });
  if (error) throw error;
  return data;
}
