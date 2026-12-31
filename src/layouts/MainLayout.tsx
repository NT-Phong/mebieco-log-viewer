import { Terminal, Gear, SignOut, CaretDoubleLeft, List, ChartLineUp, ToggleRight, Waveform, Scales, CalendarCheck, Camera, BellRinging } from "@phosphor-icons/react";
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
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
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

  useGSAP(() => {
    if (isMobileMenuOpen) {
      // Morph hamburger to 'X'
      gsap.to(".hamburger-line-1", { rotation: 45, y: 5, duration: 0.3, ease: "power2.out" });
      gsap.to(".hamburger-line-2", { scaleX: 0, opacity: 0, duration: 0.2 });
      gsap.to(".hamburger-line-3", { rotation: -45, y: -5, duration: 0.3, ease: "power2.out" });

      // Fade/blur reveal mobile menu overlay
      gsap.fromTo(
        ".mobile-nav-overlay",
        { opacity: 0, filter: "blur(10px)", scale: 0.98 },
        { opacity: 1, filter: "blur(0px)", scale: 1, duration: 0.4, ease: "power3.out" }
      );

      // Staggered reveal for mobile links
      gsap.fromTo(
        ".mobile-nav-link",
        { y: 15, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.4, stagger: 0.08, ease: "power2.out", delay: 0.05 }
      );
    } else {
      // Restore hamburger
      gsap.to(".hamburger-line-1", { rotation: 0, y: 0, duration: 0.3, ease: "power2.out" });
      gsap.to(".hamburger-line-2", { scaleX: 1, opacity: 1, duration: 0.2 });
      gsap.to(".hamburger-line-3", { rotation: 0, y: 0, duration: 0.3, ease: "power2.out" });
    }
  }, { dependencies: [isMobileMenuOpen], scope: containerRef });

  return (
    <div ref={containerRef} className="flex flex-col md:flex-row h-[100dvh] w-full bg-surface-base text-text-main font-sans selection:bg-brand-blue/20 py-0 pr-0 pl-0 md:pt-5 md:pb-0 md:pr-5 md:pl-0 gap-0 md:gap-5 overflow-hidden relative">

      {/* Decorative ambient glow */}
      <div className="ambient-glow absolute top-1/4 left-1/4 w-[1000px] h-[1000px] opacity-60 pointer-events-none z-0">
        <div className="absolute top-0 left-0 w-[600px] h-[600px] bg-brand-blue/[0.02] rounded-[40%] blur-[100px]"></div>
        <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-brand-orange/[0.015] rounded-[30%] blur-[80px]"></div>
      </div>

      {/* Mobile Top Header Bar */}
      <div className="flex md:hidden items-center justify-between px-6 h-20 bg-surface-panel border-b border-black/[0.04] z-20 shrink-0 w-full relative">
        <div className="flex items-center gap-3 font-bold text-lg tracking-tight">
          <div className="w-8 h-8 flex items-center justify-center shrink-0 overflow-hidden">
            <img src={logoIcon} alt="Mebieco" className="w-full h-full object-contain" />
          </div>
          <span>MEBIECO<span className="text-brand-blue font-medium">LOGS</span></span>
        </div>

        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="flex flex-col justify-center items-center gap-1 w-10 h-10 rounded-xl bg-surface-input border border-black/[0.04] text-text-muted hover:text-text-main transition-all z-50 relative"
          title={isMobileMenuOpen ? "Đóng menu" : "Mở menu"}
        >
          <span className="hamburger-line-1 w-5 h-0.5 bg-current rounded-full origin-center"></span>
          <span className="hamburger-line-2 w-5 h-0.5 bg-current rounded-full"></span>
          <span className="hamburger-line-3 w-5 h-0.5 bg-current rounded-full origin-center"></span>
        </button>
      </div>

      {/* Mobile Nav Overlay Menu */}
      {isMobileMenuOpen && (
        <div className="mobile-nav-overlay fixed inset-0 z-40 bg-white/95 backdrop-blur-3xl flex flex-col px-6 py-24 md:hidden">
          <nav className="flex-1 flex flex-col gap-3 mt-4">
            <NavLink
              to="/logs"
              onClick={() => setIsMobileMenuOpen(false)}
              className={({ isActive }) => `mobile-nav-link group flex items-center justify-start px-6 py-3.5 text-base font-semibold rounded-2xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
            >
              <div className="flex items-center gap-3">
                <Terminal size={22} weight="regular" />
                <span>Logging DeviceHub</span>
              </div>
            </NavLink>

            <NavLink
              to="/warning-device-logs"
              onClick={() => setIsMobileMenuOpen(false)}
              className={({ isActive }) => `mobile-nav-link group flex items-center justify-start px-6 py-3.5 text-base font-semibold rounded-2xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
            >
              <div className="flex items-center gap-3">
                <BellRinging size={22} weight="regular" />
                <span>Logging WarningDevice</span>
              </div>
            </NavLink>

            <NavLink
              to="/activity-logs"
              onClick={() => setIsMobileMenuOpen(false)}
              className={({ isActive }) => `mobile-nav-link group flex items-center justify-start px-6 py-3.5 text-base font-semibold rounded-2xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
            >
              <div className="flex items-center gap-3">
                <ToggleRight size={22} weight="regular" />
                <span>Device Actions</span>
              </div>
            </NavLink>

            <NavLink
              to="/schedule-history"
              onClick={() => setIsMobileMenuOpen(false)}
              className={({ isActive }) => `mobile-nav-link group flex items-center justify-start px-6 py-3.5 text-base font-semibold rounded-2xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
            >
              <div className="flex items-center gap-3">
                <CalendarCheck size={22} weight="regular" />
                <span>Lịch sử Lịch trình</span>
              </div>
            </NavLink>

            <NavLink
              to="/sensor-history"
              onClick={() => setIsMobileMenuOpen(false)}
              className={({ isActive }) => `mobile-nav-link group flex items-center justify-start px-6 py-3.5 text-base font-semibold rounded-2xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
            >
              <div className="flex items-center gap-3">
                <Waveform size={22} weight="regular" />
                <span>Sensor History</span>
              </div>
            </NavLink>

            <NavLink
              to="/scale-realtime"
              onClick={() => setIsMobileMenuOpen(false)}
              className={({ isActive }) => `mobile-nav-link group flex items-center justify-start px-6 py-3.5 text-base font-semibold rounded-2xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
            >
              <div className="flex items-center gap-3">
                <Scales size={22} weight="regular" />
                <span>Cân điện tử</span>
              </div>
            </NavLink>

            <NavLink
              to="/shrimp-tray-ai"
              onClick={() => setIsMobileMenuOpen(false)}
              className={({ isActive }) => `mobile-nav-link group flex items-center justify-start px-6 py-3.5 text-base font-semibold rounded-2xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
            >
              <div className="flex items-center gap-3">
                <Camera size={22} weight="regular" />
                <span>Ảnh AI Nhá Tôm</span>
              </div>
            </NavLink>

            <NavLink
              to="/analytics"
              onClick={() => setIsMobileMenuOpen(false)}
              className={({ isActive }) => `mobile-nav-link group flex items-center justify-start px-6 py-3.5 text-base font-semibold rounded-2xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
            >
              <div className="flex items-center gap-3">
                <ChartLineUp size={22} weight="regular" />
                <span>Chẩn đoán & Thống kê</span>
              </div>
            </NavLink>
          </nav>

          <div className="mobile-nav-link flex flex-col gap-3 border-t border-black/[0.04] pt-6 mt-auto">
            <button
              onClick={() => {
                setIsMobileMenuOpen(false);
                showComingSoon();
              }}
              className="flex items-center justify-start px-6 py-3.5 text-base font-medium rounded-2xl text-text-muted hover:text-text-main hover:bg-surface-input transition-all duration-300 ease-out text-left"
            >
              <div className="flex items-center gap-3">
                <Gear size={22} weight="regular" />
                <span>Cài đặt</span>
              </div>
            </button>

            <button
              onClick={() => {
                setIsMobileMenuOpen(false);
                onLogout();
              }}
              className="group flex items-center justify-start px-6 py-3.5 text-base font-medium rounded-2xl text-text-muted hover:text-brand-orange hover:bg-brand-orange/5 transition-all duration-300 ease-out text-left"
            >
              <div className="flex items-center gap-3">
                <SignOut size={22} weight="regular" className="transition-transform duration-300 group-hover:-translate-x-1" />
                <span>Đăng xuất</span>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Flush-Left Sidebar */}
      <aside className={`reveal-sidebar relative z-30 hidden md:flex flex-col bg-surface-panel shadow-volume-panel border-r border-black/[0.04] rounded-r-[2rem] overflow-hidden shrink-0 md:mb-5 transition-[width] duration-500 ease-spring ${isCollapsed ? 'w-24' : 'w-72'}`}>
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
        <nav className="flex-1 px-4 py-6 flex flex-col gap-1.5 overflow-y-auto">

          <NavLink
            to="/logs"
            className={({ isActive }) => `group flex items-center ${isCollapsed ? 'justify-center px-0 py-3 mx-2' : 'justify-start px-4 py-3'} text-sm font-semibold rounded-xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10 hover:bg-[#005CE6] hover:shadow-volume-btn-hover' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
          >
            {({ isActive }) => (
              <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap">
                <Terminal size={20} weight={isActive ? "bold" : "regular"} className="shrink-0" />
                {!isCollapsed && <span>Logging DeviceHub</span>}
              </div>
            )}
          </NavLink>

          <NavLink
            to="/warning-device-logs"
            className={({ isActive }) => `group flex items-center ${isCollapsed ? 'justify-center px-0 py-3 mx-2' : 'justify-start px-4 py-3'} text-sm font-semibold rounded-xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10 hover:bg-[#005CE6] hover:shadow-volume-btn-hover' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
          >
            {({ isActive }) => (
              <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap">
                <BellRinging size={20} weight={isActive ? "bold" : "regular"} className="shrink-0" />
                {!isCollapsed && <span>Logging WarningDevice</span>}
              </div>
            )}
          </NavLink>

          <NavLink
            to="/activity-logs"
            className={({ isActive }) => `group flex items-center ${isCollapsed ? 'justify-center px-0 py-3 mx-2' : 'justify-start px-4 py-3'} text-sm font-semibold rounded-xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10 hover:bg-[#005CE6] hover:shadow-volume-btn-hover' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
          >
            {({ isActive }) => (
              <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap">
                <ToggleRight size={20} weight={isActive ? "bold" : "regular"} className="shrink-0" />
                {!isCollapsed && <span>Device Actions</span>}
              </div>
            )}
          </NavLink>

          <NavLink
            to="/schedule-history"
            className={({ isActive }) => `group flex items-center ${isCollapsed ? 'justify-center px-0 py-3 mx-2' : 'justify-start px-4 py-3'} text-sm font-semibold rounded-xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10 hover:bg-[#005CE6] hover:shadow-volume-btn-hover' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
          >
            {({ isActive }) => (
              <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap">
                <CalendarCheck size={20} weight={isActive ? "bold" : "regular"} className="shrink-0" />
                {!isCollapsed && <span>Lịch sử Lịch trình</span>}
              </div>
            )}
          </NavLink>

          <NavLink
            to="/sensor-history"
            className={({ isActive }) => `group flex items-center ${isCollapsed ? 'justify-center px-0 py-3 mx-2' : 'justify-start px-4 py-3'} text-sm font-semibold rounded-xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10 hover:bg-[#005CE6] hover:shadow-volume-btn-hover' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
          >
            {({ isActive }) => (
              <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap">
                <Waveform size={20} weight={isActive ? "bold" : "regular"} className="shrink-0" />
                {!isCollapsed && <span>Sensor History</span>}
              </div>
            )}
          </NavLink>

          <NavLink
            to="/scale-realtime"
            className={({ isActive }) => `group flex items-center ${isCollapsed ? 'justify-center px-0 py-3 mx-2' : 'justify-start px-4 py-3'} text-sm font-semibold rounded-xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10 hover:bg-[#005CE6] hover:shadow-volume-btn-hover' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
          >
            {({ isActive }) => (
              <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap">
                <Scales size={20} weight={isActive ? "bold" : "regular"} className="shrink-0" />
                {!isCollapsed && <span>Cân điện tử</span>}
              </div>
            )}
          </NavLink>

          <NavLink
            to="/shrimp-tray-ai"
            className={({ isActive }) => `group flex items-center ${isCollapsed ? 'justify-center px-0 py-3 mx-2' : 'justify-start px-4 py-3'} text-sm font-semibold rounded-xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10 hover:bg-[#005CE6] hover:shadow-volume-btn-hover' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
          >
            {({ isActive }) => (
              <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap">
                <Camera size={20} weight={isActive ? "bold" : "regular"} className="shrink-0" />
                {!isCollapsed && <span>Ảnh AI Nhá Tôm</span>}
              </div>
            )}
          </NavLink>

          <NavLink
            to="/analytics"
            className={({ isActive }) => `group flex items-center ${isCollapsed ? 'justify-center px-0 py-3 mx-2' : 'justify-start px-4 py-3'} text-sm font-semibold rounded-xl transition-all duration-300 ease-out active:scale-[0.98] ${isActive ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-inset ring-white/10 hover:bg-[#005CE6] hover:shadow-volume-btn-hover' : 'text-text-muted hover:text-text-main hover:bg-surface-input'}`}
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
      <main className="flex-1 flex flex-col overflow-y-auto overflow-x-hidden relative z-10 p-4 md:p-0 gap-4 md:gap-0 no-scrollbar">
        <Outlet />
      </main>

    </div>
  );
}
