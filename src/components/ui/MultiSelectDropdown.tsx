import { CaretDown, Check } from "@phosphor-icons/react";
import { useState, useRef, useEffect } from "react";

export interface MultiSelectOption {
  value: string | number;
  label: string;
}

interface MultiSelectDropdownProps {
  label?: string;
  options: MultiSelectOption[];
  values: (string | number)[];
  onChange: (values: (string | number)[]) => void;
  placeholder?: string;
  className?: string;
  dropdownAlign?: "left" | "right";
}

export default function MultiSelectDropdown({ 
  label, 
  options, 
  values, 
  onChange, 
  placeholder = "-- Chọn --",
  className = "",
  dropdownAlign = "left"
}: MultiSelectDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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

  const toggleOption = (val: string | number) => {
    if (values.includes(val)) {
      onChange(values.filter(v => v !== val));
    } else {
      onChange([...values, val]);
    }
  };

  const displayText = values.length === 0 
    ? placeholder 
    : values.length === 1 
      ? options.find(o => o.value === values[0])?.label || placeholder
      : `Đã chọn (${values.length})`;

  return (
    <div ref={containerRef} className={`relative group ${className}`}>
      
      {/* Trigger Button */}
      <button 
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center w-full bg-surface-base border border-black/[0.04] rounded-xl px-4 py-2 transition-all duration-300 ease-out outline-none cursor-pointer
          ${isOpen ? 'ring-1 ring-brand-blue/30 bg-white shadow-sm' : 'hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)] hover:-translate-y-0.5'}
        `}
      >
        {label && <span className="text-sm font-semibold text-text-muted mr-2">{label}</span>}
        <span className={`text-sm font-bold truncate flex-1 text-left ${values.length === 0 ? 'text-text-muted' : 'text-text-main'}`}>
          {displayText}
        </span>
        <CaretDown size={12} weight="bold" className={`text-text-muted transition-transform duration-300 ml-3 shrink-0 ${isOpen ? 'rotate-180 text-brand-blue' : 'group-hover:text-text-main'}`} />
      </button>

      {/* Dropdown Menu */}
      <div 
        className={`absolute z-50 mt-2 min-w-[200px] w-max bg-white rounded-xl shadow-volume-panel ring-1 ring-black/[0.08] p-1.5 transition-all duration-200 origin-top
          ${dropdownAlign === 'right' ? 'right-0' : 'left-0'}
          ${isOpen ? 'opacity-100 scale-100 translate-y-0 visible' : 'opacity-0 scale-95 -translate-y-2 invisible pointer-events-none'}
        `}
      >
        <div className="max-h-60 overflow-y-auto overflow-x-hidden no-scrollbar flex flex-col gap-0.5">
          {options.map((opt) => {
            const isSelected = values.includes(opt.value);
            return (
              <button
                key={String(opt.value)}
                onClick={() => toggleOption(opt.value)}
                className={`group flex items-center justify-between w-full text-left px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 cursor-pointer
                  ${isSelected ? 'bg-brand-blue/10 text-brand-blue font-bold' : 'text-text-main hover:bg-black/5 hover:pl-4 hover:pr-2'}
                `}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <Check size={14} weight="bold" className="text-brand-blue shrink-0 ml-3" />}
              </button>
            );
          })}
          {options.length === 0 && (
            <div className="px-3 py-3 text-sm text-text-muted text-center italic">Không có dữ liệu</div>
          )}
        </div>
      </div>
      
    </div>
  );
}
