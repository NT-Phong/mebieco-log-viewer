import {
  API_SERVERS,
  DEFAULT_API_SERVER,
  FE_DOMAIN_DEFAULT_SERVER,
  normalizeBaseUrl,
  type ApiServerKey,
} from "./apiServers";

const SERVER_KEY = "mebieco_api_server";
const CUSTOM_URL_KEY = "mebieco_custom_api_url";

export function getDefaultApiServer(): ApiServerKey {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname.toLowerCase();
    const matched = FE_DOMAIN_DEFAULT_SERVER[hostname];
    if (matched) {
      return matched;
    }
  }
  return DEFAULT_API_SERVER;
}

export function getApiBaseUrl(): string {
  const defaultServer = getDefaultApiServer();
  const selectedServer =
    (localStorage.getItem(SERVER_KEY) as ApiServerKey | null) ?? defaultServer;

  if (selectedServer === "custom") {
    const customUrl = localStorage.getItem(CUSTOM_URL_KEY);
    return customUrl ? normalizeBaseUrl(customUrl) : API_SERVERS[defaultServer].url;
  }

  return API_SERVERS[selectedServer]?.url || API_SERVERS[defaultServer].url;
}

export function getCurrentApiServer(): ApiServerKey {
  return (localStorage.getItem(SERVER_KEY) as ApiServerKey | null) ?? getDefaultApiServer();
}

export function getCustomApiUrl(): string {
  return localStorage.getItem(CUSTOM_URL_KEY) || "";
}

export function setApiServer(server: ApiServerKey, customUrl?: string) {
  localStorage.setItem(SERVER_KEY, server);

  if (server === "custom" && customUrl) {
    localStorage.setItem(CUSTOM_URL_KEY, normalizeBaseUrl(customUrl));
  }

  localStorage.removeItem("mebieco_jwt");
  localStorage.removeItem("mebieco_refresh");
  window.location.href = "/login";
}

