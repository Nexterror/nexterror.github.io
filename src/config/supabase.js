import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Preencha com os dados do seu projeto em Supabase > Project Settings > API.
// Use somente a chave publishable/anon no frontend. NUNCA coloque service_role aqui.
const SUPABASE_URL = "https://rftewiwzedydrjtpbfpx.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_k4Q4qu80h8bIrGNzr4Oxmw_DvG2CX9i";

if (SUPABASE_URL.includes("https://rftewiwzedydrjtpbfpx.supabase.co") || SUPABASE_ANON_KEY.includes("sb_publishable_k4Q4qu80h8bIrGNzr4Oxmw_DvG2CX9i")) {
  console.warn("Configure SUPABASE_URL e SUPABASE_ANON_KEY em src/config/supabase.js.");
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});
