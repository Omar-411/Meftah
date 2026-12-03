"use client";

import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";

export interface DropdownOption {
  readonly value: string;
  readonly label: string;
  readonly disabled: boolean;
  readonly group?: string;
}

/** Above this many options the menu gets a filter field. */
const SEARCH_THRESHOLD = 10;

const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function textOf(node: ReactNode): string {
  return Children.toArray(node)
    .map((child) => (typeof child === "string" || typeof child === "number" ? String(child) : isValidElement<{ children?: ReactNode }>(child) ? textOf(child.props.children) : ""))
    .join("");
}

/** Reads the same <option>/<optgroup> children a native <select> takes, so call sites do not change. */
function parseOptions(children: ReactNode, group?: string): DropdownOption[] {
  const options: DropdownOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement<{ children?: ReactNode; label?: string; value?: string | number; disabled?: boolean }>(child)) return;
    if (child.type === Fragment) options.push(...parseOptions(child.props.children, group));
    else if (child.type === "optgroup") options.push(...parseOptions(child.props.children, child.props.label));
    else if (child.type === "option") {
      const label = textOf(child.props.children);
      options.push({ value: String(child.props.value ?? label), label, disabled: Boolean(child.props.disabled), group });
    }
  });
  return options;
}

export type DropdownDensity = "default" | "compact";

export interface DropdownProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "children" | "className" | "multiple" | "size"> {
  /** <option> and <optgroup> elements, exactly as for a native <select>. */
  children: ReactNode;
  /** Wrapper classes (width, margins). */
  className?: string;
  /** Replaces the default field look of the button: for triggers styled by their context (the home search sentence). */
  triggerClassName?: string;
  /** Extra classes on the default field look. */
  fieldClassName?: string;
  density?: DropdownDensity;
  /** Replaces the chevron. */
  icon?: ReactNode;
  /** Classes for the floating menu (e.g. a minimum width). */
  menuClassName?: string;
  /** Force (true) or hide (false) the filter field; by default it shows for long lists. */
  searchable?: boolean;
}

const fieldClass =
  "flex w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-left text-on-surface " +
  "shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] transition-all hover:border-action-line " +
  "focus-visible:border-action focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action/20 " +
  "aria-[invalid=true]:border-error aria-[invalid=true]:bg-error-container/30 disabled:cursor-not-allowed disabled:opacity-60";

const DENSITY: Record<DropdownDensity, string> = {
  default: "h-10 pl-space-md pr-2.5 font-body-md text-body-md",
  compact: "h-8 pl-2 pr-1 rounded-md font-label-sm text-label-sm",
};

/**
 * The app's dropdown: a button and a floating listbox (select-only combobox pattern) on top of a hidden native
 * <select>. The native select keeps the value, so form posts, `required`, `form.requestSubmit()` from onChange
 * and form resets all behave as before. The menu is a popover, so it sits above modals and is never clipped.
 */
export function Dropdown({
  children,
  className,
  triggerClassName,
  fieldClassName,
  density = "default",
  icon,
  menuClassName,
  searchable,
  id,
  disabled,
  value,
  defaultValue,
  onChange,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  title,
  ...nativeProps
}: DropdownProps) {
  const options = useMemo(() => parseOptions(children), [children]);
  const isControlled = value !== undefined;
  const [innerValue, setInnerValue] = useState(() => (defaultValue !== undefined ? String(defaultValue) : (options.find((option) => !option.disabled)?.value ?? "")));
  const current = isControlled ? String(value) : innerValue;
  const selected = options.find((option) => option.value === current);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeValue, setActiveValue] = useState<string | null>(null);

  const selectRef = useRef<HTMLSelectElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLSpanElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const wasOpenOnPointerDown = useRef(false);
  const typeahead = useRef({ text: "", timer: 0 });

  const baseId = useId();
  const listId = `${baseId}-list`;
  const optionId = (index: number) => `${baseId}-opt-${index}`;
  const withSearch = searchable ?? options.length > SEARCH_THRESHOLD;

  const visible = useMemo(() => {
    const needle = fold(query.trim());
    return needle ? options.filter((option) => fold(option.label).includes(needle)) : options;
  }, [options, query]);
  const enabled = visible.filter((option) => !option.disabled);
  const activeIndex = visible.findIndex((option) => option.value === activeValue);

  // Mirror what the browser actually selected (first enabled option, form reset, React's automatic reset after an action).
  const syncFromNative = useCallback(() => {
    if (!isControlled && selectRef.current) setInnerValue(selectRef.current.value);
  }, [isControlled]);
  useEffect(syncFromNative, [syncFromNative]);
  useEffect(() => {
    const form = selectRef.current?.form;
    if (!form) return;
    const onReset = () => requestAnimationFrame(syncFromNative);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [syncFromNative]);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const below = window.innerHeight - rect.bottom - gap - 8;
    const above = rect.top - gap - 8;
    const openUp = below < 240 && above > below;
    menu.style.minWidth = `${rect.width}px`;
    menu.style.setProperty("--dropdown-max-h", `${Math.max(140, Math.min(340, openUp ? above : below) - (withSearch ? 52 : 0))}px`);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - menu.offsetWidth - 8));
    menu.style.left = `${left}px`;
    menu.style.top = openUp ? "auto" : `${rect.bottom + gap}px`;
    menu.style.bottom = openUp ? `${window.innerHeight - rect.top + gap}px` : "auto";
    menu.dataset.side = openUp ? "top" : "bottom";
  }, [withSearch]);

  const show = () => {
    const menu = menuRef.current;
    if (!menu || disabled || menu.matches(":popover-open")) return;
    setQuery("");
    setActiveValue(selected && !selected.disabled ? selected.value : (options.find((option) => !option.disabled)?.value ?? null));
    menu.showPopover();
    place();
    if (withSearch) searchRef.current?.focus();
  };
  const hide = () => {
    const menu = menuRef.current;
    if (menu?.matches(":popover-open")) menu.hidePopover();
  };

  // Keep state in step with the popover (Échap and outside clicks close it natively) and follow the trigger while open.
  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const onToggle = (event: Event) => {
      const isOpen = (event as ToggleEvent).newState === "open";
      setOpen(isOpen);
      if (!isOpen && menu.contains(document.activeElement)) triggerRef.current?.focus();
    };
    menu.addEventListener("toggle", onToggle);
    return () => menu.removeEventListener("toggle", onToggle);
  }, []);
  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (open && activeIndex >= 0) document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: "nearest" });
    // optionId only depends on baseId, which never changes.
  }, [open, activeIndex]);

  const commit = (next: string) => {
    hide();
    triggerRef.current?.focus();
    const select = selectRef.current;
    if (!select || next === current) return;
    if (!isControlled) setInnerValue(next);
    // Change the real <select> and fire a real change event: React calls onChange with it as the target.
    select.value = next;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const move = (step: 1 | -1 | "first" | "last") => {
    if (enabled.length === 0) return;
    const position = enabled.findIndex((option) => option.value === activeValue);
    const nextPosition =
      step === "first" ? 0 : step === "last" ? enabled.length - 1 : position < 0 ? 0 : Math.min(enabled.length - 1, Math.max(0, position + step));
    setActiveValue(enabled[nextPosition]!.value);
  };

  const typeTo = (key: string) => {
    window.clearTimeout(typeahead.current.timer);
    typeahead.current.text += fold(key);
    typeahead.current.timer = window.setTimeout(() => (typeahead.current.text = ""), 600);
    const match = options.find((option) => !option.disabled && fold(option.label).startsWith(typeahead.current.text));
    if (!match) return;
    if (open) setActiveValue(match.value);
    else commit(match.value);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const fromSearch = event.target === searchRef.current;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        show();
      } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        typeTo(event.key);
      }
      return;
    }
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        move(1);
        break;
      case "ArrowUp":
        event.preventDefault();
        move(-1);
        break;
      case "Home":
      case "End":
        if (fromSearch) return;
        event.preventDefault();
        move(event.key === "Home" ? "first" : "last");
        break;
      case "Enter":
        event.preventDefault();
        if (activeValue !== null && enabled.some((option) => option.value === activeValue)) commit(activeValue);
        break;
      case " ":
        if (fromSearch) return;
        event.preventDefault();
        if (activeValue !== null) commit(activeValue);
        break;
      case "Tab":
        hide();
        if (fromSearch) {
          event.preventDefault();
          triggerRef.current?.focus();
        }
        break;
      default:
        if (!fromSearch && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) typeTo(event.key);
    }
  };

  const isPlaceholder = !selected || selected.disabled;
  const chevron = icon ?? (
    <Icon name="expand_more" className={cn("shrink-0 text-[20px] text-action transition-transform duration-200", density === "compact" && "text-[18px]", open && "rotate-180")} />
  );

  let lastGroup: string | undefined;

  return (
    <span className={cn(triggerClassName ? "relative inline-block align-middle" : "relative block min-w-0", className)}>
      <select
        ref={selectRef}
        tabIndex={-1}
        aria-hidden
        disabled={disabled}
        value={value}
        defaultValue={defaultValue}
        onChange={(event) => {
          if (!isControlled) setInnerValue(event.target.value);
          onChange?.(event);
        }}
        // Invisible but laid over the button, so a `required` warning from the browser points at the right place.
        className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        {...nativeProps}
      >
        {children}
      </select>

      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && !withSearch && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        title={title}
        disabled={disabled}
        onPointerDown={() => (wasOpenOnPointerDown.current = Boolean(menuRef.current?.matches(":popover-open")))}
        onClick={(event) => {
          // A pointer press on the open menu's button already closed it (light dismiss): do not reopen it.
          const wasOpen = wasOpenOnPointerDown.current;
          wasOpenOnPointerDown.current = false;
          if (event.detail > 0 && wasOpen) return hide();
          if (open) hide();
          else show();
        }}
        onKeyDown={onKeyDown}
        className={triggerClassName ?? cn(fieldClass, DENSITY[density], open && "border-action ring-2 ring-action/20", fieldClassName)}
      >
        <span className={cn("min-w-0 truncate", !triggerClassName && isPlaceholder && "text-outline")}>{selected?.label ?? " "}</span>
        {chevron}
      </button>

      <span
        ref={menuRef}
        popover="auto"
        onMouseDown={(event) => {
          // Keep focus where it is (button or filter field) while clicking in the menu.
          if (event.target !== searchRef.current) event.preventDefault();
        }}
        className={cn(
          "dropdown-menu m-0 overflow-hidden rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-0 text-left text-on-surface",
          "font-body-md text-[14px] font-normal not-italic leading-normal tracking-normal shadow-[0_18px_44px_-12px_rgba(11,31,58,0.35)]",
          "max-w-[min(380px,calc(100vw-16px))] [inset:auto]",
          menuClassName,
        )}
      >
        {withSearch && (
          <span className="flex items-center gap-2 border-b border-outline-variant/50 px-3 py-2">
            <Icon name="search" className="text-[18px] text-outline" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                const needle = fold(event.target.value.trim());
                setActiveValue(options.find((option) => !option.disabled && fold(option.label).includes(needle))?.value ?? null);
              }}
              onKeyDown={onKeyDown}
              placeholder="Rechercher…"
              aria-label="Filtrer les choix"
              aria-controls={listId}
              aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
              autoComplete="off"
              className="h-8 w-full min-w-0 bg-transparent text-[14px] text-on-surface placeholder:text-outline focus:outline-none"
            />
          </span>
        )}
        <span id={listId} role="listbox" aria-label={ariaLabel} className="block max-h-[var(--dropdown-max-h,320px)] overflow-y-auto overscroll-contain p-1.5">
          {visible.length === 0 && <span className="block px-3 py-3 text-center text-[13px] text-on-surface-variant">Aucun résultat</span>}
          {visible.map((option, index) => {
            const header = option.group !== lastGroup ? option.group : undefined;
            lastGroup = option.group;
            const isSelected = option.value === current;
            const isActive = option.value === activeValue;
            return (
              <Fragment key={`${option.group ?? ""}:${option.value}:${index}`}>
                {header && (
                  <span role="presentation" className="block px-2.5 pb-1 pt-2.5 font-label-sm text-[11px] font-semibold uppercase tracking-[0.08em] text-outline first:pt-1">
                    {header}
                  </span>
                )}
                <span
                  id={optionId(index)}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={option.disabled || undefined}
                  onPointerMove={() => !option.disabled && activeValue !== option.value && setActiveValue(option.value)}
                  onClick={() => !option.disabled && commit(option.value)}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 transition-colors",
                    option.disabled ? "cursor-default text-outline" : "cursor-pointer",
                    isActive && !option.disabled && "bg-action-soft",
                    isSelected && "font-semibold text-action",
                  )}
                >
                  <span className="min-w-0 truncate">{option.label}</span>
                  <Icon name="check" className={cn("shrink-0 text-[18px] text-action", !isSelected && "invisible")} />
                </span>
              </Fragment>
            );
          })}
        </span>
      </span>
    </span>
  );
}
