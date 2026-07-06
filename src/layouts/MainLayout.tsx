import { Terminal, Gear, SignOut, CaretDoubleLeft, List, ChartLineUp } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { Outlet, NavLink } from "react-router-dom";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import logoIcon from "../assets/images/logo.svg";
import { useToast } from "../contexts/ToastContext";

gsap.registerPlugin(useGSAP);

interface MainLayoutProps {
  onLogout: () => void;
}

export default function MainLayout({ onLogout }: MainLayoutProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { showComingSoon } = useToast();

  useGSAP(() => {
    const tl = gsap.timeline();

    // Ambient background rotation
    gsap.to(".ambient-glow", {
      rotation: 360,
      duration: 120,
      repeat: -1,
      ease: "linear",
      transformOrigin: "center center"
    });

    // Reveal sequence
    tl.fromTo(
      ".reveal-sidebar",
      { x: -40, opacity: 0, filter: "blur(12px)" },
      { x: 0, opacity: 1, filter: "blur(0px)", duration: 1.2, ease: "power3.out", delay: 0.1 }
    );

  }, { scope: containerRef });

  return (
    <div ref={containerRef} className="flex h-[100dvh] w-full bg-surface-base text-text-main font-sans selection:bg-brand-blue/20 py-5 pr-5 pl-0 gap-5 overflow-hidden relative">
      
      {/* Decorative ambient glow */}
      <div className="ambient-glow absolute top-1/4 left-1/4 w-[1000px] h-[1000px] opacity-60 pointer-events-none z-0">
        <div className="absolute top-0 left-0 w-[600px] h-[600px] bg-brand-blue/[0.02] rounded-[40%] blur-[100px]"></div>
        <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-brand-orange/[0.015] rounded-[30%] blur-[80px]"></div>
      </div>

      {/* Collapsible Flush-Left Sidebar */}
      <aside className={`reveal-sidebar relative z-10 flex flex-col bg-surface-panel shadow-volume-panel border-r border-black/[0.04] rounded-r-[2rem] overflow-hidden shrink-0 transition-[width] duration-500 ease-spring ${isCollapsed ? 'w-24' : 'w-72'}`}>
        {/* Header Logo & Toggle */}
        <div className={`h-24 flex items-center border-b border-black/[0.03] transition-all duration-500 ${isCollapsed ? 'justify-center flex-col gap-2 px-0 py-2' : 'justify-between px-6'}`}>
          <div className="flex items-center gap-3 font-bold text-xl tracking-tight overflow-hidden whitespace-nowrap">
            <div className="w-9 h-9 flex items-center justify-center shrink-0 overflow-hidden">
              <img src={logoIcon} alt="Mebieco" className="w-full h-full object-contain drop-shadow-sm" />
            </div>
            {!isCollapsed && <span>MEBIECO<span className="text-brand-blue font-medium">LOGS</span></span>}
          </div>
          
          <button 
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="flex items-center justify-center w-8 h-8 rounded-lg text-text-muted hover:text-text-main hover:bg-black/5 transition-colors shrink-0"
            title={isCollapsed ? "Mở rộng" : "Thu gọn"}
          >
            {isCollapsed ? <List size={20} weight="regular" /> : <CaretDoubleLeft size={20} weight="regular" />}
          </button>
        </div>
        
        {/* Navigation */}
        <nav className="flex-1 px-4 py-8 flex flex-col gap-2">
          
          <NavLink 
            to="/logs" 
            className={({ isActive }) => `group flex items-center ${isCollapsed ? 'justify-center px-0 py-3.5 mx-2' : 'justify-start px-5 py-3.5'} text-sm font-semibold rounded-xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10 hover:bg-[#005CE6] hover:shadow-volume-btn-hover' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
          >
            {({ isActive }) => (
              <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap">
                <Terminal size={20} weight={isActive ? "bold" : "regular"} className="shrink-0" />
                {!isCollapsed && <span>Logging DeviceHub</span>}
              </div>
            )}
          </NavLink>
          
          <NavLink 
            to="/analytics" 
            className={({ isActive }) => `group flex items-center ${isCollapsed ? 'justify-center px-0 py-3.5 mx-2' : 'justify-start px-5 py-3.5'} text-sm font-semibold rounded-xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10 hover:bg-[#005CE6] hover:shadow-volume-btn-hover' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
          >
            {({ isActive }) => (
              <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap">
                <ChartLineUp size={20} weight={isActive ? "bold" : "regular"} className="shrink-0" />
                {!isCollapsed && <span>Chẩn đoán & Thống kê</span>}
              </div>
            )}
          </NavLink>
          
        </nav>

        {/* Footer Actions */}
        <div className="p-4 flex flex-col gap-2 border-t border-black/[0.03]">
          <button onClick={showComingSoon} className={`flex items-center ${isCollapsed ? 'justify-center px-0 py-3 mx-2' : 'justify-start px-5 py-3'} text-sm font-medium rounded-xl text-text-muted hover:text-text-main hover:bg-surface-input transition-all duration-300 ease-out`}>
            <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap">
              <Gear size={20} weight="regular" className="shrink-0" />
              {!isCollapsed && <span>Cài đặt</span>}
            </div>
          </button>
          
          <button 
            onClick={onLogout}
            className={`group flex items-center ${isCollapsed ? 'justify-center px-0 py-3 mx-2' : 'justify-start px-5 py-3'} text-sm font-medium rounded-xl text-text-muted hover:text-brand-orange hover:bg-brand-orange/5 transition-all duration-300 ease-out text-left`}
          >
            <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap">
              <SignOut size={20} weight="regular" className="shrink-0 transition-transform duration-300 group-hover:-translate-x-1" />
              {!isCollapsed && <span>Đăng xuất</span>}
            </div>
          </button>

        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-hidden relative z-10">
        <Outlet />
      </main>

    </div>
  );
}
