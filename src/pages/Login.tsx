import { ArrowRight, WarningCircle, CaretLeft } from "@phosphor-icons/react";
import { useState, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { authApi } from "../api/authApi";
import logoIcon from "../assets/images/logo.svg";
import ServerSelector from "../components/ui/ServerSelector";

gsap.registerPlugin(useGSAP);

interface LoginProps {
  onLogin: () => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [step, setStep] = useState(1);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState(["", "", "", ""]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const otpRefs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];

  useGSAP(() => {
    const tl = gsap.timeline();
    tl.fromTo(".reveal-item", { y: 40, opacity: 0, filter: "blur(12px)" }, { y: 0, opacity: 1, filter: "blur(0px)", duration: 1.2, stagger: 0.1, ease: "power3.out", delay: 0.2 });
    tl.fromTo(".login-panel", { y: 60, opacity: 0, filter: "blur(20px)", scale: 0.95 }, { y: 0, opacity: 1, filter: "blur(0px)", scale: 1, duration: 1.5, ease: "expo.out" }, "-=1.2");
  }, { scope: containerRef });

  // Animate form transitions
  useGSAP(() => {
    gsap.fromTo(".step-content", { opacity: 0, x: 20 }, { opacity: 1, x: 0, duration: 0.5, ease: "power2.out" });
  }, { dependencies: [step], scope: containerRef });

  const shake = () => {
    gsap.fromTo(".login-panel", { x: -4 }, { x: 4, duration: 0.1, yoyo: true, repeat: 3, ease: "power1.inOut", onComplete: () => gsap.set(".login-panel", {x: 0}) });
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone) return;
    setLoading(true);
    setError(null);
    
    try {
      const res = await authApi.requestOtp(phone);
      setStep(2);
      
      if (res && res.expiresInSeconds) {
          setCountdown(res.expiresInSeconds);
      }
      
      // Auto-fill OTP for DEV mode
      if (res && res.otpCode) {
          const charArray = res.otpCode.toString().split("").slice(0, 4);
          const newOtp = ["", "", "", ""];
          for (let i = 0; i < charArray.length; i++) {
              newOtp[i] = charArray[i];
          }
          setOtp(newOtp);
      }
    } catch (err: any) {
      console.error("Failed to request OTP:", err);
      setError(err.message || "Không thể kết nối đến máy chủ.");
      shake();
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const otpCode = otp.join("");
    if (otpCode.length < 4) return;
    setLoading(true);
    setError(null);
    
    try {
      const data = await authApi.loginWithOtp(phone, otpCode);
      const token = data?.accessToken; 
      const refreshToken = data?.refreshToken;

      if (token) {
        localStorage.setItem('mebieco_jwt', token);
        if (refreshToken) {
            localStorage.setItem('mebieco_refresh', refreshToken);
        }
        
        if (data.isProfileCompleted === false) {
             console.warn("User profile is not completed. Need to redirect to /complete-profile");
        }
        onLogin();
      } else {
        throw new Error("No token received");
      }
    } catch (err: any) {
      console.error("Login failed:", err);
      setError(err.message || "Xác thực thất bại. Vui lòng thử lại.");
      shake();
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (value && !/^\d+$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);

    if (value && index < 3) {
      otpRefs[index + 1].current?.focus();
    }
    setError(null);
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs[index - 1].current?.focus();
    }
  };

  return (
    <div ref={containerRef} className="min-h-[100dvh] w-full bg-surface-base font-sans text-text-main selection:bg-brand-blue/20 relative flex items-center justify-center">
      
      {/* Decorative ambient glow */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-[600px] h-[600px] bg-brand-blue/[0.03] rounded-full blur-3xl"></div>
        <div className="absolute top-1/4 right-0 w-[800px] h-[800px] bg-brand-orange/[0.02] rounded-full blur-3xl"></div>
      </div>

      {/* Centered Desktop Wrapper */}
      <div className="w-full max-w-[1440px] mx-auto flex flex-col md:flex-row items-stretch min-h-[100dvh] relative z-10">
        
        {/* Left Side: Editorial Elegance */}
        <div className="hidden md:flex w-full md:w-1/2 p-8 md:p-12 lg:p-16 xl:p-24 flex-col justify-between relative z-10">
          {/* Top: Logo */}
          <div className="reveal-item flex items-center gap-3 font-bold text-lg md:text-xl tracking-tight">
            <div className="w-8 h-8 md:w-10 md:h-10 flex items-center justify-center overflow-hidden shrink-0">
              <img src={logoIcon} alt="Mebieco" className="w-full h-full object-contain drop-shadow-sm" />
            </div>
            MEBIECO<span className="text-brand-blue font-medium">LOGS</span>
          </div>
          
          {/* Center: Main Content */}
          <div className="-mt-12">
            <h1 className="reveal-item text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-semibold tracking-[-0.04em] leading-[1.05] mb-6 xl:mb-8 text-text-main">
              Intelligent <br />
              <span className="text-text-muted font-light">Telemetry.</span>
            </h1>
            <p className="reveal-item text-base lg:text-lg text-text-muted max-w-sm lg:max-w-md xl:max-w-lg leading-relaxed font-light">
              Giám sát cơ sở hạ tầng và chẩn đoán thời gian thực cho mạng phân tán Mebieco. 
              Chỉ dành cho quyền truy cập nội bộ.
            </p>
          </div>
          
          {/* Bottom: Footer */}
          <div className="reveal-item text-xs lg:text-sm text-text-muted font-medium">
            &copy; {new Date().getFullYear()} Hệ thống Mebieco. Mọi quyền được bảo lưu.
          </div>
        </div>

        {/* Right Side: Ethereal Floating Form */}
        <div className="w-full md:w-1/2 p-4 sm:p-8 md:p-16 lg:p-24 flex items-center justify-center relative z-10">
          
          <div className="w-full max-w-[440px]">
            
            <div className="login-panel bg-surface-panel rounded-[2rem] p-6 sm:p-10 md:p-12 relative overflow-hidden shadow-volume-panel ring-1 ring-black/[0.04] w-full">
            
            {step === 1 ? (
              <div className="step-content">
                {/* Mobile-only Brand Header */}
                <div className="flex md:hidden items-center gap-3 font-bold text-lg tracking-tight mb-8">
                  <div className="w-8 h-8 flex items-center justify-center overflow-hidden shrink-0">
                    <img src={logoIcon} alt="Mebieco" className="w-full h-full object-contain" />
                  </div>
                  MEBIECO<span className="text-brand-blue font-medium">LOGS</span>
                </div>

                <h2 className="text-2xl font-semibold tracking-[-0.02em] mb-2 text-text-main">Chào mừng trở lại</h2>
                <p className="text-text-muted text-sm mb-6">Vui lòng chọn môi trường và nhập số điện thoại</p>
                
                <div className="mb-6">
                  <ServerSelector />
                </div>

                <form onSubmit={handleRequestOtp} className="flex flex-col gap-6">
                  <div className="flex flex-col gap-2">
                    <label htmlFor="phone" className="text-sm font-medium text-text-muted">
                      Số điện thoại
                    </label>
                    <input 
                      id="phone"
                      type="tel" 
                      value={phone}
                      onChange={(e) => {setPhone(e.target.value); setError(null)}}
                      placeholder="09xx xxx xxx"
                      className="w-full px-4 py-3.5 bg-[#FAFAFA] border border-transparent shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] ring-1 ring-inset ring-black/5 rounded-xl text-text-main text-lg font-bold tracking-wider placeholder:text-black/30 placeholder:font-medium placeholder:tracking-normal focus:outline-none focus:bg-white focus:ring-2 focus:ring-brand-blue/30 focus:shadow-md transition-all duration-300 ease-out"
                    />
                  </div>

                  {error && (
                    <div className="flex items-start gap-2 text-brand-orange text-sm font-medium">
                      <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !phone}
                    className={`w-full bg-brand-blue hover:bg-brand-blue/90 text-white font-semibold py-3.5 px-4 rounded-xl shadow-volume-btn hover:shadow-volume-btn-hover active:shadow-volume-btn-active transition-all duration-300 flex items-center justify-center gap-2 group mt-2
                      ${(loading || !phone) ? 'opacity-70 cursor-not-allowed' : ''}
                    `}
                  >
                    {loading ? 'Đang gửi mã...' : 'Nhận mã OTP'}
                    {!loading && <ArrowRight size={18} weight="bold" className="group-hover:translate-x-1 transition-transform" />}
                  </button>
                </form>
              </div>
            ) : (
              <div className="step-content">
                {/* Mobile-only Brand Header */}
                <div className="flex md:hidden items-center gap-3 font-bold text-lg tracking-tight mb-8">
                  <div className="w-8 h-8 flex items-center justify-center overflow-hidden shrink-0">
                    <img src={logoIcon} alt="Mebieco" className="w-full h-full object-contain" />
                  </div>
                  MEBIECO<span className="text-brand-blue font-medium">LOGS</span>
                </div>

                <button onClick={() => setStep(1)} className="flex items-center gap-1 text-sm font-medium text-text-muted hover:text-brand-blue transition-colors mb-6 -ml-2 p-2">
                  <CaretLeft size={16} weight="bold" /> Quay lại
                </button>
                
                <h2 className="text-2xl font-semibold tracking-[-0.02em] mb-2 text-text-main">Xác thực OTP</h2>
                <p className="text-text-muted text-sm mb-8">
                  Mã xác thực đã được gửi tới <strong>{phone}</strong>
                </p>
                
                <form onSubmit={handleVerifyOtp} className="flex flex-col gap-6">
                  
                  <div className="flex justify-between gap-3">
                    {otp.map((digit, index) => (
                      <input
                        key={index}
                        ref={otpRefs[index]}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => {
                          handleOtpChange(index, e.target.value);
                        }}
                        onKeyDown={(e) => handleOtpKeyDown(index, e)}
                        className="w-14 h-16 text-center text-2xl font-bold bg-[#FAFAFA] border border-transparent shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] ring-1 ring-inset ring-black/5 rounded-xl text-text-main focus:outline-none focus:bg-white focus:ring-2 focus:ring-brand-blue/30 focus:shadow-md transition-all duration-300 ease-out"
                      />
                    ))}
                  </div>

                  {error && (
                    <div className="flex items-start gap-2 text-brand-orange text-sm font-medium">
                      <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || otp.join("").length < 4}
                    className={`w-full bg-brand-blue hover:bg-brand-blue/90 text-white font-semibold py-3.5 px-4 rounded-xl shadow-volume-btn hover:shadow-volume-btn-hover active:shadow-volume-btn-active transition-all duration-300 flex items-center justify-center gap-2 group mt-2
                      ${(loading || otp.join("").length < 4) ? 'opacity-70 cursor-not-allowed' : ''}
                    `}
                  >
                    {loading ? 'Đang xác thực...' : 'Xác nhận & Đăng nhập'}
                    {!loading && <ArrowRight size={18} weight="bold" className="group-hover:translate-x-1 transition-transform" />}
                  </button>
                  
                  <div className="text-center mt-2">
                    <button type="button" className="text-sm font-medium text-text-muted hover:text-brand-blue transition-colors">
                      {countdown > 0 ? `Gửi lại mã sau ${countdown}s` : 'Chưa nhận được mã? Gửi lại'}
                    </button>
                  </div>
                </form>
              </div>
            )}
            
        </div>
      </div>
    </div>

      </div> {/* End Centered Desktop Wrapper */}

    </div>
  );
}
