export type ApiServerKey = "local" | "dev" | "staging" | "production" | "custom";

export const API_SERVERS: Record<ApiServerKey, { label: string; url: string }> = {
  local: {
    label: "Local",
    url: "http://localhost:5000",
  },
  dev: {
    label: "Development",
    url: "https://mebi-mebione-d-backend-api-as-1.azurewebsites.net",
  },
  staging: {
    label: "Staging",
    url: "https://mebi-mebione-stg-backend-api-as-1.azurewebsites.net",
  },
  production: {
    label: "Production",
    url: "https://api.mebieco.com",
  },
  custom: {
    label: "Custom",
    url: "",
  },
};

export const DEFAULT_API_SERVER: ApiServerKey = "dev";
