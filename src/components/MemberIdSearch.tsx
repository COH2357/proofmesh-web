import { useRef } from 'react';

interface MemberIdSearchProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  tableId: string;
}

export function MemberIdSearch({ label, value, onChange, tableId }: MemberIdSearchProps) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className="row">
      <label className="row">
        {label}
        <input
          ref={input}
          type="search"
          placeholder="输入成员 ID"
          autoComplete="off"
          aria-controls={tableId}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <button
        type="button"
        aria-label={`清除筛选（${label}）`}
        disabled={value === ''}
        onClick={() => {
          onChange('');
          input.current?.focus();
        }}
      >
        清除
      </button>
    </div>
  );
}
