import React, { useState, useRef, useMemo, useEffect } from 'react';
import { MapPin, MagnifyingGlass, X, Check, Buildings } from '@phosphor-icons/react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

interface ZoneItem {
  value: string;
  label: string;
}

interface ZoneSelectionModalProps {
  isOpen: boolean;
  zones: ZoneItem[];
  selectedZone: string;
  onSelectZone: (zoneId: string) => void;
  onClose: () => void;
  isLoading?: boolean;
}

export const ZoneSelectionModal: React.FC<ZoneSelectionModalProps> = ({
  isOpen,
  zones,
  selectedZone,
  onSelectZone,
  onClose,
  isLoading = false
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useGSAP(() => {
    if (isOpen) {
      gsap.fromTo(
        '.zone-modal-backdrop',
        { opacity: 0 },
        { opacity: 1, duration: 0.3, ease: 'power2.out' }
      );
      gsap.fromTo(
        '.zone-modal-card',
        { scale: 0.92, opacity: 0, y: 20 },
        { scale: 1, opacity: 1, y: 0, duration: 0.4, ease: 'back.out(1.4)' }
      );
      setTimeout(() => searchInputRef.current?.focus(), 100);
    }
  }, { dependencies: [isOpen], scope: modalRef });

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
    }
  }, [isOpen]);

  const filteredZones = useMemo(() => {
    if (!searchQuery.trim()) return zones;
    const q = searchQuery.toLowerCase().trim();
    return zones.filter(z => z.label.toLowerCase().includes(q));
  }, [zones, searchQuery]);

  if (!isOpen) return null;

  return (
    <div ref={modalRef} className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="zone-modal-backdrop fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={selectedZone ? onClose : undefined}
      />

      {/* Modal Dialog (Soft Structuralism Double-Bezel Card) */}
      <div className="zone-modal-card relative z-10 w-full max-w-lg bg-surface-panel rounded-[2rem] shadow-volume-panel ring-1 ring-black/[0.08] p-6 lg:p-7 flex flex-col gap-5 overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-brand-blue/10 text-brand-blue flex items-center justify-center ring-1 ring-brand-blue/20 shrink-0 shadow-2xs">
              <MapPin size={26} weight="bold" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-text-main tracking-tight font-sans">
                Chọn Khu Vực Vận Hành
              </h2>
              <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
                Vui lòng chọn Khu Vực để tải danh sách Tủ điều khiển và Thiết Bị.
              </p>
            </div>
          </div>

          {selectedZone && (
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-xl text-slate-400 hover:text-text-main hover:bg-black/5 flex items-center justify-center transition-all active:scale-95 shrink-0"
              title="Đóng"
            >
              <X size={18} weight="bold" />
            </button>
          )}
        </div>

        {/* Search Input */}
        <div className="relative">
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            <MagnifyingGlass size={15} weight="bold" />
          </div>
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm nhanh tên khu vực..."
            className="w-full h-10 pl-9 pr-8 rounded-xl bg-surface-input shadow-input-inner ring-1 ring-black/5 text-xs font-semibold text-text-main placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-brand-blue/40 focus:bg-white transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X size={13} weight="bold" />
            </button>
          )}
        </div>

        {/* Zone Cards Grid */}
        <div className="max-h-72 overflow-y-auto no-scrollbar flex flex-col gap-2 p-0.5">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-center text-xs text-slate-400">
              <div className="w-6 h-6 border-2 border-brand-blue border-t-transparent rounded-full animate-spin" />
              <span>Đang tải danh sách khu vực...</span>
            </div>
          ) : filteredZones.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 italic">
              Không tìm thấy khu vực nào phù hợp
            </div>
          ) : (
            filteredZones.map((zone) => {
              const isSelected = selectedZone === zone.value;
              return (
                <button
                  key={zone.value}
                  type="button"
                  onClick={() => {
                    onSelectZone(zone.value);
                    onClose();
                  }}
                  className={`group flex items-center justify-between w-full text-left p-3.5 rounded-2xl transition-all duration-300 ease-spring cursor-pointer active:scale-98 ${
                    isSelected
                      ? 'bg-brand-blue text-white shadow-volume-btn ring-1 ring-white/20'
                      : 'bg-surface-base hover:bg-white hover:shadow-[0_4px_16px_rgba(0,0,0,0.04)] hover:-translate-y-0.5 ring-1 ring-black/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 pr-2">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-brand-blue shadow-2xs ring-1 ring-black/[0.04]'
                      }`}
                    >
                      <Buildings size={18} weight="bold" />
                    </div>
                    <div className="min-w-0">
                      <p className={`text-sm font-bold truncate ${isSelected ? 'text-white' : 'text-text-main'}`}>
                        {zone.label}
                      </p>
                      <p className={`text-[11px] mt-0.5 truncate ${isSelected ? 'text-white/80' : 'text-slate-400'}`}>
                        Nhấn để chọn và tải thiết bị
                      </p>
                    </div>
                  </div>

                  {isSelected ? (
                    <div className="w-6 h-6 rounded-full bg-white text-brand-blue flex items-center justify-center shrink-0 shadow-xs">
                      <Check size={14} weight="bold" />
                    </div>
                  ) : (
                    <span className="text-xs font-bold text-brand-blue opacity-0 group-hover:opacity-100 transition-opacity pr-1">
                      Chọn →
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Footer Note */}
        <div className="pt-2 border-t border-black/[0.04] flex items-center justify-between text-[11px] text-text-muted">
          <span>💡 Bạn có thể đổi Khu Vực bất kỳ lúc nào trên thanh điều khiển.</span>
        </div>
      </div>
    </div>
  );
};
