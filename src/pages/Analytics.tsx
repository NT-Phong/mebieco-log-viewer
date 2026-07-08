import { TrendUp, TrendDown, Lightning, Users, Database, GlobeHemisphereWest, Cpu, ChartLineUp, SmileySad } from "@phosphor-icons/react";
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useToast } from "../contexts/ToastContext";

gsap.registerPlugin(useGSAP);

export default function Analytics() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { showComingSoon } = useToast();

  useGSAP(() => {
    const tl = gsap.timeline();

    tl.fromTo(
      ".reveal-bento",
      { y: 30, opacity: 0, filter: "blur(10px)" },
      { y: 0, opacity: 1, filter: "blur(0px)", duration: 1, ease: "power3.out", stagger: 0.1 }
    );

    // Subtle floating animation for icons
    gsap.to(".float-icon", {
      y: -5,
      duration: 2,
      yoyo: true,
      repeat: -1,
      ease: "sine.inOut",
      stagger: 0.2
    });

  }, { scope: containerRef });

  return (
    <div ref={containerRef} className="w-full flex flex-col h-full gap-6 relative z-10 overflow-y-auto pr-2 pb-5">
      
      {/* High-End Page Header */}
      <div className="reveal-bento flex flex-col lg:flex-row lg:items-center justify-between shrink-0 mb-4 bg-surface-panel rounded-[2rem] p-6 lg:p-8 shadow-volume-panel ring-1 ring-black/[0.04] relative overflow-hidden gap-6">
        {/* Subtle decorative background for header */}
        <div className="absolute top-0 right-0 w-[400px] h-full bg-gradient-to-l from-brand-blue/[0.03] to-transparent pointer-events-none"></div>

        <div className="flex flex-col relative z-10">
          <div className="flex items-center gap-3 mb-4">
             <div className="w-10 h-10 rounded-2xl bg-surface-input shadow-inner ring-1 ring-inset ring-black/5 flex items-center justify-center text-text-main">
               <ChartLineUp size={20} weight="bold" />
             </div>
             <span className="text-[10px] font-bold tracking-[0.2em] text-text-muted uppercase">Analytics Hub</span>
          </div>
          <h1 className="text-3xl lg:text-4xl font-bold tracking-tighter text-text-main mb-2">Chẩn đoán Hệ thống</h1>
          <p className="text-sm font-medium text-text-muted max-w-md">Báo cáo hiệu suất, giám sát node và cảnh báo thời gian thực trên toàn cầu.</p>
        </div>

        <div className="flex flex-col items-start lg:items-end justify-between relative z-10 w-full lg:w-auto">
          <div className="flex items-center gap-2 px-4 py-2 bg-surface-base rounded-xl ring-1 ring-inset ring-black/5 shadow-[inset_0_2px_10px_rgba(0,0,0,0.02)]">
             <div className="w-2 h-2 rounded-full bg-[#10B981] shadow-[0_0_12px_rgba(16,185,129,0.8)] animate-pulse"></div>
             <span className="text-[10px] font-bold tracking-[0.1em] text-[#10B981] uppercase">Trạng thái: Ổn định</span>
          </div>
          
          <div className="flex flex-wrap items-center gap-3 mt-auto pt-4 lg:pt-6 w-full lg:w-auto">
             <button onClick={showComingSoon} className="px-5 py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-[0.1em] text-text-main bg-surface-input ring-1 ring-inset ring-black/5 shadow-sm hover:bg-white hover:shadow-md transition-all active:scale-[0.98] flex-1 lg:flex-none text-center">
                Xuất Báo cáo
             </button>
             <button onClick={showComingSoon} className="px-5 py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-[0.1em] text-white bg-brand-blue shadow-lg shadow-brand-blue/20 hover:bg-blue-700 hover:-translate-y-0.5 transition-all active:scale-[0.98] flex-1 lg:flex-none text-center">
                Cấu hình Node
             </button>
          </div>
        </div>
      </div>

      {/* Main KPI Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6 shrink-0">
        
        {/* KPI 1: Elegant Light Card */}
        <div className="reveal-bento bg-gradient-to-b from-white to-[#F8F9FA] rounded-[2rem] shadow-[0_8px_30px_rgba(0,0,0,0.04)] ring-1 ring-inset ring-black/[0.04] p-8 flex flex-col relative overflow-hidden group hover:-translate-y-1 transition-transform duration-500">
          <div className="absolute right-0 top-0 w-32 h-32 bg-brand-blue/[0.02] rounded-bl-full pointer-events-none"></div>
          <div className="flex items-center justify-between mb-8 relative z-10">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-text-muted flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-blue"></div>
              Tổng sự kiện (24h)
            </span>
            <div className="w-8 h-8 rounded-xl bg-surface-base flex items-center justify-center text-brand-blue ring-1 ring-inset ring-black/5">
              <Lightning size={16} weight="bold" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mb-2 relative z-10">
            <span className="text-5xl font-bold tracking-tighter text-text-main">124,592</span>
          </div>
          <div className="flex items-center gap-2 mt-auto">
            <div className="flex items-center gap-1 text-[10px] font-bold text-[#10B981] bg-[#10B981]/10 px-2 py-1 rounded-lg">
              <TrendUp size={12} weight="bold" /> +12%
            </div>
            <span className="text-[11px] font-medium text-text-muted">so với hôm qua</span>
          </div>
        </div>

        {/* KPI 2: Error Rate (High Contrast Emphasis) */}
        <div className="reveal-bento bg-gradient-to-b from-white to-[#F8F9FA] rounded-[2rem] shadow-[0_8px_30px_rgba(0,0,0,0.04)] ring-1 ring-inset ring-black/[0.04] p-8 flex flex-col relative overflow-hidden group hover:-translate-y-1 transition-transform duration-500">
          <div className="absolute right-0 top-0 w-32 h-32 bg-brand-orange/[0.02] rounded-bl-full pointer-events-none"></div>
          <div className="flex items-center justify-between mb-8 relative z-10">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-text-muted flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-orange"></div>
              Tỷ lệ Lỗi (Error)
            </span>
            <div className="w-8 h-8 rounded-xl bg-surface-base flex items-center justify-center text-brand-orange ring-1 ring-inset ring-black/5">
              <Database size={16} weight="bold" />
            </div>
          </div>
          <div className="flex items-baseline gap-1 mb-2 relative z-10">
            <span className="text-5xl font-bold tracking-tighter text-brand-orange">0.08</span>
            <span className="text-3xl font-bold text-brand-orange/60 tracking-tighter">%</span>
          </div>
          <div className="flex items-center gap-2 mt-auto">
            <div className="flex items-center gap-1 text-[10px] font-bold text-[#10B981] bg-[#10B981]/10 px-2 py-1 rounded-lg">
              <TrendDown size={12} weight="bold" /> -0.01%
            </div>
            <span className="text-[11px] font-medium text-text-muted">Cải thiện rõ rệt</span>
          </div>
        </div>

        {/* KPI 3: System Load (Dark/Tech variant) */}
        <div className="reveal-bento bg-text-main rounded-[2rem] shadow-[0_8px_30px_rgba(0,0,0,0.12)] ring-1 ring-inset ring-white/10 p-8 flex flex-col relative overflow-hidden group hover:-translate-y-1 transition-transform duration-500">
          <div className="absolute right-0 top-0 w-32 h-32 bg-white/[0.02] rounded-bl-full pointer-events-none"></div>
          <div className="flex items-center justify-between mb-8 relative z-10">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/50 flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
              Node Hoạt động
            </span>
            <div className="w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center text-white ring-1 ring-inset ring-white/10">
              <Cpu size={16} weight="bold" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mb-2 relative z-10">
            <span className="text-5xl font-bold tracking-tighter text-white">1,402</span>
          </div>
          <div className="flex items-center gap-2 mt-auto">
            <div className="flex items-center gap-1 text-[10px] font-bold text-white bg-white/10 px-2 py-1 rounded-lg backdrop-blur-md">
              <TrendUp size={12} weight="bold" /> +42 Node
            </div>
            <span className="text-[11px] font-medium text-white/40">Đang trực tuyến</span>
          </div>
        </div>
      </div>

      {/* Secondary Bento Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 min-h-[300px]">
        
        {/* Distribution Map Placeholder */}
        <div className="reveal-bento bg-surface-panel rounded-3xl shadow-volume-panel ring-1 ring-black/[0.04] p-8 flex flex-col relative overflow-hidden">
          <div className="flex items-center justify-between mb-8 z-10">
            <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-text-muted flex items-center gap-2">
              <GlobeHemisphereWest size={16} weight="bold" /> Phân bổ Khu vực
            </span>
          </div>
          
          <div className="flex-1 rounded-2xl bg-surface-input shadow-inner ring-1 ring-inset ring-black/5 flex items-center justify-center relative overflow-hidden">
            {/* Mock Data Viz */}
            <div className="absolute w-full h-full opacity-30" style={{
              backgroundImage: 'radial-gradient(circle at 50% 50%, #005CE6 1px, transparent 1px)',
              backgroundSize: '20px 20px'
            }}></div>
            <div className="text-text-muted/60 font-semibold text-sm flex flex-col items-center gap-2 relative z-10">
              <SmileySad size={32} weight="duotone" className="text-text-muted/50 mb-1" />
              <span className="font-bold">Bản đồ Phân bổ</span>
              <span className="text-xs font-medium text-text-muted/70">Tính năng này đang trong quá trình nâng cấp</span>
            </div>
          </div>
        </div>

        {/* Active Sessions List */}
        <div className="reveal-bento bg-surface-panel rounded-3xl shadow-volume-panel ring-1 ring-black/[0.04] p-8 flex flex-col relative">
          <div className="flex items-center justify-between mb-6 z-10">
            <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-text-muted flex items-center gap-2">
              <Users size={16} weight="bold" /> Phiên kỹ thuật viên
            </span>
            <span className="text-xs font-bold bg-black/5 text-text-main px-2.5 py-1 rounded-lg">3 Active</span>
          </div>

          <div className="flex flex-col gap-3">
            {[
              { id: 'TECH-092', name: 'Nguyễn Văn A', role: 'DevOps Lead', time: '12m ago', active: true },
              { id: 'TECH-104', name: 'Trần Thị B', role: 'System Admin', time: '45m ago', active: true },
              { id: 'TECH-041', name: 'Lê Hoàng C', role: 'Network Eng.', time: '2h ago', active: false },
            ].map((user, idx) => (
              <div key={idx} className="flex items-center gap-4 p-3 rounded-xl hover:bg-black/[0.02] transition-colors cursor-pointer border border-transparent hover:border-black/[0.04]">
                <div className="w-10 h-10 rounded-full bg-surface-input shadow-inner ring-1 ring-black/5 flex items-center justify-center font-bold text-xs text-brand-blue">
                  {user.name.charAt(0)}
                </div>
                <div className="flex flex-col flex-1">
                  <span className="text-sm font-bold text-text-main">{user.name}</span>
                  <span className="text-[11px] font-medium text-text-muted">{user.role} • ID: {user.id}</span>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {user.active ? (
                    <div className="w-2 h-2 rounded-full bg-[#10B981]"></div>
                  ) : (
                    <div className="w-2 h-2 rounded-full bg-text-muted/30"></div>
                  )}
                  <span className="text-[10px] font-semibold text-text-muted">{user.time}</span>
                </div>
              </div>
            ))}
          </div>

        </div>

      </div>

    </div>
  );
}
