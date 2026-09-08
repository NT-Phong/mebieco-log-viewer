import { API_SERVERS, DEFAULT_API_SERVER, type ApiServerKey } from "./apiServers";

const SERVER_KEY = "mebieco_api_server";
const CUSTOM_URL_KEY = "mebieco_custom_api_url";

export function getApiBaseUrl() {
  const selectedServer =
    (localStorage.getItem(SERVER_KEY) as ApiServerKey | null) ?? DEFAULT_API_SERVER;

  if (selectedServer === "custom") {
    return localStorage.getItem(CUSTOM_URL_KEY) || API_SERVERS[DEFAULT_API_SERVER].url;
  }

  return API_SERVERS[selectedServer]?.url || API_SERVERS[DEFAULT_API_SERVER].url;
}

export function getCurrentApiServer(): ApiServerKey {
  return (localStorage.getItem(SERVER_KEY) as ApiServerKey | null) ?? DEFAULT_API_SERVER;
}

export function getCustomApiUrl(): string {
  return localStorage.getItem(CUSTOM_URL_KEY) || "";
}

export function setApiServer(server: ApiServerKey, customUrl?: string) {
  localStorage.setItem(SERVER_KEY, server);

  if (server === "custom" && customUrl) {
    localStorage.setItem(CUSTOM_URL_KEY, customUrl);
  }

  localStorage.removeItem("mebieco_jwt");
  localStorage.removeItem("mebieco_refresh");
  window.location.href = "/login";
}

