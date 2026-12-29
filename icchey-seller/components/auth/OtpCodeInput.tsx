"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";

interface OtpCodeInputProps {
  value: string[];
  onChange: (next: string[]) => void;
  length?: number;
  onClearError?: () => void;
}

export function OtpCodeInput({
  value,
  onChange,
  length = 6,
  onClearError,
}: OtpCodeInputProps) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleChange = (index: number, rawValue: string) => {
    const digit = rawValue.replace(/[^\d]/g, "").slice(-1);
    const next = [...value];
    next[index] = digit;
    onChange(next);
    onClearError?.();
    if (digit && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (
    index: number,
    event: KeyboardEvent<HTMLInputElement>
  ) => {
    if (event.key === "Backspace" && !value[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData
      .getData("text")
      .replace(/[^\d]/g, "")
      .slice(0, length);
    if (!pasted) return;
    event.preventDefault();
    const next = Array(length).fill("");
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    onChange(next);
    onClearError?.();
    const focusIndex = Math.min(pasted.length, length - 1);
    inputRefs.current[focusIndex]?.focus();
  };

  return (
    <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
      {value.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={1}
          value={digit}
          aria-label={`OTP digit ${index + 1}`}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={index === 0 ? handlePaste : undefined}
          className="h-12 w-full rounded-lg border border-border-strong bg-surface text-center text-[18px] font-semibold text-primary tabular-nums transition-colors duration-150 ease-out focus:border-primary focus:outline-none sm:h-13"
        />
      ))}
    </div>
  );
}
