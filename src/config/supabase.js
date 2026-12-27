
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://rftewiwzedydrjtpbfpx.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_k4Q4qu80h8bIrGNzr4Oxmw_DvG2CX9i";

if (
  SUPABASE_URL.includes("https://rftewiwzedydrjtpbfpx.supabase.co") ||
  SUPABASE_ANON_KEY === "sb_publishable_k4Q4qu80h8bIrGNzr4Oxmw_DvG2CX9i"
) {
  throw new Error("Configure as credenciais do Supabase.");
}

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);
