export type ApiServerKey = "local" | "dev" | "staging" | "production" | "custom";

export interface ApiServerConfig {
  label: string;
  url: string;
  badge: string;
  description: string;
  dotColor: string;
  badgeClass: string;
}

export function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function resolveEnvUrl(envValue: string | undefined, fallback: string): string {
  const trimmed = envValue?.trim();
  return normalizeBaseUrl(trimmed || fallback);
}

export const API_SERVERS: Record<ApiServerKey, ApiServerConfig> = {
  staging: {
    label: "Staging",
    url: resolveEnvUrl(import.meta.env.VITE_API_STG_URL, "https://acc-api.mebieco.vn"),
    badge: "STAGING",
    description: "Môi trường kiểm thử chất lượng",
    dotColor: "bg-brand-blue shadow-[0_0_8px_rgba(37,99,235,0.4)]",
    badgeClass: "bg-blue-50 text-brand-blue ring-1 ring-brand-blue/20",
  },
  production: {
    label: "Production",
    url: resolveEnvUrl(import.meta.env.VITE_API_PROD_URL, "https://acc-api.mebieco.vn"),
    badge: "CHÍNH THỨC",
    description: "Hệ thống máy chủ thực tế",
    dotColor: "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]",
    badgeClass: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80",
  },
  dev: {
    label: "Development",
    url: resolveEnvUrl(import.meta.env.VITE_API_DEV_URL, "https://dev-api.mebieco.vn"),
    badge: "DEV",
    description: "Máy chủ phát triển nội bộ",
    dotColor: "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.4)]",
    badgeClass: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/80",
  },
  local: {
    label: "Local",
    url: resolveEnvUrl(import.meta.env.VITE_API_LOCAL_URL, "http://localhost:5000"),
    badge: "LOCAL",
    description: "Máy chủ cục bộ nhà phát triển",
    dotColor: "bg-slate-400",
    badgeClass: "bg-slate-100 text-slate-700 ring-1 ring-slate-200/80",
  },
  custom: {
    label: "Custom",
    url: "",
    badge: "TÙY CHỈNH",
    description: "Địa chỉ máy chủ tùy chỉnh cá nhân",
    dotColor: "bg-violet-500 shadow-[0_0_8px_rgba(139,92,246,0.4)]",
    badgeClass: "bg-violet-50 text-violet-700 ring-1 ring-violet-200/80",
  },
};

export const DEFAULT_API_SERVER: ApiServerKey = "dev";

export const FE_DOMAIN_DEFAULT_SERVER: Record<string, ApiServerKey> = {
  "dev-portal.mebieco.vn": "dev",
  "portal.mebieco.vn": "production",
};
