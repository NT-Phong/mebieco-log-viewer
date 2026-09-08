import { useState, useRef, useEffect } from "react";
import { CaretDown, Check } from "@phosphor-icons/react";
import { API_SERVERS, type ApiServerKey } from "../../config/apiServers";
import { setApiServer, getCurrentApiServer, getCustomApiUrl } from "../../config/getApiBaseUrl";

export default function ServerSelector() {
  const [isOpen, setIsOpen] = useState(false);
  const [currentServer, setCurrentServer] = useState<ApiServerKey>(getCurrentApiServer);
  const [customUrl, setCustomUrl] = useState<string>(getCustomApiUrl);
  
  // Loading & Transition state
  const [isSwitching, setIsSwitching] = useState(false);
  const [switchingTarget, setSwitchingTarget] = useState<ApiServerKey | null>(null);

  // Custom URL form state
  const [isEditingCustom, setIsEditingCustom] = useState(false);
  const [customInput, setCustomInput] = useState<string>(customUrl);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Đóng dropdown khi click ra ngoài hoặc bấm Escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (isSwitching) return;
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsEditingCustom(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (isSwitching) return;
      if (event.key === "Escape") {
        setIsOpen(false);
        setIsEditingCustom(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isSwitching]);

  useEffect(() => {
    if (isEditingCustom) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isEditingCustom]);

  const handleSelect = (key: ApiServerKey) => {
    if (isSwitching) return;

    if (key === "custom") {
      setIsEditingCustom(true);
      return;
    }

    if (key === currentServer) {
      setIsOpen(false);
      return;
    }

    // Kích hoạt animation chuyển môi trường êm ái
    setIsSwitching(true);
    setSwitchingTarget(key);
    setCurrentServer(key);
    setIsOpen(false);

    // Thời gian chuyển cảnh ~550ms tạo trải nghiệm kết nối mượt mà trước khi reload
    setTimeout(() => {
      setApiServer(key);
    }, 550);
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSwitching) return;

    const trimmed = customInput.trim();
    if (!trimmed) return;

    setIsSwitching(true);
    setSwitchingTarget("custom");
    setCurrentServer("custom");
    setCustomUrl(trimmed);
    setIsOpen(false);
    setIsEditingCustom(false);

    setTimeout(() => {
      setApiServer("custom", trimmed);
    }, 550);
  };

  const serverOptions: ApiServerKey[] = ["local", "dev", "staging", "production", "custom"];
  const targetConfig = switchingTarget ? API_SERVERS[switchingTarget] : null;

  return (
    <div ref={containerRef} className="flex flex-col gap-2 relative">
      <label className="text-sm font-medium text-text-muted">
        Môi trường kết nối (Server)
      </label>

      {/* Trigger Button: Giữ nguyên thiết kế đơn giản ban đầu kèm feedback spinner khi chuyển */}
      <button
        type="button"
        disabled={isSwitching}
        onClick={() => {
          if (isSwitching) return;
          setIsOpen(!isOpen);
          setIsEditingCustom(false);
        }}
        className={`w-full flex items-center justify-between px-4 py-3 bg-[#FAFAFA] border border-transparent shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] ring-1 ring-inset ring-black/5 rounded-xl text-text-main text-base font-semibold focus:outline-none transition-all duration-300 ease-out cursor-pointer
          ${isSwitching 
            ? "bg-white ring-2 ring-brand-blue/30 cursor-wait shadow-sm"
            : isOpen 
              ? "bg-white ring-2 ring-brand-blue/30 shadow-md" 
              : "hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)] hover:-translate-y-0.5 active:translate-y-0"
          }
        `}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {isSwitching && (
            <div className="w-4 h-4 border-2 border-brand-blue border-t-transparent rounded-full animate-spin shrink-0" />
          )}
          <span className={`truncate transition-colors ${isSwitching ? "text-brand-blue font-bold text-sm" : ""}`}>
            {isSwitching && targetConfig
              ? `Đang kết nối sang ${targetConfig.label}...`
              : (API_SERVERS[currentServer]?.label || "Staging")
            }
          </span>
        </div>

        <CaretDown
          size={14}
          weight="bold"
          className={`text-text-muted transition-transform duration-300 shrink-0 ml-2 ${isOpen ? "rotate-180 text-brand-blue" : ""}`}
        />
      </button>

      {/* Popup Menu: Chuẩn Design System dự án (bo tròn 2xl, bóng đổ mượt, border ring-1) */}
      <div
        className={`absolute top-full left-0 right-0 mt-1.5 z-50 bg-white rounded-2xl shadow-[0_20px_40px_-12px_rgba(0,0,0,0.14),0_0_1px_1px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.08] p-1.5 transition-all duration-200 origin-top
          ${isOpen && !isSwitching ? "opacity-100 scale-100 translate-y-0 visible" : "opacity-0 scale-95 -translate-y-2 invisible pointer-events-none"}
        `}
      >
        <div className="flex flex-col gap-0.5">
          {serverOptions.map((key) => {
            const isSelected = currentServer === key;
            return (
              <div key={key}>
                <button
                  type="button"
                  onClick={() => handleSelect(key)}
                  className={`group flex items-center justify-between w-full text-left px-3.5 py-2.5 text-sm font-medium rounded-xl transition-all duration-200 cursor-pointer
                    ${isSelected ? "bg-brand-blue/10 text-brand-blue font-bold" : "text-text-main hover:bg-black/5 hover:text-brand-blue"}
                  `}
                >
                  <span>{API_SERVERS[key]?.label}</span>
                  {isSelected && <Check size={14} weight="bold" className="text-brand-blue shrink-0 ml-3" />}
                </button>

                {/* Form nhập Custom URL đơn giản */}
                {key === "custom" && isEditingCustom && (
                  <form onSubmit={handleSaveCustom} className="p-2 pt-1 flex items-center gap-1.5">
                    <input
                      ref={inputRef}
                      type="text"
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      placeholder="http://localhost:5000"
                      className="flex-1 px-3 py-1.5 text-xs font-mono bg-[#FAFAFA] border border-black/10 rounded-lg focus:outline-none focus:bg-white focus:ring-1 focus:ring-brand-blue/40 shadow-input-inner"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1.5 text-xs font-bold text-white bg-brand-blue hover:bg-brand-blue/90 rounded-lg transition-all cursor-pointer shadow-2xs"
                    >
                      Lưu
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
