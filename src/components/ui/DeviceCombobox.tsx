import { useState, useRef, useEffect, useMemo } from 'react';
import { CaretDown, Check, MagnifyingGlass, X, Cpu } from '@phosphor-icons/react';

export interface DeviceOption {
  value: string; // GUID
  label: string; // Name (e.g. Máy Quạt Nước 1)
  serial?: string; // Serial / Code (e.g. DEV-01)
  zoneName?: string; // Zone or Hub name if any
  pondName?: string; // Pond / Ao name (e.g. Ao N08)
  isOnline?: boolean;
}

interface DeviceComboboxProps {
  label?: string;
  options: DeviceOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  className?: string;
  isLoading?: boolean;
  disabled?: boolean;
  dropdownAlign?: 'left' | 'right';
}

export default function DeviceCombobox({
  label,
  options,
  value,
  onChange,
  placeholder = 'Chọn Thiết Bị...',
  searchPlaceholder = 'Tìm theo tên, mã thiết bị...',
  className = '',
  isLoading = false,
  disabled = false,
  dropdownAlign = 'left'
}: DeviceComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find(opt => opt.value === value),
    [options, value]
  );

  // Close when click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Auto focus search input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    } else {
      setSearchQuery('');
    }
  }, [isOpen]);

  // Filter options by search query
  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase().trim();
    return options.filter(opt => {
      const matchLabel = opt.label.toLowerCase().includes(q);
      const matchSerial = (opt.serial || '').toLowerCase().includes(q);
      const matchZone = (opt.zoneName || '').toLowerCase().includes(q);
      const matchPond = (opt.pondName || '').toLowerCase().includes(q);
      const matchValue = opt.value.toLowerCase().includes(q);
      return matchLabel || matchSerial || matchZone || matchPond || matchValue;
    });
  }, [options, searchQuery]);

  return (
    <div ref={containerRef} className={`relative group ${className}`}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled || isLoading}
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center w-full bg-surface-base border border-black/[0.04] rounded-xl px-3.5 py-2 transition-all duration-300 ease-out outline-none cursor-pointer select-none ${
          isOpen
            ? 'ring-1 ring-brand-blue/30 bg-white shadow-sm'
            : 'hover:bg-white hover:shadow-[0_4px_12px_rgba(0,0,0,0.03)] hover:-translate-y-0.5'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        {label && (
          <span className="text-xs font-bold text-slate-500 mr-2 shrink-0 flex items-center gap-1">
            <Cpu size={13} weight="bold" className="text-brand-blue" />
            {label}
          </span>
        )}

        <div className="flex items-center gap-1.5 min-w-0 flex-1 text-left flex-wrap sm:flex-nowrap">
          {isLoading ? (
            <span className="text-xs text-text-muted italic animate-pulse">Đang tải...</span>
          ) : selectedOption ? (
            <>
              <span className="text-xs font-medium text-text-main truncate">
                {selectedOption.label}
              </span>
              {selectedOption.pondName && (
                <span className="text-[10px] font-sans font-medium px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60 shrink-0">
                  {selectedOption.pondName}
                </span>
              )}
              {selectedOption.serial && (
                <span className="text-[10px] font-mono font-medium px-1.5 py-0.5 bg-brand-blue/10 text-brand-blue rounded ring-1 ring-brand-blue/20 shrink-0">
                  {selectedOption.serial}
                </span>
              )}
            </>
          ) : (
            <span className="text-xs font-medium text-slate-400 truncate">{placeholder}</span>
          )}
        </div>

        <CaretDown
          size={12}
          weight="bold"
          className={`text-slate-400 transition-transform duration-300 ml-2 shrink-0 ${
            isOpen ? 'rotate-180 text-brand-blue' : 'group-hover:text-text-main'
          }`}
        />
      </button>

      {/* Searchable Dropdown Menu (Soft Structuralism Popover) */}
      <div
        className={`absolute z-[100] mt-1.5 min-w-[280px] sm:min-w-[360px] md:min-w-[420px] w-max max-w-lg bg-white rounded-xl shadow-volume-panel ring-1 ring-black/[0.08] p-1.5 transition-all duration-200 origin-top ${
          dropdownAlign === 'right' ? 'right-0' : 'left-0'
        } ${
          isOpen
            ? 'opacity-100 scale-100 translate-y-0 visible'
            : 'opacity-0 scale-95 -translate-y-2 invisible pointer-events-none'
        }`}
      >
        {/* Instant Search Input */}
        <div className="relative mb-1.5 px-1 pt-1">
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            <MagnifyingGlass size={13} weight="bold" />
          </div>
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full h-8 pl-8 pr-7 rounded-lg bg-surface-input shadow-input-inner ring-1 ring-black/5 text-xs font-medium text-text-main placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-brand-blue/30 focus:bg-white transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X size={12} weight="bold" />
            </button>
          )}
        </div>

        {/* Options List */}
        <div className="max-h-60 overflow-y-auto overflow-x-hidden no-scrollbar flex flex-col gap-0.5 px-1">
          {filteredOptions.length > 0 ? (
            filteredOptions.map(opt => {
              const isSelected = value === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={`group flex items-center justify-between w-full text-left px-3 py-2 text-xs rounded-xl transition-all duration-200 cursor-pointer ${
                    isSelected
                      ? 'bg-brand-blue/10 text-brand-blue font-medium ring-1 ring-brand-blue/20'
                      : 'text-text-main font-normal hover:bg-black/5 hover:pl-3.5 hover:pr-2.5'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 pr-2 flex-wrap">
                    <span className={`text-xs truncate ${isSelected ? 'font-semibold text-brand-blue' : 'font-medium text-text-main'}`}>
                      {opt.label}
                    </span>
                    {opt.pondName && (
                      <span className="text-[10px] font-sans font-medium px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60 shrink-0">
                        {opt.pondName}
                      </span>
                    )}
                    {opt.serial && (
                      <span
                        className={`text-[10px] font-mono font-medium px-1.5 py-0.5 rounded shrink-0 ${
                          isSelected
                            ? 'bg-brand-blue/20 text-brand-blue ring-1 ring-brand-blue/30'
                            : 'bg-black/[0.04] text-slate-600 ring-1 ring-black/[0.04]'
                        }`}
                      >
                        {opt.serial}
                      </span>
                    )}
                  </div>

                  {isSelected && (
                    <Check size={14} weight="bold" className="text-brand-blue shrink-0 ml-2" />
                  )}
                </button>
              );
            })
          ) : (
            <div className="py-4 text-center text-xs text-slate-400 italic">
              Không tìm thấy mục nào phù hợp
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
