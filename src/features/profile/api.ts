import { supabase } from "@/lib/supabase/client";

export async function fetchProfile() {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    throw new Error("Not signed in.");
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", auth.user.id)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function updateProfile(input: {
  displayName: string;
  phone?: string | null;
}) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    throw new Error("Not signed in.");
  }

  const { error } = await supabase
    .from("profiles")
    .update({ display_name: input.displayName, phone: input.phone || null })
    .eq("id", auth.user.id);

  if (error) {
    throw error;
  }
}

export async function requestAccountDeletion() {
  const { error } = await supabase.rpc("request_account_deletion");

  if (error) {
    throw error;
  }
}
