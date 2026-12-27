import { supabase } from "../config/supabase.js";

export const authService = {
  signIn(email, password) {
    return supabase.auth.signInWithPassword({ email, password });
  },
  signOut() {
    return supabase.auth.signOut();
  },
  getSession() {
    return supabase.auth.getSession();
  },
  getUser() {
    return supabase.auth.getUser();
  },
  onAuthStateChange(callback) {
    return supabase.auth.onAuthStateChange(callback);
  },
  updatePassword(password) {
    return supabase.auth.updateUser({ password });
  }
};
