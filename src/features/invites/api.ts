import { supabase } from "@/lib/supabase/client";

export type CreatedInvite = {
  expires_at: string;
  invite_id: string;
  token: string;
};

export async function createInvite(label?: string | null) {
  const { data, error } = await supabase.rpc("create_invite", {
    p_label: label ?? null,
  });

  if (error) {
    throw error;
  }

  if (!data?.[0]) {
    throw new Error("Could not create invite.");
  }

  return data[0] as CreatedInvite;
}

export async function acceptInvite(token: string) {
  const { data, error } = await supabase.rpc("accept_invite", {
    invite_token: token.trim(),
  });

  if (error) {
    throw error;
  }

  return data;
}
