import { ArrowRight, WarningCircle, CaretLeft } from "@phosphor-icons/react";
import { useState, useRef, useEffect } from "react";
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
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const otpRefs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];

  // Tự động focus vào ô tương ứng khi chuyển đổi bước
  useEffect(() => {
    if (step === 1) {
      const timer = setTimeout(() => phoneInputRef.current?.focus(), 80);
      return () => clearTimeout(timer);
    } else if (step === 2) {
      const timer = setTimeout(() => otpRefs[0].current?.focus(), 80);
      return () => clearTimeout(timer);
    }
  }, [step]);

  // Định dạng số điện thoại chuẩn Việt Nam (4-3-3): 09xx xxx xxx, tối đa 10 chữ số
  const formatPhoneNumber = (value: string) => {
    let digits = value.replace(/\D/g, "");
    if (digits.startsWith("84") && digits.length > 9) {
      digits = "0" + digits.slice(2);
    }
    const raw = digits.slice(0, 10);
    
    if (raw.length <= 4) {
      return raw;
    }
    if (raw.length <= 7) {
      return `${raw.slice(0, 4)} ${raw.slice(4)}`;
    }
    return `${raw.slice(0, 4)} ${raw.slice(4, 7)} ${raw.slice(7, 10)}`;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhoneNumber(e.target.value);
    setPhone(formatted);
    setError(null);
  };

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

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const rawPhone = phone.replace(/\s+/g, "");
    if (!rawPhone) {
      setError("Vui lòng nhập số điện thoại.");
      shake();
      return;
    }
    if (rawPhone.length < 10) {
      setError("Số điện thoại phải bao gồm đủ 10 chữ số.");
      shake();
      return;
    }
    if (loading) return;
    setLoading(true);
    setError(null);
    
    try {
      const res = await authApi.requestOtp(rawPhone);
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

  const handlePhoneKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleRequestOtp();
    }
  };

  const triggerVerify = async (codeToVerify?: string) => {
    const otpCode = codeToVerify || otp.join("");
    if (otpCode.length < 4 || loading) return;
    setLoading(true);
    setError(null);
    
    try {
      const rawPhone = phone.replace(/\s+/g, "");
      const data = await authApi.loginWithOtp(rawPhone, otpCode);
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

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    triggerVerify();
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

    // Tự động kích hoạt xác thực khi nhập đủ 4 chữ số
    const combined = newOtp.join("");
    if (combined.length === 4) {
      setTimeout(() => {
        triggerVerify(combined);
      }, 150);
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (!otp[index] && index > 0) {
        otpRefs[index - 1].current?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      otpRefs[index - 1].current?.focus();
    } else if (e.key === "ArrowRight" && index < 3) {
      e.preventDefault();
      otpRefs[index + 1].current?.focus();
    } else if (e.key === "Enter") {
      e.preventDefault();
      const otpCode = otp.join("");
      if (otpCode.length === 4) {
        triggerVerify(otpCode);
      } else {
        setError("Vui lòng nhập đủ 4 chữ số mã OTP.");
        shake();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setStep(1);
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 4);
    if (!pastedData) return;

    const newOtp = ["", "", "", ""];
    for (let i = 0; i < 4; i++) {
      newOtp[i] = pastedData[i] || "";
    }
    setOtp(newOtp);
    setError(null);

    const nextIndex = Math.min(pastedData.length, 3);
    otpRefs[nextIndex].current?.focus();

    if (pastedData.length === 4) {
      setTimeout(() => {
        triggerVerify(pastedData);
      }, 150);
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
                      ref={phoneInputRef}
                      type="tel" 
                      inputMode="numeric"
                      maxLength={12}
                      value={phone}
                      onChange={handlePhoneChange}
                      onKeyDown={handlePhoneKeyDown}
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
                    disabled={loading || phone.replace(/\s+/g, "").length < 10}
                    className={`w-full bg-brand-blue hover:bg-brand-blue/90 text-white font-semibold py-3.5 px-4 rounded-xl shadow-volume-btn hover:shadow-volume-btn-hover active:shadow-volume-btn-active transition-all duration-300 flex items-center justify-center gap-2 group mt-2
                      ${(loading || phone.replace(/\s+/g, "").length < 10) ? 'opacity-70 cursor-not-allowed' : ''}
                    `}
                  >
                    <span>{loading ? 'Đang gửi mã...' : 'Nhận mã OTP'}</span>
                    {!loading && phone.replace(/\s+/g, "").length === 10 && (
                      <span className="hidden sm:inline-flex items-center text-[10px] font-mono font-bold tracking-wider px-1.5 py-0.5 rounded bg-white/20 text-white border border-white/20">
                        ↵ Enter
                      </span>
                    )}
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

                <button 
                  type="button"
                  onClick={() => setStep(1)} 
                  className="flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-brand-blue transition-colors mb-6 -ml-2 p-2 group"
                >
                  <CaretLeft size={16} weight="bold" className="group-hover:-translate-x-0.5 transition-transform" /> 
                  <span>Quay lại</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/5 text-text-muted border border-black/5">Esc</span>
                </button>
                
                <h2 className="text-2xl font-semibold tracking-[-0.02em] mb-2 text-text-main">Xác thực OTP</h2>
                <p className="text-text-muted text-sm mb-8">
                  Mã xác thực đã được gửi tới <strong>{phone}</strong>
                </p>
                
                <form onSubmit={handleVerifyOtp} className="flex flex-col gap-6">
                  
                  <div className="flex items-center justify-center gap-3 sm:gap-3.5 my-1">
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
                        onPaste={handleOtpPaste}
                        className="w-14 h-16 text-center text-2xl font-bold bg-[#FAFAFA] border border-transparent shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] ring-1 ring-inset ring-black/5 rounded-2xl text-text-main focus:outline-none focus:bg-white focus:ring-2 focus:ring-brand-blue/30 focus:shadow-md transition-all duration-300 ease-out"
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
                    <span>{loading ? 'Đang xác thực...' : 'Xác nhận & Đăng nhập'}</span>
                    {!loading && otp.join("").length === 4 && (
                      <span className="hidden sm:inline-flex items-center text-[10px] font-mono font-bold tracking-wider px-1.5 py-0.5 rounded bg-white/20 text-white border border-white/20">
                        ↵ Enter
                      </span>
                    )}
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
