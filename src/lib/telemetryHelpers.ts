export function translateTelemetryCode(code: number | null): { label: string, colorClass: string } {
  switch (code) {
    case 300:
      return { 
        label: 'TRẠNG THÁI ĐỊNH KỲ', 
        colorClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60 shadow-sm' 
      };
    case 101:
      return { 
        label: 'LỆNH BẬT/TẮT', 
        colorClass: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/60 shadow-sm' 
      };
    case 102:
      return { 
        label: 'TẠO LỊCH TRÌNH', 
        colorClass: 'bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200/60 shadow-sm' 
      };
    case 103:
      return { 
        label: 'SỬA LỊCH TRÌNH', 
        colorClass: 'bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200/60 shadow-sm' 
      };
    case 104:
      return { 
        label: 'XÓA LỊCH TRÌNH', 
        colorClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/60 shadow-sm' 
      };
    case 105:
      return { 
        label: 'LƯU & CHẠY LỊCH', 
        colorClass: 'bg-teal-50 text-teal-700 ring-1 ring-teal-200/60 shadow-sm' 
      };
    case 111:
      return { 
        label: 'TẠM DỪNG LỊCH', 
        colorClass: 'bg-orange-50 text-orange-700 ring-1 ring-orange-200/60 shadow-sm' 
      };
    case 112:
      return { 
        label: 'TIẾP TỤC LỊCH', 
        colorClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60 shadow-sm' 
      };
    case 501:
      return { 
        label: 'CẬP NHẬT OTA', 
        colorClass: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/60 shadow-sm' 
      };
    case 502:
      return { 
        label: 'KIỂM TRA PHIÊN BẢN', 
        colorClass: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/60 shadow-sm' 
      };
    case 999:
      return { 
        label: 'THIẾT BỊ TỰ KHỞI ĐỘNG LẠI', 
        colorClass: 'bg-fuchsia-50 text-fuchsia-700 ring-1 ring-fuchsia-200/60 shadow-sm' 
      };
    default:
      return { 
        label: 'KHÔNG XÁC ĐỊNH', 
        colorClass: 'bg-slate-50 text-slate-600 ring-1 ring-slate-200/60 shadow-sm' 
      };
  }
}
