import { useId, useLayoutEffect, useRef, useState } from 'react';

// The trigger stays in normal flow. Only its shell grows, so nearby controls never move.
export default function MorphPicker({ name, label, value, options, onSelect, children }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(null);
  const root = useRef(null);
  const trigger = useRef(null);
  const list = useRef(null);
  const id = useId();

  function close() {
    setOpen(false);
    trigger.current.focus({ preventScroll: true });
  }

  function select(id) {
    onSelect(id);
    if (value === id || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      close();
    } else {
      setPending(id);
    }
  }

  // Let the moving circle arrive before collapsing. Cancel on dismissal or another choice.
  useLayoutEffect(() => {
    if (!open) {
      setPending(null);
      return;
    }
    if (!pending) return;
    const timer = window.setTimeout(close, 460);
    return () => window.clearTimeout(timer);
  }, [open, pending]);

  useLayoutEffect(() => {
    if (!open) return;
    const element = root.current;
    const viewport = window.visualViewport;
    function place() {
      const rect = trigger.current.getBoundingClientRect();
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? window.innerHeight);
      const nav = document.querySelector('.bottom-nav')?.getBoundingClientRect();
      const below = Math.min(bottom, nav?.height ? nav.top : bottom) - rect.bottom;
      const above = rect.top - top;
      const up = below < list.current.scrollHeight + 8 && above > below;
      element.dataset.direction = up ? 'up' : 'down';
      element.style.setProperty('--room', Math.min(list.current.scrollHeight, Math.max(0, (up ? above : below) - 8)) + 'px');
    }
    function dismiss(event) {
      if (!element.contains(event.target)) setOpen(false);
    }
    place();
    const selected = list.current.querySelector('[aria-selected="true"]');
    selected?.focus({ preventScroll: true });
    if (selected) list.current.scrollTop = selected.offsetTop - list.current.clientHeight / 2;
    document.addEventListener('pointerdown', dismiss);
    window.addEventListener('resize', place);
    viewport?.addEventListener('resize', place);
    viewport?.addEventListener('scroll', place);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('resize', place);
      viewport?.removeEventListener('resize', place);
      viewport?.removeEventListener('scroll', place);
    };
  }, [open]);

  function handleKey(event) {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      close();
      return;
    }
    const items = Array.from(list.current.children);
    const index = items.indexOf(event.target);
    const next = {
      ArrowDown: index + 1, ArrowRight: index + 1,
      ArrowUp: index - 1, ArrowLeft: index - 1,
      Home: 0, End: items.length - 1,
    }[event.key];
    if (typeof next !== 'number') return;
    event.preventDefault();
    if (!open) setOpen(true);
    else items[(next + items.length) % items.length].focus();
  }

  return (
    <div ref={root} className={`morph-picker ${name}`} data-open={open} onKeyDown={handleKey}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}>
      <div className="morph-picker__shell">
        <button type="button" className={`morph-picker__trigger ${name}__button`} ref={trigger}
          aria-label={label} aria-description={options.find(option => option.id === value)?.label} aria-haspopup="listbox" aria-controls={id} aria-expanded={open}
          onClick={() => setOpen(!open)}>
          {children}
        </button>
        <div ref={list} id={id} className={`morph-picker__options ${name}__panel`}
          style={{ '--choice-index': options.findIndex(option => option.id === (pending ?? value)) }}
          role="listbox" aria-label={label} inert={!open} aria-hidden={!open}>
          {options.map(option => (
            <button type="button" role="option" key={option.id} tabIndex={-1}
              className={`morph-picker__choice ${name}__option`}
              aria-selected={value === option.id} aria-label={option.label} lang={option.lang}
              onClick={() => select(option.id)}>
              {option.content}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
