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
    <div ref={containerRef} className="w-full h-full flex flex-col gap-4 relative z-10 pb-2">
      
      {/* Header Panel */}
      <div className="reveal-header bg-surface-panel rounded-[2rem] shadow-volume-panel ring-1 ring-black/[0.04] p-4 lg:p-5 shrink-0 z-30 relative flex flex-col transition-all duration-500 ease-spring">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-brand-blue/10 flex items-center justify-center shrink-0">
                <Scales size={24} weight="duotone" className="text-brand-blue" />
            </div>
            <div className="flex flex-col">
                <h1 className="text-xl font-black tracking-tight text-text-main">Giám sát Cân Điện Tử</h1>
                <span className="text-xs font-semibold text-text-muted">Telemetry & Analytics Thời gian thực</span>
            </div>
          </div>
          
          <div className="flex items-center gap-3 bg-surface-base p-2 rounded-2xl ring-1 ring-black/5 shadow-inner">
             <input 
                type="text" 
                placeholder="Nhập Device ID (VD: dev-weight-scale-01)..." 
                value={inputDeviceId}
                onChange={(e) => setInputDeviceId(e.target.value)}
                className="bg-surface-input px-4 py-2.5 rounded-xl border border-black/5 focus:outline-none focus:ring-2 focus:ring-brand-blue/30 text-sm font-semibold shadow-input-inner transition-all w-full md:w-64"
                onKeyDown={(e) => e.key === 'Enter' && handleConnect()}
             />
             <button 
                onClick={handleConnect}
                className="bg-brand-blue text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-volume-btn hover:shadow-volume-btn-hover active:shadow-volume-btn-active active:scale-95 transition-all duration-300 ease-spring whitespace-nowrap cursor-pointer"
             >
                Kết nối
             </button>
          </div>
        </div>
      </div>

      {/* Main Display Island */}
      <div className="reveal-main grid grid-cols-1 lg:grid-cols-12 gap-5 z-20 relative flex-1 min-h-0">
        
        {/* BIG DATA & ANALYTICS PANEL */}
        <div className="lg:col-span-8 bg-black/[0.02] rounded-[2.5rem] ring-1 ring-black/5 p-1 transition-all duration-500 shadow-volume-panel flex flex-col min-h-0">
            <div className="bg-surface-panel rounded-[calc(2.5rem-0.25rem)] shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_4px_20px_rgba(0,0,0,0.02)] flex flex-col flex-1 p-5 relative overflow-hidden min-h-0">
                
                {/* Decorative background logo */}
                <div className="absolute -bottom-10 -right-10 text-black/[0.02] pointer-events-none">
                    <ChartLine size={400} weight="fill" />
                </div>

                <div className="flex items-center justify-between border-b border-black/5 pb-3 mb-2 relative z-10 shrink-0">
                    <div className="flex items-center gap-3">
                        <div className={`w-3 h-3 rounded-full ${scaleData && scaleData.state !== ScaleMeasurementState.Disconnected ? 'bg-emerald-500 animate-pulse shadow-[0_0_12px_rgba(16,185,129,0.8)]' : 'bg-rose-500'}`}></div>
                        <span className="font-bold text-sm tracking-widest uppercase text-slate-500">
                           {scaleData && scaleData.state !== ScaleMeasurementState.Disconnected ? "Đang truyền dữ liệu" : "Chưa kết nối"}
                        </span>
                    </div>
                    {scaleData && (
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 ring-1 ring-black/5">
                            <Hash size={16} className="text-slate-400" />
                            <span className="text-xs font-bold text-slate-600 font-mono">{scaleData.deviceId}</span>
                        </div>
                    )}
                </div>

                <div className="flex flex-col items-center justify-between relative z-10 w-full flex-1 min-h-0">
                    
                    {/* Main Net Weight */}
                    <div className="flex flex-col items-center justify-center flex-1 shrink-0 py-2">
                        <span className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest ring-1 transition-colors duration-500 ${getStatusBgColor(scaleData?.state)} ${getStatusColor(scaleData?.state)}`}>
                            {getStatusText(scaleData?.state)}
                        </span>
                        
                        <div className="flex items-baseline gap-3 mt-2">
                            <span className={`text-[5rem] lg:text-[6.5rem] leading-none font-black tracking-tighter tabular-nums transition-colors duration-500 ${scaleData?.state === ScaleMeasurementState.Disconnected ? 'text-slate-300' : 'text-slate-800'}`}>
                                {scaleData ? scaleData.net.toFixed(2) : "0.00"}
                            </span>
                            <span className="text-3xl font-bold text-slate-400">
                                {scaleData ? scaleData.unit : "kg"}
                            </span>
                        </div>
                        
                        <div className="flex items-center gap-6 mt-4">
                            <div className="flex flex-col items-center gap-1">
                                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Gross</span>
                                <span className="text-xl font-bold text-slate-700 font-mono">{scaleData ? scaleData.gross.toFixed(2) : "0.00"}</span>
                            </div>
                            <div className="w-px h-8 bg-black/10"></div>
                            <div className="flex flex-col items-center gap-1">
                                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Tare</span>
                                <span className="text-xl font-bold text-slate-700 font-mono">{scaleData ? (scaleData.gross - scaleData.net).toFixed(2) : "0.00"}</span>
                            </div>
                        </div>
                    </div>

                    {/* Fluctuation Chart (Mini Sparkline) */}
                    <div className="flex flex-col gap-2 w-full shrink-0 h-28 lg:h-36">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5"><ChartLine size={16} /> Biến động dữ liệu</span>
                            <span className="text-xs font-bold text-brand-blue bg-brand-blue/10 px-2 py-0.5 rounded">15 điểm gần nhất</span>
                        </div>
                        <div className="flex-1 w-full flex items-end justify-between gap-1 relative overflow-hidden">
                            {history.map((val, idx) => {
                                const heightPercent = Math.max(5, ((val - minHistory) / range) * 100);
                                const isLatest = idx === history.length - 1;
                                return (
                                    <div key={idx} className="flex-1 flex flex-col justify-end items-center h-full group relative">
                                        <div 
                                            className={`w-full rounded-t-sm transition-all duration-300 ease-spring ${isLatest ? 'bg-brand-blue' : 'bg-slate-200 group-hover:bg-brand-blue/40'}`}
                                            style={{ height: `${heightPercent}%` }}
                                        ></div>
                                        {/* Tooltip on hover */}
                                        <div className="absolute bottom-full mb-1 bg-slate-800 text-white text-[10px] font-bold px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-20 shadow-lg">
                                            {val.toFixed(2)}
                                        </div>
                                    </div>
                                )
                            })}
                            {history.length === 0 && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300">
                                    <div className="w-full h-full flex items-end justify-between gap-1 opacity-20 pointer-events-none">
                                        {[20, 40, 30, 60, 50, 80, 40, 70, 90, 60, 40, 50, 70, 80, 100].map((h, i) => (
                                           <div key={i} className="flex-1 bg-slate-300 rounded-t-sm" style={{ height: `${h}%` }}></div> 
                                        ))}
                                    </div>
                                    <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-slate-400 backdrop-blur-[1px]">Đang chờ dữ liệu...</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="mt-3 pt-3 border-t border-black/5 grid grid-cols-1 md:grid-cols-2 gap-3 relative z-10 shrink-0">
                    
                    {/* Thời gian xử lý */}
                    <div className="bg-surface-base p-4 rounded-[1.25rem] ring-1 ring-black/5 flex items-center justify-between group hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
                        <div className="flex flex-col gap-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                <Timer size={14} className="text-indigo-500" weight="fill" /> Độ trễ mạng (Latency)
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">Giữa thiết bị & Server</span>
                        </div>
                        <div className="flex items-baseline gap-1">
                            <span className="text-2xl font-black text-slate-800 tabular-nums">
                                {processingLatency > 0 ? processingLatency : "--"}
                            </span>
                            <span className="text-xs font-bold text-slate-400">ms</span>
                        </div>
                    </div>

                    {/* Hao hụt / Shrinkage Placeholder */}
                    <div className="bg-surface-base p-4 rounded-[1.25rem] ring-1 ring-black/5 flex items-center justify-between group hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
                        <div className="flex flex-col gap-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                <ArrowDownRight size={14} className="text-rose-500" weight="bold" /> Hao hụt quy trình
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">So với đầu vào (Mock)</span>
                        </div>
                        <div className="flex items-baseline gap-1">
                            <span className="text-2xl font-black text-rose-600 tabular-nums">
                                {scaleData ? "0.25" : "--"}
                            </span>
                            <span className="text-xs font-bold text-slate-400">%</span>
                        </div>
                    </div>

                </div>

            </div>
        </div>

        {/* SIDE METRICS PANEL (Unchanged) */}
        <div className="lg:col-span-4 bg-surface-panel rounded-[2.5rem] shadow-[0_12px_40px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.04] p-5 flex flex-col gap-4 min-h-0">
             <div className="flex items-center justify-between border-b border-black/5 pb-3">
                <h3 className="text-lg font-extrabold tracking-tight text-slate-800">Trạng thái Vật lý</h3>
                <WifiHigh size={20} className="text-slate-400" />
             </div>

             <div className="flex flex-col gap-3 flex-1 justify-center overflow-y-auto">
                 
                 {/* Stable */}
                 <div className={`flex items-center justify-between p-4 rounded-2xl ring-1 transition-colors duration-300 shrink-0 ${scaleData?.stable ? 'bg-emerald-50 ring-emerald-200' : 'bg-surface-base ring-black/5'}`}>
                    <div className="flex items-center gap-3">
                        <CheckCircle size={24} weight={scaleData?.stable ? "fill" : "regular"} className={scaleData?.stable ? "text-emerald-500" : "text-slate-400"} />
                        <span className="font-bold text-sm text-slate-700">Đã ổn định</span>
                    </div>
                    <span className={`text-xs font-black uppercase tracking-widest ${scaleData?.stable ? "text-emerald-600" : "text-slate-400"}`}>
                        {scaleData?.stable ? "YES" : "NO"}
                    </span>
                 </div>

                 {/* Tare */}
                 <div className={`flex items-center justify-between p-4 rounded-2xl ring-1 transition-colors duration-300 shrink-0 ${scaleData?.tareEntered ? 'bg-blue-50 ring-blue-200' : 'bg-surface-base ring-black/5'}`}>
                    <div className="flex items-center gap-3">
                        <Hash size={24} weight={scaleData?.tareEntered ? "fill" : "regular"} className={scaleData?.tareEntered ? "text-blue-500" : "text-slate-400"} />
                        <span className="font-bold text-sm text-slate-700">Đã trừ bì</span>
                    </div>
                    <span className={`text-xs font-black uppercase tracking-widest ${scaleData?.tareEntered ? "text-blue-600" : "text-slate-400"}`}>
                        {scaleData?.tareEntered ? "YES" : "NO"}
                    </span>
                 </div>

                 {/* Overload */}
                 <div className={`flex items-center justify-between p-4 rounded-2xl ring-1 transition-colors duration-300 shrink-0 ${scaleData?.overload ? 'bg-rose-50 ring-rose-200' : 'bg-surface-base ring-black/5'}`}>
                    <div className="flex items-center gap-3">
                        <WarningCircle size={24} weight={scaleData?.overload ? "fill" : "regular"} className={scaleData?.overload ? "text-rose-500" : "text-slate-400"} />
                        <span className="font-bold text-sm text-slate-700">Quá tải (Overload)</span>
                    </div>
                    <span className={`text-xs font-black uppercase tracking-widest ${scaleData?.overload ? "text-rose-600" : "text-slate-400"}`}>
                        {scaleData?.overload ? "YES" : "NO"}
                    </span>
                 </div>

                 {/* Error */}
                 <div className={`flex items-center justify-between p-4 rounded-2xl ring-1 transition-colors duration-300 shrink-0 ${scaleData?.error ? 'bg-rose-50 ring-rose-200' : 'bg-surface-base ring-black/5'}`}>
                    <div className="flex items-center gap-3">
                        <WarningCircle size={24} weight={scaleData?.error ? "fill" : "regular"} className={scaleData?.error ? "text-rose-500" : "text-slate-400"} />
                        <span className="font-bold text-sm text-slate-700">Lỗi phần cứng</span>
                    </div>
                    <span className={`text-xs font-black uppercase tracking-widest ${scaleData?.error ? "text-rose-600" : "text-slate-400"}`}>
                        {scaleData?.error ? "YES" : "NO"}
                    </span>
                 </div>

             </div>
        </div>

      </div>

    </div>
  );
}
