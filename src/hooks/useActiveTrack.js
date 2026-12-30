import { useLayoutEffect, useRef } from 'react';

// Measure the selected control, including wrapped rows and variable-width translations.
export function useActiveTrack() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const track = ref.current;
    const active = track.querySelector('[aria-current], input:checked');
    const target = active?.closest('a, button, label');
    if (!target) {
      track.removeAttribute('data-tracked');
      return;
    }
    function measure() {
      const item = target.getBoundingClientRect();
      const box = track.getBoundingClientRect();
      if (!item.width) {
        track.removeAttribute('data-tracked');
        return;
      }
      const style = track.style;
      style.setProperty('--track-x', item.left - box.left - track.clientLeft + 'px');
      style.setProperty('--track-y', item.top - box.top - track.clientTop + 'px');
      style.setProperty('--track-w', item.width + 'px');
      style.setProperty('--track-h', item.height + 'px');
      track.dataset.tracked = '';
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    for (const child of track.children) observer.observe(child);
    return () => observer.disconnect();
  });
  return ref;
}
