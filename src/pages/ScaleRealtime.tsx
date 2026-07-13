import { useState, useEffect, useRef } from "react";
import * as signalR from "@microsoft/signalr";
import { getApiBaseUrl } from "../config/getApiBaseUrl";
import { ScaleMeasurementState } from "../types/scale";
import type { ScaleMeasurementSnapshot } from "../types/scale";
import { Scales, WifiHigh, WarningCircle, CheckCircle, Hash, Timer, ChartLine, ArrowDownRight } from "@phosphor-icons/react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

function useScaleRealtime(deviceId: string) {
  const [scaleData, setScaleData] = useState<ScaleMeasurementSnapshot | null>(null);
  const [history, setHistory] = useState<number[]>([]);

  useEffect(() => {
    if (!deviceId) {
        setScaleData(null);
        setHistory([]);
        return;
    }

    const hubUrl = `${getApiBaseUrl()}/hubs/telemetry`;
    const connection = new signalR.HubConnectionBuilder()
      .withUrl(hubUrl, {
          accessTokenFactory: () => localStorage.getItem("mebieco_jwt") || "",
          withCredentials: false
      })
      .withAutomaticReconnect()
      .build();

    let timeoutId: ReturnType<typeof setTimeout>;

    const resetFreshnessTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setScaleData(prev => prev ? { ...prev, state: ScaleMeasurementState.Disconnected } : null);
      }, 15000);
    };

    connection.start()
      .then(() => {
        return connection.invoke("SubscribeToDevice", deviceId);
      })
      .catch(err => console.error("Lỗi kết nối SignalR:", err));

    connection.on("ReceiveScaleData", (_deviceId: string, payload: ScaleMeasurementSnapshot) => {
      setScaleData(payload);
      setHistory(prev => {
        const newHistory = [...prev, payload.net];
        // Keep last 15 points for the sparkline
        if (newHistory.length > 15) return newHistory.slice(newHistory.length - 15);
        return newHistory;
      });
      resetFreshnessTimer();
    });

    return () => {
      clearTimeout(timeoutId);
      connection.off("ReceiveScaleData");
      connection.stop();
    };
  }, [deviceId]);

  return { scaleData, history };
}

export default function ScaleRealtime() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inputDeviceId, setInputDeviceId] = useState("");
  const [activeDeviceId, setActiveDeviceId] = useState("");

  const { scaleData, history } = useScaleRealtime(activeDeviceId);

  useGSAP(() => {
    const tl = gsap.timeline();

    tl.fromTo(
      ".reveal-header",
      { y: -10, opacity: 0, filter: "blur(5px)" },
      { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "power2.out" },
      0.2
    );

    tl.fromTo(
      ".reveal-main",
      { y: 40, opacity: 0, filter: "blur(12px)" },
      { y: 0, opacity: 1, filter: "blur(0px)", duration: 1.2, ease: "power3.out" },
      "-=0.6"
    );

  }, { scope: containerRef });

  const handleConnect = () => {
    setActiveDeviceId(inputDeviceId);
  };

  const getStatusColor = (state?: ScaleMeasurementState) => {
    switch (state) {
      case ScaleMeasurementState.Ready: return "text-emerald-500";
      case ScaleMeasurementState.Waiting: return "text-orange-500";
      case ScaleMeasurementState.Empty: return "text-blue-500";
      case ScaleMeasurementState.Disconnected:
      default: return "text-slate-400";
    }
  };

  const getStatusBgColor = (state?: ScaleMeasurementState) => {
    switch (state) {
      case ScaleMeasurementState.Ready: return "bg-emerald-50 ring-emerald-200";
      case ScaleMeasurementState.Waiting: return "bg-orange-50 ring-orange-200";
      case ScaleMeasurementState.Empty: return "bg-blue-50 ring-blue-200";
      case ScaleMeasurementState.Disconnected:
      default: return "bg-slate-50 ring-black/5";
    }
  };

  const getStatusText = (state?: ScaleMeasurementState) => {
    switch (state) {
      case ScaleMeasurementState.Ready: return "Sẵn sàng";
      case ScaleMeasurementState.Waiting: return "Chờ ổn định";
      case ScaleMeasurementState.Empty: return "Trống";
      case ScaleMeasurementState.Disconnected:
      default: return "Mất kết nối";
    }
  };

  // Tính toán thời gian xử lý (Processing Time / Latency)
  let processingLatency = 0;
  if (scaleData && scaleData.serverReceivedAtUtc && scaleData.deviceTimestampUtc) {
    processingLatency = new Date(scaleData.serverReceivedAtUtc).getTime() - new Date(scaleData.deviceTimestampUtc).getTime();
  }

  // Mini Sparkline logic
  const minHistory = Math.min(...(history.length > 0 ? history : [0]));
  const maxHistory = Math.max(...(history.length > 0 ? history : [100]));
  const range = maxHistory - minHistory || 1;

  return (
    <div ref={containerRef} className="w-full flex flex-col gap-5 lg:gap-6 relative z-10 min-h-full lg:min-h-0 lg:h-full lg:pb-2">
      
      {/* Header Panel */}
      <div className="reveal-header bg-surface-panel rounded-[2.5rem] shadow-volume-panel ring-1 ring-black/[0.04] p-5 z-30 shrink-0 relative flex flex-col transition-all duration-700 ease-[cubic-bezier(0.32,0.72,0,1)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-brand-blue/10 flex items-center justify-center shrink-0">
                <Scales size={28} weight="duotone" className="text-brand-blue" />
            </div>
            <div className="flex flex-col">
                <h1 className="text-2xl font-black tracking-tight text-slate-800">Giám sát Cân Điện Tử</h1>
                <span className="text-sm font-semibold text-slate-500 uppercase tracking-widest mt-0.5">Telemetry & Analytics</span>
            </div>
          </div>
          
          <div className="flex items-center gap-3 bg-slate-50/80 p-2 rounded-[1.5rem] ring-1 ring-black/5 shadow-inner">
             <input 
                type="text" 
                placeholder="Nhập Device ID..." 
                value={inputDeviceId}
                onChange={(e) => setInputDeviceId(e.target.value)}
                className="bg-white px-5 py-2.5 rounded-xl border border-black/5 focus:outline-none focus:ring-2 focus:ring-brand-blue/30 text-sm font-semibold shadow-sm transition-all w-full md:w-64 placeholder:text-slate-400"
                onKeyDown={(e) => e.key === 'Enter' && handleConnect()}
             />
             <button 
                onClick={handleConnect}
                className="group bg-brand-blue text-white px-6 py-2.5 rounded-xl font-bold text-sm shadow-[0_4px_14px_rgba(37,99,235,0.3)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.4)] active:scale-[0.98] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] whitespace-nowrap cursor-pointer flex items-center gap-2"
             >
                Kết nối
             </button>
          </div>
        </div>
      </div>

      {/* Main Display Island (Bento Grid) */}
      <div className="reveal-main grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 z-20 relative flex-1 lg:min-h-0">
        
        {/* BIG DATA & ANALYTICS PANEL */}
        <div className="lg:col-span-8 bg-black/[0.02] rounded-[2.5rem] ring-1 ring-black/5 p-2 transition-all duration-700 shadow-volume-panel flex flex-col lg:min-h-0">
            <div className="bg-white rounded-[calc(2.5rem-0.5rem)] shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_8px_32px_rgba(0,0,0,0.04)] flex flex-col flex-1 p-5 lg:p-6 relative overflow-hidden lg:min-h-0">
                
                {/* Decorative background logo */}
                <div className="absolute -bottom-16 -right-16 text-slate-50 pointer-events-none">
                    <ChartLine size={400} weight="fill" />
                </div>

                <div className="flex items-center justify-between border-b border-black/5 pb-4 mb-4 relative z-10 shrink-0">
                    <div className="flex items-center gap-3">
                        <div className={`w-3 h-3 rounded-full ${scaleData && scaleData.state !== ScaleMeasurementState.Disconnected ? 'bg-emerald-500 animate-pulse shadow-[0_0_12px_rgba(16,185,129,0.8)]' : 'bg-rose-500'}`}></div>
                        <span className="font-bold text-xs tracking-widest uppercase text-slate-500">
                           {scaleData && scaleData.state !== ScaleMeasurementState.Disconnected ? "Đang truyền dữ liệu" : "Chưa kết nối"}
                        </span>
                    </div>
                    {scaleData && (
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 ring-1 ring-black/5">
                            <Hash size={14} className="text-slate-400" />
                            <span className="text-xs font-bold text-slate-600 font-mono tracking-wider">{scaleData.deviceId}</span>
                        </div>
                    )}
                </div>

                <div className="flex flex-col items-center justify-center relative z-10 w-full flex-1 gap-4 lg:gap-6 py-2 lg:min-h-0">
                    
                    {/* Main Net Weight */}
                    <div className="flex flex-col items-center justify-center shrink-0 w-full">
                        <span className={`px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest ring-1 transition-colors duration-500 ${getStatusBgColor(scaleData?.state)} ${getStatusColor(scaleData?.state)}`}>
                            {getStatusText(scaleData?.state)}
                        </span>
                        
                        <div className="flex items-baseline gap-3 lg:gap-4 mt-3 lg:mt-4">
                            <span className={`text-[4.5rem] lg:text-[5.5rem] leading-none font-black tracking-tighter tabular-nums transition-colors duration-500 ${scaleData?.state === ScaleMeasurementState.Disconnected ? 'text-slate-300' : 'text-slate-800'}`}>
                                {scaleData ? scaleData.net.toFixed(2) : "0.00"}
                            </span>
                            <span className="text-2xl lg:text-3xl font-bold text-slate-400">
                                {scaleData ? scaleData.unit : "kg"}
                            </span>
                        </div>
                        
                        <div className="flex items-center gap-6 lg:gap-8 mt-4 lg:mt-6">
                            <div className="flex flex-col items-center gap-1.5">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Gross</span>
                                <span className="text-lg lg:text-xl font-bold text-slate-700 font-mono bg-slate-50 px-3 py-1 rounded-xl ring-1 ring-black/5">{scaleData ? scaleData.gross.toFixed(2) : "0.00"}</span>
                            </div>
                            <div className="w-px h-8 bg-black/10"></div>
                            <div className="flex flex-col items-center gap-1.5">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tare</span>
                                <span className="text-lg lg:text-xl font-bold text-slate-700 font-mono bg-slate-50 px-3 py-1 rounded-xl ring-1 ring-black/5">{scaleData ? (scaleData.gross - scaleData.net).toFixed(2) : "0.00"}</span>
                            </div>
                        </div>
                    </div>

                    {/* Fluctuation Chart (Mini Sparkline) */}
                    <div className="flex flex-col gap-2.5 w-full h-32 lg:h-auto lg:flex-1 lg:min-h-[100px] shrink-0 mt-auto">
                        <div className="flex items-center justify-between shrink-0">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5"><ChartLine size={14} /> Biến động dữ liệu</span>
                            <span className="text-[10px] font-bold text-brand-blue bg-brand-blue/10 px-2 py-1 rounded-md">15 điểm gần nhất</span>
                        </div>
                        <div className="flex-1 w-full flex items-end justify-between gap-1.5 relative overflow-hidden bg-slate-50/50 p-2 rounded-2xl ring-1 ring-black/5 min-h-0">
                            {history.map((val, idx) => {
                                const heightPercent = Math.max(5, ((val - minHistory) / range) * 100);
                                const isLatest = idx === history.length - 1;
                                return (
                                    <div key={idx} className="flex-1 flex flex-col justify-end items-center h-full group relative">
                                        <div 
                                            className={`w-full rounded-md transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${isLatest ? 'bg-brand-blue shadow-[0_0_8px_rgba(37,99,235,0.4)]' : 'bg-slate-200 group-hover:bg-brand-blue/40'}`}
                                            style={{ height: `${heightPercent}%` }}
                                        ></div>
                                        {/* Tooltip on hover */}
                                        <div className="absolute bottom-full mb-2 bg-slate-800 text-white text-[10px] font-bold px-2 py-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-20 shadow-xl">
                                            {val.toFixed(2)}
                                        </div>
                                    </div>
                                )
                            })}
                            {history.length === 0 && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300">
                                    <div className="w-full h-full flex items-end justify-between gap-1.5 opacity-20 pointer-events-none p-2">
                                        {[20, 40, 30, 60, 50, 80, 40, 70, 90, 60, 40, 50, 70, 80, 100].map((h, i) => (
                                           <div key={i} className="flex-1 bg-slate-400 rounded-md" style={{ height: `${h}%` }}></div> 
                                        ))}
                                    </div>
                                    <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-slate-500 backdrop-blur-[1px]">Đang chờ dữ liệu...</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="mt-4 pt-4 border-t border-black/5 grid grid-cols-1 md:grid-cols-2 gap-3 relative z-10 shrink-0">
                    
                    {/* Thời gian xử lý */}
                    <div className="bg-slate-50 p-4 rounded-2xl ring-1 ring-black/5 flex items-center justify-between group hover:-translate-y-0.5 hover:shadow-md transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]">
                        <div className="flex flex-col gap-1">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                <Timer size={14} className="text-indigo-500" weight="fill" /> Độ trễ mạng
                            </span>
                            <span className="text-[10px] font-medium text-slate-500">Giữa thiết bị & Server</span>
                        </div>
                        <div className="flex items-baseline gap-1">
                            <span className="text-xl font-black text-slate-800 tabular-nums">
                                {processingLatency > 0 ? processingLatency : "--"}
                            </span>
                            <span className="text-xs font-bold text-slate-400">ms</span>
                        </div>
                    </div>

                    {/* Hao hụt / Shrinkage Placeholder */}
                    <div className="bg-slate-50 p-4 rounded-2xl ring-1 ring-black/5 flex items-center justify-between group hover:-translate-y-0.5 hover:shadow-md transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]">
                        <div className="flex flex-col gap-1">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                <ArrowDownRight size={14} className="text-rose-500" weight="bold" /> Hao hụt quy trình
                            </span>
                            <span className="text-[10px] font-medium text-slate-500">So với đầu vào (Mock)</span>
                        </div>
                        <div className="flex items-baseline gap-1">
                            <span className="text-xl font-black text-rose-600 tabular-nums">
                                {scaleData ? "0.25" : "--"}
                            </span>
                            <span className="text-xs font-bold text-slate-400">%</span>
                        </div>
                    </div>

                </div>

            </div>
        </div>

        {/* SIDE METRICS PANEL */}
        <div className="lg:col-span-4 bg-black/[0.02] rounded-[2.5rem] ring-1 ring-black/5 p-2 transition-all duration-700 shadow-volume-panel flex flex-col lg:min-h-0">
            <div className="bg-white rounded-[calc(2.5rem-0.5rem)] shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_8px_32px_rgba(0,0,0,0.04)] p-5 flex flex-col gap-4 h-full lg:min-h-0">
                 <div className="flex items-center justify-between border-b border-black/5 pb-3 shrink-0">
                    <h3 className="text-lg font-extrabold tracking-tight text-slate-800">Trạng thái Vật lý</h3>
                    <WifiHigh size={20} className="text-slate-400" />
                 </div>

                 <div className="flex flex-col gap-3 flex-1 justify-center lg:overflow-y-auto pr-1">
                     
                     {/* Stable */}
                     <div className={`flex items-center justify-between p-4 rounded-[1.25rem] ring-1 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:shadow-sm shrink-0 ${scaleData?.stable ? 'bg-emerald-50 ring-emerald-200' : 'bg-slate-50 ring-black/5'}`}>
                        <div className="flex items-center gap-3">
                            <CheckCircle size={24} weight={scaleData?.stable ? "fill" : "regular"} className={scaleData?.stable ? "text-emerald-500" : "text-slate-400"} />
                            <span className="font-bold text-[13px] text-slate-700">Đã ổn định</span>
                        </div>
                        <span className={`text-[10px] font-black uppercase tracking-widest ${scaleData?.stable ? "text-emerald-600" : "text-slate-400"}`}>
                            {scaleData?.stable ? "YES" : "NO"}
                        </span>
                     </div>

                     {/* Tare */}
                     <div className={`flex items-center justify-between p-4 rounded-[1.25rem] ring-1 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:shadow-sm shrink-0 ${scaleData?.tareEntered ? 'bg-blue-50 ring-blue-200' : 'bg-slate-50 ring-black/5'}`}>
                        <div className="flex items-center gap-3">
                            <Hash size={24} weight={scaleData?.tareEntered ? "fill" : "regular"} className={scaleData?.tareEntered ? "text-blue-500" : "text-slate-400"} />
                            <span className="font-bold text-[13px] text-slate-700">Đã trừ bì</span>
                        </div>
                        <span className={`text-[10px] font-black uppercase tracking-widest ${scaleData?.tareEntered ? "text-blue-600" : "text-slate-400"}`}>
                            {scaleData?.tareEntered ? "YES" : "NO"}
                        </span>
                     </div>

                     {/* Overload */}
                     <div className={`flex items-center justify-between p-4 rounded-[1.25rem] ring-1 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:shadow-sm shrink-0 ${scaleData?.overload ? 'bg-rose-50 ring-rose-200' : 'bg-slate-50 ring-black/5'}`}>
                        <div className="flex items-center gap-3">
                            <WarningCircle size={24} weight={scaleData?.overload ? "fill" : "regular"} className={scaleData?.overload ? "text-rose-500" : "text-slate-400"} />
                            <span className="font-bold text-[13px] text-slate-700">Quá tải (Overload)</span>
                        </div>
                        <span className={`text-[10px] font-black uppercase tracking-widest ${scaleData?.overload ? "text-rose-600" : "text-slate-400"}`}>
                            {scaleData?.overload ? "YES" : "NO"}
                        </span>
                     </div>

                     {/* Error */}
                     <div className={`flex items-center justify-between p-4 rounded-[1.25rem] ring-1 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:shadow-sm shrink-0 ${scaleData?.error ? 'bg-rose-50 ring-rose-200' : 'bg-slate-50 ring-black/5'}`}>
                        <div className="flex items-center gap-3">
                            <WarningCircle size={24} weight={scaleData?.error ? "fill" : "regular"} className={scaleData?.error ? "text-rose-500" : "text-slate-400"} />
                            <span className="font-bold text-[13px] text-slate-700">Lỗi phần cứng</span>
                        </div>
                        <span className={`text-[10px] font-black uppercase tracking-widest ${scaleData?.error ? "text-rose-600" : "text-slate-400"}`}>
                            {scaleData?.error ? "YES" : "NO"}
                        </span>
                     </div>

                 </div>
            </div>
        </div>

      </div>

    </div>
  );
}
