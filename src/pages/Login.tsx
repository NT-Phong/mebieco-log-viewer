import { 
  ArrowRight, 
  WarningCircle, 
  CaretLeft, 
  Eye, 
  EyeSlash, 
  Lock, 
  CheckCircle, 
  ShieldCheck, 
  Info 
} from "@phosphor-icons/react";
import { useState, useRef, useEffect } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { authApi } from "../api/authApi";
import logoIcon from "../assets/images/logo.svg";
import ServerSelector from "../components/ui/ServerSelector";
import type { LoginPasswordResult } from "../types/auth";

gsap.registerPlugin(useGSAP);

interface LoginProps {
  onLogin: () => void;
}

type LoginViewMode = "login" | "initialPassword" | "passwordSetupNotice";

export default function Login({ onLogin }: LoginProps) {
  const [mode, setMode] = useState<LoginViewMode>("login");

  // Form states - Login
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  // Form states - Initial Password Setup (REQUIRE_CHANGE_PASSWORD)
  const [passwordSetupToken, setPasswordSetupToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [setupTokenExpiresAt, setSetupTokenExpiresAt] = useState<string | null>(null);
  const [setupCountdown, setSetupCountdown] = useState<number>(300);

  // Status & feedback states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const newPasswordInputRef = useRef<HTMLInputElement>(null);

  // Auto focus input on mode change
  useEffect(() => {
    const timer = setTimeout(() => {
      if (mode === "login") {
        if (!phone) {
          phoneInputRef.current?.focus();
        } else {
          passwordInputRef.current?.focus();
        }
      } else if (mode === "initialPassword") {
        newPasswordInputRef.current?.focus();
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [mode]);

  // Grant countdown timer for initial password setup (5 mins)
  useEffect(() => {
    if (mode !== "initialPassword" || !setupTokenExpiresAt) return;

    const expiryTime = new Date(setupTokenExpiresAt).getTime();
    const interval = setInterval(() => {
      const now = Date.now();
      const remainingSec = Math.max(0, Math.floor((expiryTime - now) / 1000));
      setSetupCountdown(remainingSec);

      if (remainingSec <= 0) {
        clearInterval(interval);
        setError("Phiên thiết lập mật khẩu đã hết hạn. Vui lòng đăng nhập lại để nhận liên kết mới.");
        setMode("login");
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [mode, setupTokenExpiresAt]);

  // Format Vietnam Phone Number (4-3-3): 09xx xxx xxx
  const formatPhoneNumber = (value: string) => {
    let digits = value.replace(/\D/g, "");
    if (digits.startsWith("84") && digits.length > 9) {
      digits = "0" + digits.slice(2);
    }
    const raw = digits.slice(0, 10);
    if (raw.length <= 4) return raw;
    if (raw.length <= 7) return `${raw.slice(0, 4)} ${raw.slice(4)}`;
    return `${raw.slice(0, 4)} ${raw.slice(4, 7)} ${raw.slice(7, 10)}`;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhoneNumber(e.target.value);
    setPhone(formatted);
    setError(null);
    setWarning(null);
  };

  // Entrance and mode transition animations
  useGSAP(() => {
    const tl = gsap.timeline();
    tl.fromTo(
      ".reveal-item",
      { y: 35, opacity: 0, filter: "blur(10px)" },
      { y: 0, opacity: 1, filter: "blur(0px)", duration: 1.1, stagger: 0.1, ease: "power3.out", delay: 0.15 }
    );
    tl.fromTo(
      ".login-panel",
      { y: 45, opacity: 0, filter: "blur(16px)", scale: 0.96 },
      { y: 0, opacity: 1, filter: "blur(0px)", scale: 1, duration: 1.3, ease: "expo.out" },
      "-=1.0"
    );
  }, { scope: containerRef });

  useGSAP(() => {
    gsap.fromTo(
      ".step-content",
      { opacity: 0, y: 15, filter: "blur(4px)" },
      { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.45, ease: "power2.out" }
    );
  }, { dependencies: [mode], scope: containerRef });

  const shake = () => {
    gsap.fromTo(
      ".login-panel",
      { x: -5 },
      { x: 5, duration: 0.08, yoyo: true, repeat: 4, ease: "power1.inOut", onComplete: () => gsap.set(".login-panel", { x: 0 }) }
    );
  };

  // Password Policy Rules Checker (8-72 chars, upper, lower, number, special char)
  const passwordCriteria = {
    length: newPassword.length >= 8 && newPassword.length <= 72,
    hasUpper: /[A-Z]/.test(newPassword),
    hasLower: /[a-z]/.test(newPassword),
    hasNumber: /[0-9]/.test(newPassword),
    hasSpecial: /[!@#$%^&*()_+\-=[\]{}|;:'",./<>?]/.test(newPassword),
    matchesConfirm: newPassword.length > 0 && newPassword === confirmNewPassword,
  };

  const isNewPasswordValid =
    passwordCriteria.length &&
    passwordCriteria.hasUpper &&
    passwordCriteria.hasLower &&
    passwordCriteria.hasNumber &&
    passwordCriteria.hasSpecial &&
    passwordCriteria.matchesConfirm;

  // Handle Login Submit
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || isLocked) return;

    const rawPhone = phone.replace(/\s+/g, "");
    if (!rawPhone) {
      setError("Vui lòng nhập số điện thoại.");
      phoneInputRef.current?.focus();
      shake();
      return;
    }

    if (!/^(03|05|07|08|09)\d{8}$/.test(rawPhone)) {
      setError("Số điện thoại không đúng định dạng di động Việt Nam (10 chữ số).");
      phoneInputRef.current?.focus();
      shake();
      return;
    }

    if (!password) {
      setError("Vui lòng nhập mật khẩu.");
      passwordInputRef.current?.focus();
      shake();
      return;
    }

    setLoading(true);
    setError(null);
    setWarning(null);
    setSuccessNotice(null);

    try {
      const result: LoginPasswordResult = await authApi.login({
        phoneNumber: rawPhone,
        password: password,
        loginSource: "web",
        rememberMe: rememberMe
      });

      // Branch 1: GO_TO_HOME (Normal successful login)
      if (result.loginStatus === "GO_TO_HOME") {
        if (result.accessToken && result.refreshToken) {
          localStorage.setItem("mebieco_jwt", result.accessToken);
          localStorage.setItem("mebieco_refresh", result.refreshToken);
          if (result.roleCode) {
            localStorage.setItem("mebieco_user_role", result.roleCode);
          }
          onLogin();
        } else {
          throw new Error("Không nhận được token xác thực từ máy chủ.");
        }
        return;
      }

      // Branch 2: REQUIRE_CHANGE_PASSWORD (First-time user created by Admin)
      if (result.loginStatus === "REQUIRE_CHANGE_PASSWORD") {
        if (!result.passwordSetupToken) {
          throw new Error("Không tìm thấy mã grant để thiết lập mật khẩu lần đầu.");
        }
        setPasswordSetupToken(result.passwordSetupToken);
        setSetupTokenExpiresAt(result.passwordSetupTokenExpiresAt);
        setPassword("");
        setMode("initialPassword");
        return;
      }

      // Branch 3: REQUIRE_PASSWORD_SETUP (Legacy user without password)
      if (result.loginStatus === "REQUIRE_PASSWORD_SETUP") {
        setPassword("");
        setMode("passwordSetupNotice");
        return;
      }

      // Branch 4: Fallback for any unknown status
      if (result.accessToken && result.refreshToken) {
        localStorage.setItem("mebieco_jwt", result.accessToken);
        localStorage.setItem("mebieco_refresh", result.refreshToken);
        onLogin();
      } else {
        throw new Error("Trạng thái đăng nhập không xác định. Vui lòng thử lại.");
      }

    } catch (err: any) {
      console.error("Login request failed:", err);
      const errorCode = err.errorCode || err.response?.data?.errorCode;
      const status = err.response?.status;
      const apiMessage = err.message || err.response?.data?.message;

      if (errorCode === "ACCOUNT_TEMPORARILY_LOCKED" || status === 423) {
        setIsLocked(true);
        setError(apiMessage || "Tài khoản tạm thời bị khóa 15 phút do nhập sai mật khẩu nhiều lần.");
      } else if (errorCode === "PASSWORD_ATTEMPTS_WARNING") {
        setWarning(apiMessage || "Mật khẩu không chính xác. Bạn còn số lần thử có hạn trước khi bị tạm khóa tài khoản.");
      } else if (status === 401) {
        setError(apiMessage || "Số điện thoại hoặc mật khẩu không chính xác.");
      } else if (status === 403) {
        setError(apiMessage || "Tài khoản bị vô hiệu hóa hoặc không được phép truy cập trên nền tảng Web.");
      } else if (status === 400 && err.validationErrors) {
        const errorList = Object.values(err.validationErrors).flat() as string[];
        setError(errorList.join("; ") || "Dữ liệu đăng nhập không hợp lệ.");
      } else {
        setError(apiMessage || "Đã xảy ra lỗi trong quá trình đăng nhập. Vui lòng thử lại.");
      }
      shake();
    } finally {
      setLoading(false);
    }
  };

  // Handle Complete Initial Password
  const handleCompleteInitialPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !passwordSetupToken) return;

    if (!isNewPasswordValid) {
      setError("Vui lòng đáp ứng đầy đủ các tiêu chuẩn mật khẩu bảo mật.");
      shake();
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await authApi.completeInitialPassword({
        passwordSetupToken,
        newPassword,
        confirmNewPassword
      });

      // Successful initial password completion
      setPasswordSetupToken(null);
      setNewPassword("");
      setConfirmNewPassword("");
      setSuccessNotice("Đổi mật khẩu thành công! Vui lòng nhập mật khẩu mới để đăng nhập.");
      setMode("login");
    } catch (err: any) {
      console.error("Complete initial password failed:", err);
      const apiMessage = err.message || err.response?.data?.message;
      if (err.response?.status === 400 && err.validationErrors?.PasswordSetupToken) {
        setError("Mã phiên đổi mật khẩu đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại để nhận mã mới.");
        setMode("login");
      } else {
        setError(apiMessage || "Không thể lưu mật khẩu mới. Vui lòng thử lại.");
      }
      shake();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div ref={containerRef} className="min-h-[100dvh] w-full bg-surface-base font-sans text-text-main selection:bg-brand-blue/20 relative flex items-center justify-center">
      
      {/* Decorative ambient background glows */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-[600px] h-[600px] bg-brand-blue/[0.04] rounded-full blur-3xl"></div>
        <div className="absolute top-1/3 right-0 w-[700px] h-[700px] bg-brand-orange/[0.025] rounded-full blur-3xl"></div>
      </div>

      {/* Centered Desktop Layout */}
      <div className="w-full max-w-[1440px] mx-auto flex flex-col md:flex-row items-stretch min-h-[100dvh] relative z-10">
        
        {/* Left Side: Editorial & Branding */}
        <div className="hidden md:flex w-full md:w-1/2 p-8 md:p-12 lg:p-16 xl:p-24 flex-col justify-between relative z-10">
          {/* Logo Brand */}
          <div className="reveal-item flex items-center gap-3 font-bold text-lg md:text-xl tracking-tight">
            <div className="w-9 h-9 md:w-10 md:h-10 flex items-center justify-center overflow-hidden shrink-0">
              <img src={logoIcon} alt="Mebieco" className="w-full h-full object-contain drop-shadow-sm" />
            </div>
            MEBIECO<span className="text-brand-blue font-medium">LOGS</span>
          </div>
          
          {/* Hero Typography */}
          <div className="-mt-12">
            <div className="reveal-item inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-blue/10 text-brand-blue text-xs font-semibold mb-6 tracking-wide uppercase">
              <ShieldCheck size={16} weight="bold" />
              <span>Cổng Giám Sát Thiết Bị</span>
            </div>
            <h1 className="reveal-item text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-semibold tracking-[-0.04em] leading-[1.05] mb-6 xl:mb-8 text-text-main">
              Intelligent <br />
              <span className="text-text-muted font-light">Telemetry.</span>
            </h1>
            <p className="reveal-item text-base lg:text-lg text-text-muted max-w-sm lg:max-w-md xl:max-w-lg leading-relaxed font-light">
              Nền tảng kiểm soát và giám sát hoạt động thiết bị IoT thời gian thực cho hạ tầng Mebieco. 
              Xác thực an toàn bằng mật khẩu định danh.
            </p>
          </div>
          
          {/* Footer note */}
          <div className="reveal-item text-xs lg:text-sm text-text-muted font-medium">
            &copy; {new Date().getFullYear()} Mebieco Infrastructure. Tất cả quyền được bảo lưu.
          </div>
        </div>

        {/* Right Side: Interactive Login Panel */}
        <div className="w-full md:w-1/2 p-4 sm:p-8 md:p-16 lg:p-20 flex items-center justify-center relative z-10">
          
          <div className="w-full max-w-[460px]">
            
            <div className="login-panel bg-surface-panel rounded-[2rem] p-6 sm:p-9 md:p-11 relative overflow-hidden shadow-volume-panel ring-1 ring-black/[0.04] w-full">
              
              {/* MODE 1: Standard Password Login */}
              {mode === "login" && (
                <div className="step-content">
                  {/* Mobile-only Header */}
                  <div className="flex md:hidden items-center gap-3 font-bold text-lg tracking-tight mb-6">
                    <div className="w-8 h-8 flex items-center justify-center overflow-hidden shrink-0">
                      <img src={logoIcon} alt="Mebieco" className="w-full h-full object-contain" />
                    </div>
                    MEBIECO<span className="text-brand-blue font-medium">LOGS</span>
                  </div>

                  <div className="mb-6">
                    <h2 className="text-2xl font-semibold tracking-[-0.02em] mb-1.5 text-text-main">
                      Đăng nhập hệ thống
                    </h2>
                    <p className="text-text-muted text-sm">
                      Nhập số điện thoại và mật khẩu tài khoản Mebieco
                    </p>
                  </div>

                  {/* Environment / Server Selector */}
                  <div className="mb-6">
                    <ServerSelector />
                  </div>

                  {/* Success notification banner (e.g., after initial password setup) */}
                  {successNotice && (
                    <div className="mb-5 flex items-start gap-2.5 p-3.5 bg-emerald-50 text-emerald-800 border border-emerald-200/80 rounded-xl text-xs sm:text-sm font-medium">
                      <CheckCircle size={18} weight="fill" className="text-emerald-600 mt-0.5 shrink-0" />
                      <span>{successNotice}</span>
                    </div>
                  )}

                  {/* Warning banner (Remaining attempts before lock) */}
                  {warning && (
                    <div className="mb-5 flex items-start gap-2.5 p-3.5 bg-amber-50 text-amber-900 border border-amber-200/80 rounded-xl text-xs sm:text-sm font-medium">
                      <WarningCircle size={18} weight="fill" className="text-amber-600 mt-0.5 shrink-0" />
                      <span>{warning}</span>
                    </div>
                  )}

                  {/* Error banner */}
                  {error && (
                    <div className="mb-5 flex items-start gap-2.5 p-3.5 bg-rose-50 text-rose-800 border border-rose-200/80 rounded-xl text-xs sm:text-sm font-medium">
                      <WarningCircle size={18} weight="fill" className="text-rose-600 mt-0.5 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <form onSubmit={handleLogin} className="flex flex-col gap-4.5">
                    {/* Phone Number Input */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="login-phone" className="text-xs font-semibold text-text-muted tracking-wide uppercase">
                        Số điện thoại
                      </label>
                      <input 
                        id="login-phone"
                        ref={phoneInputRef}
                        type="tel" 
                        inputMode="numeric"
                        autoComplete="username"
                        maxLength={12}
                        value={phone}
                        onChange={handlePhoneChange}
                        placeholder="09xx xxx xxx"
                        disabled={loading || isLocked}
                        className="w-full px-4 py-3 bg-[#FAFAFA] border border-transparent shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] ring-1 ring-inset ring-black/5 rounded-xl text-text-main text-base font-semibold tracking-wide placeholder:text-black/30 placeholder:font-normal focus:outline-none focus:bg-white focus:ring-2 focus:ring-brand-blue/30 focus:shadow-md transition-all duration-300 ease-out disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                    </div>

                    {/* Password Input */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="login-password" className="text-xs font-semibold text-text-muted tracking-wide uppercase">
                        Mật khẩu
                      </label>
                      <div className="relative flex items-center">
                        <input 
                          id="login-password"
                          ref={passwordInputRef}
                          type={showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            setError(null);
                            setWarning(null);
                          }}
                          placeholder="••••••••••••"
                          disabled={loading || isLocked}
                          className="w-full pl-4 pr-11 py-3 bg-[#FAFAFA] border border-transparent shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] ring-1 ring-inset ring-black/5 rounded-xl text-text-main text-base font-medium placeholder:text-black/30 focus:outline-none focus:bg-white focus:ring-2 focus:ring-brand-blue/30 focus:shadow-md transition-all duration-300 ease-out disabled:opacity-60 disabled:cursor-not-allowed"
                        />
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 p-1 text-black/40 hover:text-black/70 transition-colors focus:outline-none"
                          title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        >
                          {showPassword ? <EyeSlash size={19} weight="bold" /> : <Eye size={19} weight="bold" />}
                        </button>
                      </div>
                    </div>

                    {/* Remember Me Checkbox */}
                    <div className="flex items-center justify-between pt-1">
                      <label className="flex items-center gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          disabled={loading || isLocked}
                          className="w-4 h-4 rounded border-black/20 text-brand-blue focus:ring-brand-blue/30 transition-all cursor-pointer"
                        />
                        <span className="text-xs sm:text-sm text-text-muted font-medium hover:text-text-main transition-colors">
                          Ghi nhớ đăng nhập (30 ngày)
                        </span>
                      </label>
                    </div>

                    {/* Submit Button */}
                    <button
                      type="submit"
                      disabled={loading || isLocked || phone.replace(/\s+/g, "").length < 10 || !password}
                      className={`w-full bg-brand-blue hover:bg-brand-blue/90 text-white font-semibold py-3.5 px-4 rounded-xl shadow-volume-btn hover:shadow-volume-btn-hover active:shadow-volume-btn-active transition-all duration-300 flex items-center justify-center gap-2 group mt-3
                        ${(loading || isLocked || phone.replace(/\s+/g, "").length < 10 || !password) ? 'opacity-70 cursor-not-allowed' : ''}
                      `}
                    >
                      <span>{loading ? 'Đang xác thực...' : 'Đăng nhập'}</span>
                      {!loading && !isLocked && (
                        <ArrowRight size={18} weight="bold" className="group-hover:translate-x-1 transition-transform" />
                      )}
                    </button>
                  </form>
                </div>
              )}

              {/* MODE 2: Initial Password Setup (REQUIRE_CHANGE_PASSWORD) */}
              {mode === "initialPassword" && (
                <div className="step-content">
                  <button 
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setError(null);
                    }} 
                    className="flex items-center gap-1.5 text-xs font-semibold text-text-muted hover:text-brand-blue transition-colors mb-5 -ml-1 p-1 group"
                  >
                    <CaretLeft size={16} weight="bold" className="group-hover:-translate-x-0.5 transition-transform" /> 
                    <span>Quay lại đăng nhập</span>
                  </button>

                  <div className="mb-5">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold mb-2">
                      <Lock size={13} weight="bold" />
                      <span>Tài khoản mới tạo</span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] mb-1.5 text-text-main">
                      Đổi mật khẩu lần đầu
                    </h2>
                    <p className="text-text-muted text-xs sm:text-sm">
                      Tài khoản của bạn cần thiết lập mật khẩu cá nhân trước khi sử dụng.
                    </p>
                    <div className="mt-2 text-xs font-mono font-medium text-brand-orange">
                      Mã phiên có hiệu lực: {Math.floor(setupCountdown / 60)}:{(setupCountdown % 60).toString().padStart(2, '0')}
                    </div>
                  </div>

                  {error && (
                    <div className="mb-4 flex items-start gap-2 p-3 bg-rose-50 text-rose-800 border border-rose-200/80 rounded-xl text-xs font-medium">
                      <WarningCircle size={16} weight="fill" className="text-rose-600 mt-0.5 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <form onSubmit={handleCompleteInitialPassword} className="flex flex-col gap-4">
                    {/* New Password */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-text-muted tracking-wide uppercase">
                        Mật khẩu mới
                      </label>
                      <div className="relative flex items-center">
                        <input 
                          ref={newPasswordInputRef}
                          type={showNewPassword ? "text" : "password"}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => {
                            setNewPassword(e.target.value);
                            setError(null);
                          }}
                          placeholder="Mật khẩu bảo mật mới"
                          className="w-full pl-4 pr-11 py-2.5 bg-[#FAFAFA] ring-1 ring-inset ring-black/5 rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-brand-blue/30 transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-3 p-1 text-black/40 hover:text-black/70"
                        >
                          {showNewPassword ? <EyeSlash size={17} weight="bold" /> : <Eye size={17} weight="bold" />}
                        </button>
                      </div>
                    </div>

                    {/* Confirm New Password */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-text-muted tracking-wide uppercase">
                        Xác nhận mật khẩu mới
                      </label>
                      <div className="relative flex items-center">
                        <input 
                          type={showConfirmPassword ? "text" : "password"}
                          autoComplete="new-password"
                          value={confirmNewPassword}
                          onChange={(e) => {
                            setConfirmNewPassword(e.target.value);
                            setError(null);
                          }}
                          placeholder="Nhập lại chính xác mật khẩu mới"
                          className="w-full pl-4 pr-11 py-2.5 bg-[#FAFAFA] ring-1 ring-inset ring-black/5 rounded-xl text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-brand-blue/30 transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3 p-1 text-black/40 hover:text-black/70"
                        >
                          {showConfirmPassword ? <EyeSlash size={17} weight="bold" /> : <Eye size={17} weight="bold" />}
                        </button>
                      </div>
                    </div>

                    {/* Policy Requirements Checklist */}
                    <div className="p-3 bg-black/[0.02] rounded-xl border border-black/[0.04] text-[11px] flex flex-col gap-1.5">
                      <span className="font-semibold text-text-muted uppercase tracking-wider mb-0.5">Tiêu chuẩn mật khẩu:</span>
                      <div className={`flex items-center gap-1.5 ${passwordCriteria.length ? 'text-emerald-700 font-medium' : 'text-text-muted'}`}>
                        <CheckCircle size={14} weight={passwordCriteria.length ? "fill" : "regular"} />
                        <span>Từ 8 đến 72 ký tự</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${passwordCriteria.hasUpper && passwordCriteria.hasLower ? 'text-emerald-700 font-medium' : 'text-text-muted'}`}>
                        <CheckCircle size={14} weight={passwordCriteria.hasUpper && passwordCriteria.hasLower ? "fill" : "regular"} />
                        <span>Bao gồm chữ hoa (A-Z) và chữ thường (a-z)</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${passwordCriteria.hasNumber ? 'text-emerald-700 font-medium' : 'text-text-muted'}`}>
                        <CheckCircle size={14} weight={passwordCriteria.hasNumber ? "fill" : "regular"} />
                        <span>Bao gồm ít nhất một chữ số (0-9)</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${passwordCriteria.hasSpecial ? 'text-emerald-700 font-medium' : 'text-text-muted'}`}>
                        <CheckCircle size={14} weight={passwordCriteria.hasSpecial ? "fill" : "regular"} />
                        <span>Ít nhất 1 ký tự đặc biệt (!@#$%^&*...)</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${passwordCriteria.matchesConfirm ? 'text-emerald-700 font-medium' : 'text-text-muted'}`}>
                        <CheckCircle size={14} weight={passwordCriteria.matchesConfirm ? "fill" : "regular"} />
                        <span>Mật khẩu xác nhận trùng khớp</span>
                      </div>
                    </div>

                    {/* Submit */}
                    <button
                      type="submit"
                      disabled={loading || !isNewPasswordValid}
                      className={`w-full bg-brand-blue hover:bg-brand-blue/90 text-white font-semibold py-3 px-4 rounded-xl shadow-volume-btn transition-all duration-300 flex items-center justify-center gap-2 mt-2
                        ${(loading || !isNewPasswordValid) ? 'opacity-70 cursor-not-allowed' : ''}
                      `}
                    >
                      <span>{loading ? 'Đang lưu...' : 'Lưu mật khẩu & Đăng nhập'}</span>
                    </button>
                  </form>
                </div>
              )}

              {/* MODE 3: Legacy User Notice (REQUIRE_PASSWORD_SETUP) */}
              {mode === "passwordSetupNotice" && (
                <div className="step-content">
                  <button 
                    type="button"
                    onClick={() => setMode("login")} 
                    className="flex items-center gap-1.5 text-xs font-semibold text-text-muted hover:text-brand-blue transition-colors mb-5 -ml-1 p-1 group"
                  >
                    <CaretLeft size={16} weight="bold" className="group-hover:-translate-x-0.5 transition-transform" /> 
                    <span>Quay lại</span>
                  </button>

                  <div className="text-center py-4">
                    <div className="w-14 h-14 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Info size={32} weight="bold" />
                    </div>
                    <h2 className="text-xl font-semibold mb-2">Chưa thiết lập mật khẩu</h2>
                    <p className="text-text-muted text-sm leading-relaxed mb-6">
                      Tài khoản <strong>{phone}</strong> thuộc diện tài khoản kế thừa và chưa tạo mật khẩu bảo vệ trên hệ thống mới.
                    </p>
                    <div className="p-4 bg-black/[0.02] border border-black/5 rounded-xl text-left text-xs text-text-muted leading-relaxed mb-6">
                      Vui lòng liên hệ Quản trị viên hệ thống để nhận thư kích hoạt và thiết lập mật khẩu truy cập mới cho tài khoản của bạn.
                    </div>
                    <button
                      type="button"
                      onClick={() => setMode("login")}
                      className="w-full bg-black/5 hover:bg-black/10 text-text-main font-semibold py-3 px-4 rounded-xl transition-colors"
                    >
                      Quay lại trang đăng nhập
                    </button>
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>

      </div> {/* End Centered Layout */}
    </div>
  );
}
