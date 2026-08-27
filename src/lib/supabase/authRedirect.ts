import * as Linking from "expo-linking";

export function getAuthRedirectTo() {
  return Linking.createURL("/");
}

export function getAuthParamsFromUrl(url: string) {
  const parsed = new URL(url);
  const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
  const queryParams = new URLSearchParams(parsed.search.replace(/^\?/, ""));

  return {
    accessToken: hashParams.get("access_token") ?? queryParams.get("access_token"),
    error: hashParams.get("error") ?? queryParams.get("error"),
    errorCode: hashParams.get("error_code") ?? queryParams.get("error_code"),
    errorDescription:
      hashParams.get("error_description") ??
      queryParams.get("error_description"),
    refreshToken:
      hashParams.get("refresh_token") ?? queryParams.get("refresh_token"),
  };
}
