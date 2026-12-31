"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Strip commas/currency symbols and normalize a raw decimal string
 * suitable for numeric parsing (e.g. "1,500,000.50" -> "1500000.50").
 */
export function sanitizeCurrencyRaw(
  input: string,
  allowDecimals = true,
  maxDecimals = 2
): string {
  const cleaned = input.replace(allowDecimals ? /[^0-9.]/g : /[^0-9]/g, "");
  if (!cleaned) return "";

  if (!allowDecimals) {
    return cleaned.replace(/^0+(?=\d)/, "");
  }

  const dotIndex = cleaned.indexOf(".");
  if (dotIndex === -1) {
    return cleaned.replace(/^0+(?=\d)/, "");
  }

  const rawInt = cleaned.slice(0, dotIndex).replace(/^0+(?=\d)/, "");
  const intPart = rawInt === "" ? "0" : rawInt;
  const decPart = cleaned
    .slice(dotIndex + 1)
    .replace(/\./g, "")
    .slice(0, Math.max(0, maxDecimals));

  return `${intPart}.${decPart}`;
}

/**
 * Format a raw numeric string with comma thousand separators while preserving
 * trailing decimal points and fractional digits as the user types.
 */
export function formatCurrencyDisplay(
  raw: string,
  allowDecimals = true,
  maxDecimals = 2
): string {
  const sanitized = sanitizeCurrencyRaw(raw, allowDecimals, maxDecimals);
  if (!sanitized) return "";

  const dotIndex = sanitized.indexOf(".");
  if (dotIndex === -1) {
    return sanitized.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  const intPart = sanitized.slice(0, dotIndex);
  const decPart = sanitized.slice(dotIndex + 1);
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  return `${formattedInt}.${decPart}`;
}

export interface CurrencyInputProps
  extends Omit<
    React.ComponentProps<typeof Input>,
    "type" | "value" | "onChange" | "inputMode" | "prefix"
  > {
  value: string | number;
  onValueChange: (rawValue: string) => void;
  allowDecimals?: boolean;
  maxDecimals?: number;
  prefix?: string | null;
  wrapperClassName?: string;
}

export function CurrencyInput({
  value,
  onValueChange,
  allowDecimals = true,
  maxDecimals = 2,
  prefix = "₦",
  className,
  wrapperClassName,
  onKeyDown,
  ...props
}: CurrencyInputProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const pendingDigitIndexRef = React.useRef<number | null>(null);

  const rawString = value === undefined || value === null ? "" : String(value);
  const displayValue = formatCurrencyDisplay(
    rawString,
    allowDecimals,
    maxDecimals
  );

  React.useLayoutEffect(() => {
    const targetDigits = pendingDigitIndexRef.current;
    if (targetDigits === null) return;
    pendingDigitIndexRef.current = null;

    const el = inputRef.current;
    if (!el) return;

    let seen = 0;
    let cursorPos = displayValue.length;
    for (let i = 0; i < displayValue.length; i++) {
      if (seen >= targetDigits) {
        cursorPos = i;
        break;
      }
      if (/[0-9.]/.test(displayValue[i])) {
        seen++;
      }
    }
    if (seen >= targetDigits && targetDigits === 0) {
      cursorPos = 0;
    }

    try {
      el.setSelectionRange(cursorPos, cursorPos);
    } catch {
      // Ignore selection errors on unsupported input states
    }
  }, [displayValue]);

  const countNumericCharsBefore = (str: string, pos: number): number => {
    let count = 0;
    for (let i = 0; i < Math.min(pos, str.length); i++) {
      if (/[0-9.]/.test(str[i])) {
        count++;
      }
    }
    return count;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextText = e.target.value;
    const caret = e.target.selectionStart ?? nextText.length;
    pendingDigitIndexRef.current = countNumericCharsBefore(nextText, caret);

    const nextRaw = sanitizeCurrencyRaw(nextText, allowDecimals, maxDecimals);
    onValueChange(nextRaw);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      e.key === "Backspace" &&
      inputRef.current &&
      inputRef.current.selectionStart !== null &&
      inputRef.current.selectionStart === inputRef.current.selectionEnd
    ) {
      const pos = inputRef.current.selectionStart;
      if (pos > 0 && displayValue[pos - 1] === ",") {
        // Skip backwards over the formatting comma so Backspace deletes the digit before it
        inputRef.current.setSelectionRange(pos - 1, pos - 1);
      }
    }
    onKeyDown?.(e);
  };

  const inputEl = (
    <Input
      ref={inputRef}
      type="text"
      inputMode={allowDecimals ? "decimal" : "numeric"}
      autoComplete="off"
      value={displayValue}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      className={cn(
        "font-mono tabular-nums",
        prefix ? "pl-8" : "",
        className
      )}
      {...props}
    />
  );

  if (!prefix) {
    return inputEl;
  }

  return (
    <div className={cn("relative", wrapperClassName)}>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground"
      >
        {prefix}
      </span>
      {inputEl}
    </div>
  );
}
