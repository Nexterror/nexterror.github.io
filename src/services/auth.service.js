import { supabase } from "../config/supabase.js";

// Centraliza as operações de autenticação para evitar chamadas espalhadas pela interface.
export const authService = {
  async signIn(email, password) {
    return supabase.auth.signInWithPassword({ email, password });
  },

  async signOut() {
    return supabase.auth.signOut();
  },

  async getSession() {
    return supabase.auth.getSession();
  },

  onAuthStateChange(callback) {
    return supabase.auth.onAuthStateChange(callback);
  },

  async updatePassword(password) {
    return supabase.auth.updateUser({ password });
  }
};
