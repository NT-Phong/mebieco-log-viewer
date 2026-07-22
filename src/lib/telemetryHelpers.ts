export function translateTelemetryCode(code: number | null): { label: string, colorClass: string } {
  if (code === null) {
    return {
      label: 'LỖI PAYLOAD (NULL)',
      colorClass: 'bg-rose-50/80 text-rose-600 ring-1 ring-rose-200/60 shadow-2xs font-medium'
    };
  }

  switch (code) {
    case 300:
      return {
        label: 'TRẠNG THÁI ĐỊNH KỲ',
        colorClass: 'bg-emerald-50/80 text-emerald-600 ring-1 ring-emerald-200/60 shadow-2xs font-medium'
      };
    case 301:
      return {
        label: 'TRẠNG THÁI CẢM BIẾN',
        colorClass: 'bg-emerald-50/80 text-emerald-600 ring-1 ring-emerald-200/60 shadow-2xs font-medium'
      };
    case 101:
      return {
        label: 'LỆNH BẬT/TẮT',
        colorClass: 'bg-amber-50/80 text-amber-600 ring-1 ring-amber-200/60 shadow-2xs font-medium'
      };
    case 102:
      return {
        label: 'TẠO LỊCH TRÌNH',
        colorClass: 'bg-cyan-50/80 text-cyan-600 ring-1 ring-cyan-200/60 shadow-2xs font-medium'
      };
    case 103:
      return {
        label: 'SỬA LỊCH TRÌNH',
        colorClass: 'bg-cyan-50/80 text-cyan-600 ring-1 ring-cyan-200/60 shadow-2xs font-medium'
      };
    case 104:
      return {
        label: 'XÓA LỊCH TRÌNH',
        colorClass: 'bg-rose-50/80 text-rose-600 ring-1 ring-rose-200/60 shadow-2xs font-medium'
      };
    case 105:
      return {
        label: 'LƯU & CHẠY LỊCH',
        colorClass: 'bg-teal-50/80 text-teal-600 ring-1 ring-teal-200/60 shadow-2xs font-medium'
      };
    case 111:
      return {
        label: 'TẠM DỪNG LỊCH',
        colorClass: 'bg-orange-50/80 text-orange-600 ring-1 ring-orange-200/60 shadow-2xs font-medium'
      };
    case 112:
      return {
        label: 'TIẾP TỤC LỊCH',
        colorClass: 'bg-emerald-50/80 text-emerald-600 ring-1 ring-emerald-200/60 shadow-2xs font-medium'
      };
    case 114:
      return {
        label: 'PHẢN HỒI LỆNH (AIRBLOWER)',
        colorClass: 'bg-sky-50/80 text-sky-600 ring-1 ring-sky-200/60 shadow-2xs font-medium'
      };
    case 115:
      return {
        label: 'PHẢN HỒI LỆNH (FEEDER)',
        colorClass: 'bg-sky-50/80 text-sky-600 ring-1 ring-sky-200/60 shadow-2xs font-medium'
      };
    case 501:
      return {
        label: 'CẬP NHẬT OTA',
        colorClass: 'bg-indigo-50/80 text-indigo-600 ring-1 ring-indigo-200/60 shadow-2xs font-medium'
      };
    case 502:
      return {
        label: 'KIỂM TRA PHIÊN BẢN',
        colorClass: 'bg-indigo-50/80 text-indigo-600 ring-1 ring-indigo-200/60 shadow-2xs font-medium'
      };
    case 999:
      return {
        label: 'CODE 999',
        colorClass: 'bg-fuchsia-50/80 text-fuchsia-600 ring-1 ring-fuchsia-200/60 shadow-2xs font-medium'
      };
    default:
      return {
        label: 'KHÔNG XÁC ĐỊNH',
        colorClass: 'bg-slate-50/80 text-slate-500 ring-1 ring-slate-200/60 shadow-2xs font-medium'
      };
  }
}
