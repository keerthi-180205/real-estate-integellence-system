import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

interface Props {
  id: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  format?: (option: string) => string;
}

/** A dropdown you can type into, for long lists such as sectors and landmarks. */
export default function Combobox({ id, value, options, onChange, format = (option) => option }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();

  const needle = query.trim().toLowerCase();
  const matches = needle ? options.filter((option) => option.toLowerCase().includes(needle)) : options;

  useEffect(() => {
    // Scroll only the list itself, never the page.
    const box = list.current;
    const item = box?.children[active] as HTMLElement | undefined;
    if (!open || !box || !item) return;
    if (item.offsetTop < box.scrollTop) box.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = item.offsetTop + item.offsetHeight - box.clientHeight;
    }
  }, [open, active]);

  const show = () => {
    setQuery("");
    setActive(Math.max(options.indexOf(value), 0));
    setOpen(true);
  };

  const choose = (option: string) => {
    onChange(option);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return show();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => Math.min(Math.max(current + step, 0), matches.length - 1));
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (matches[active] !== undefined) choose(matches[active]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className={`relative ${open ? "z-30" : ""}`}>
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && matches.length ? `${listId}-${active}` : undefined}
        autoComplete="off"
        className="control cursor-pointer pr-9 focus:cursor-text"
        value={open ? query : format(value)}
        placeholder={open ? format(value) || "Type to search" : "Select…"}
        onFocus={show}
        onClick={() => !open && show()}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
      />
      <ChevronDown
        aria-hidden
        className={`text-muted pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 transition-transform duration-200 ${
          open ? "rotate-180" : ""
        }`}
      />

      {open && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          className="pop border-line shadow-lift absolute z-30 mt-1.5 max-h-60 w-full overflow-auto rounded-lg border bg-white p-1 text-sm"
        >
          {matches.map((option, index) => (
            <li
              key={option}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={option === value}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 ${
                index === active ? "bg-page text-navy" : ""
              } ${option === value ? "font-semibold" : ""}`}
              // Keep focus on the input so the blur handler does not close the list first.
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(option)}
            >
              {format(option)}
              {option === value && <Check className="text-gold size-4 shrink-0" aria-hidden />}
            </li>
          ))}
          {!matches.length && <li className="text-muted px-2.5 py-2">No matches</li>}
        </ul>
      )}
    </div>
  );
}
