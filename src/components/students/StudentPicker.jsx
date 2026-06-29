import React, { useState } from 'react';
import { ChevronsUpDown, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from '@/components/ui/command';

export default function StudentPicker({
  students = [],
  value,
  onChange,
  placeholder = '搜尋或選擇學生',
  className = '',
  maxVisible = 5,
}) {
  const [open, setOpen] = useState(false);

  const selected = students.find(s => s.id === value);
  const displayLabel = selected
    ? `${selected.name_zh}（${selected.class_name}班）`
    : placeholder;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={`w-full h-9 justify-between font-normal text-sm ${!value ? 'text-muted-foreground' : ''} ${className}`}
        >
          <span className="truncate">{displayLabel}</span>
          <ChevronsUpDown className="ml-auto h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[280px] p-0" align="start">
        <Command>
          <CommandInput placeholder="輸入姓名或學號..." />
          <CommandList>
            <CommandEmpty>找不到學生</CommandEmpty>
            <CommandGroup heading={`顯示前 ${maxVisible} 名`}>
              {students.slice(0, maxVisible).map(s => (
                <StudentOption
                  key={s.id}
                  student={s}
                  isSelected={value === s.id}
                  onSelect={() => { onChange(s.id); setOpen(false); }}
                />
              ))}
            </CommandGroup>
            {students.length > maxVisible && (
              <CommandGroup heading="更多學生">
                {students.slice(maxVisible).map(s => (
                  <StudentOption
                    key={s.id}
                    student={s}
                    isSelected={value === s.id}
                    onSelect={() => { onChange(s.id); setOpen(false); }}
                  />
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function StudentOption({ student, isSelected, onSelect }) {
  return (
    <CommandItem
      value={`${student.name_zh} ${student.name_en} ${student.student_id} ${student.class_name}`}
      onSelect={onSelect}
      className="flex items-center gap-2"
    >
      <img
        src={student.photo_url}
        alt={student.name_zh}
        className="w-6 h-6 rounded-full flex-shrink-0"
        onError={(e) => { e.target.onerror = null; e.target.src = '/placeholder-avatar.png'; }}
      />
      <span className="flex-1 truncate">{student.name_zh}</span>
      <span className="text-xs text-muted-foreground">{student.class_name}班</span>
      {isSelected && <Check className="w-3.5 h-3.5 text-primary flex-shrink-0" />}
    </CommandItem>
  );
}
