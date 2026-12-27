import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Preencha com os dados do seu projeto em Supabase > Project Settings > API.
// Use somente a chave publishable/anon no frontend. NUNCA coloque service_role aqui.
const SUPABASE_URL = "https://SEU-PROJETO.supabase.co";
const SUPABASE_ANON_KEY = "SUA_CHAVE_ANON_PUBLICA";

if (SUPABASE_URL.includes("SEU-PROJETO") || SUPABASE_ANON_KEY.includes("SUA_CHAVE")) {
  console.warn("Configure SUPABASE_URL e SUPABASE_ANON_KEY em src/config/supabase.js.");
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});
