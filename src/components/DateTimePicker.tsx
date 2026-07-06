import React from 'react';
import Flatpickr from 'react-flatpickr';
import { Vietnamese } from 'flatpickr/dist/l10n/vn.js';
import { CalendarBlank } from '@phosphor-icons/react';

// Import CSS
import 'flatpickr/dist/themes/airbnb.css';

interface DateTimePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export const DateTimePicker: React.FC<DateTimePickerProps> = ({ 
  value, 
  onChange, 
  placeholder = "Chọn thời gian", 
  className 
}) => {
  return (
    <div className={`relative group flex items-center bg-transparent focus-within:bg-white transition-colors duration-300 w-full ${className || ''}`}>
      <Flatpickr
        value={value ? new Date(value) : ""}
        onClose={(dates) => {
          if (dates && dates.length > 0) {
            const date = dates[0];
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            const hours = String(date.getHours()).padStart(2, '0');
            const mins = String(date.getMinutes()).padStart(2, '0');
            onChange(`${year}-${month}-${day}T${hours}:${mins}`);
          } else {
            onChange('');
          }
        }}
        options={{
          enableTime: true,
          dateFormat: "d/m/Y H:i",
          locale: Vietnamese,
          time_24hr: true,
          disableMobile: true, // Use flatpickr UI on mobile too
          closeOnSelect: false, // Don't auto-close when picking a day, allow time picking
        }}
        placeholder={placeholder}
        className="bg-transparent text-[13px] font-bold text-text-main focus:outline-none w-full placeholder:text-text-muted/40 placeholder:font-medium cursor-pointer relative z-10"
      />
      <CalendarBlank 
        size={16} 
        weight="bold" 
        className="text-text-muted/50 absolute right-0 pointer-events-none group-focus-within:text-brand-blue transition-colors z-0" 
      />
    </div>
  );
};
