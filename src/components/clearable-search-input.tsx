"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Поле текстового поиска внутри GET-формы с кнопкой очистки «×».
 * При очистке сбрасывает значение и сразу отправляет родительскую форму.
 */
export function ClearableSearchInput({
  name = "q",
  defaultValue = "",
  placeholder = "Поиск…",
  className,
}: {
  name?: string;
  defaultValue?: string;
  placeholder?: string;
  className?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setValue(defaultValue);
  }, [defaultValue]);

  function clear() {
    setValue("");
    if (inputRef.current) {
      inputRef.current.value = "";
      inputRef.current.form?.requestSubmit();
      inputRef.current.focus();
    }
  }

  return (
    <div className={cn("relative", className)}>
      <Input
        ref={inputRef}
        name={name}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        className="pr-8"
      />
      {value.length > 0 ? (
        <button
          type="button"
          onClick={clear}
          aria-label="Очистить поиск"
          title="Очистить"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted hover:text-text"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}
