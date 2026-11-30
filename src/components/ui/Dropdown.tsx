import { CaretDown, Check } from "@phosphor-icons/react";
import { useState, useRef, useEffect } from "react";

export interface DropdownOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface DropdownProps {
  label?: string;
  options: DropdownOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  dropdownAlign?: "left" | "right";
}

export default function Dropdown({ 
  label, 
  options, 
  value, 
  onChange, 
  placeholder = "-- Chọn --",
  className = "",
  dropdownAlign = "left"
}: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <div ref={containerRef} className={`relative group ${className}`}>
      
      {/* Trigger Button */}
      <button 
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        title={
          selectedOption
            ? (selectedOption.sublabel ? `${selectedOption.label} — ${selectedOption.sublabel}` : selectedOption.label)
            : undefined
        }
        className={`flex items-center w-full bg-surface-base border border-black/[0.04] rounded-xl px-4 py-2 transition-all duration-300 ease-out outline-none cursor-pointer
          ${isOpen ? 'ring-1 ring-brand-blue/30 bg-white shadow-sm' : 'hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)] hover:-translate-y-0.5'}
        `}
      >
        {label && <span className="text-xs font-bold text-slate-500 mr-2 shrink-0">{label}</span>}
        <span className={`text-xs font-semibold truncate flex-1 text-left ${!selectedOption ? 'text-slate-500' : 'text-text-main'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <CaretDown size={12} weight="bold" className={`text-slate-400 transition-transform duration-300 ml-2 shrink-0 ${isOpen ? 'rotate-180 text-brand-blue' : 'group-hover:text-text-main'}`} />
      </button>

      {/* Dropdown Menu */}
      <div 
        className={`absolute z-[100] mt-1.5 min-w-full w-max max-w-[320px] bg-white rounded-2xl shadow-[0_20px_40px_-12px_rgba(0,0,0,0.14),0_0_1px_1px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.08] p-1.5 transition-all duration-200 origin-top
          ${dropdownAlign === 'right' ? 'right-0' : 'left-0'}
          ${isOpen ? 'opacity-100 scale-100 translate-y-0 visible' : 'opacity-0 scale-95 -translate-y-2 invisible pointer-events-none'}
        `}
      >
        <div className="max-h-60 overflow-y-auto overflow-x-hidden no-scrollbar flex flex-col gap-0.5">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              title={opt.sublabel ? `${opt.label} — ${opt.sublabel}` : opt.label}
              onClick={() => {
                onChange(opt.value);
                setIsOpen(false);
              }}
              className={`group flex items-center justify-between w-full text-left px-3.5 py-2 text-sm font-medium rounded-xl transition-all duration-200 cursor-pointer
                ${value === opt.value ? 'bg-brand-blue/10 text-brand-blue font-bold' : 'text-text-main hover:bg-black/5 hover:text-brand-blue'}
              `}
            >
              <div className="flex flex-col min-w-0 flex-1">
                <span className="truncate leading-snug">{opt.label}</span>
                {opt.sublabel && (
                  <span
                    className={`text-[11px] font-mono truncate leading-tight mt-0.5 ${
                      value === opt.value ? 'text-brand-blue/70 font-medium' : 'text-slate-400 font-normal'
                    }`}
                  >
                    {opt.sublabel}
                  </span>
                )}
              </div>
              {value === opt.value && <Check size={14} weight="bold" className="text-brand-blue shrink-0 ml-3" />}
            </button>
          ))}
          {options.length === 0 && (
            <div className="px-3 py-3 text-sm text-text-muted text-center italic">Không có dữ liệu</div>
          )}
        </div>
      </div>
      
    </div>
  );
}
