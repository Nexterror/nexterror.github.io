import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "Método não permitido." }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceKey) throw new Error("Secrets da função não configurados.");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return response({ error: "Autenticação necessária." }, 401);

    const callerClient = createClient(url, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: callerData, error: callerError } = await callerClient.auth.getUser();
    if (callerError || !callerData.user) return response({ error: "Sessão inválida." }, 401);

    const adminClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: callerProfile, error: profileError } = await adminClient
      .from("profiles")
      .select("role,status,access_until")
      .eq("id", callerData.user.id)
      .single();

    const expires = callerProfile?.access_until ? new Date(callerProfile.access_until).getTime() : 0;
    if (profileError || callerProfile?.role !== "admin" || callerProfile?.status !== "active" || expires < Date.now()) {
      return response({ error: "Apenas administradores ativos podem criar clientes." }, 403);
    }

    const body = await req.json();
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!fullName || fullName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
      return response({ error: "Informe nome, e-mail válido e senha com pelo menos 8 caracteres." }, 400);
    }

    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName }
    });
    if (error) return response({ error: error.message }, 400);

    return response({ userId: data.user.id, message: "Cliente criado com 30 dias de acesso." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro interno.";
    return response({ error: message }, 500);
  }
});
