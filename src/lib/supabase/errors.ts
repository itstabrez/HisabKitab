export function friendlySupabaseError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);

  if (
    message.includes("schema cache") ||
    message.includes("Could not find the table") ||
    message.includes("Could not find the function")
  ) {
    return "Database setup is incomplete. Apply the Supabase migration, then reopen the app.";
  }

  return message;
}
