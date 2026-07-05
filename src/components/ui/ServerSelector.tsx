import { API_SERVERS, type ApiServerKey } from "../../config/apiServers";
import { setApiServer } from "../../config/getApiBaseUrl";

export default function ServerSelector() {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="server-selector" className="text-sm font-medium text-text-muted">
        Môi trường kết nối (Server)
      </label>
      <div className="relative">
        <select
          id="server-selector"
          defaultValue={(localStorage.getItem("mebieco_api_server") as ApiServerKey) ?? "dev"}
          onChange={(e) => setApiServer(e.target.value as ApiServerKey)}
          className="w-full appearance-none px-4 py-3 bg-[#FAFAFA] border border-transparent shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] ring-1 ring-inset ring-black/5 rounded-xl text-text-main text-base font-semibold focus:outline-none focus:bg-white focus:ring-2 focus:ring-brand-blue/30 focus:shadow-md transition-all duration-300 ease-out cursor-pointer"
        >
          {Object.entries(API_SERVERS).map(([key, server]) => (
            <option key={key} value={key}>
              {server.label}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-text-muted">
          <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
            <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
          </svg>
        </div>
      </div>
    </div>
  );
}
