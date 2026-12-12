"use client";

import { useEffect, useRef, useState } from "react";
import {
  isIncompleteThousandsDraft,
  parseTlAmountInput,
} from "@/lib/finance/tlAmountInput";

interface TlAmountInputProps {
  id?: string;
  name?: string;
  ariaLabel?: string;
  value: number;
  onChange: (valueTl: number) => void;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

function toDraft(valueTl: number): string {
  return valueTl > 0 ? String(valueTl) : "";
}

export function TlAmountInput(props: TlAmountInputProps) {
  const [draft, setDraft] = useState(() => toDraft(props.value));
  const focused = useRef(false);

  useEffect(() => {
    if (focused.current) return;
    setDraft(toDraft(props.value));
  }, [props.value]);

  return (
    <input
      id={props.id}
      name={props.name}
      aria-label={props.ariaLabel}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      enterKeyHint="done"
      maxLength={14}
      required={props.required}
      disabled={props.disabled}
      placeholder={props.placeholder}
      value={draft}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={() => {
        focused.current = false;
        if (isIncompleteThousandsDraft(draft)) return;
        const parsed = parseTlAmountInput(draft);
        if (parsed > 0) {
          props.onChange(parsed);
          setDraft(String(parsed));
        }
      }}
      onChange={(event) => {
        // Typing can start before hydration attaches onFocus.
        focused.current = true;
        const next = event.target.value.replace(/[^\d.,\s]/g, "");
        setDraft(next);
        // An unfinished "2.5" reports no amount, so a previous value is never
        // submitted while the field shows something else.
        props.onChange(
          isIncompleteThousandsDraft(next) ? 0 : parseTlAmountInput(next)
        );
      }}
      className={props.className}
    />
  );
}
