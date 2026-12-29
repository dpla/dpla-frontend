import { useEffect, useId, useRef, useState } from "react";

import css from "./ExpandableText.module.css";

// Text cut to a few lines, with a button that shows all of it and hides it
// again. collapsedClassName sets the cut. Shown in full, with no button, until
// the page runs JavaScript, and with no button when the whole text fits
// within the cut at the current width.
const ExpandableText = ({
  children,
  id: suppliedId,
  className,
  collapsedClassName,
  moreLabel,
}) => {
  // Leave the full text visible until the browser attaches the element.
  const [element, setElement] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const generatedId = useId();
  const id = suppliedId ?? generatedId;
  const toggleRef = useRef(null);

  // Only a collapsed box can be measured; while open, the last answer stands
  // (the observer's first callback, on observe, takes the first reading)
  useEffect(() => {
    if (!element || isOpen) return undefined;
    const observer = new ResizeObserver(() =>
      // Font metrics can add one pixel even when every line fits.
      setOverflows(element.scrollHeight > element.clientHeight + 1),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, isOpen]);

  // Expansion or collapse can move the focused link or button off screen.
  useEffect(() => {
    const focused = document.activeElement;
    if (
      focused?.matches(":focus-visible") &&
      (element?.contains(focused) || focused === toggleRef.current)
    ) {
      focused.scrollIntoView({ block: "nearest" });
    }
  }, [element, isOpen]);

  return (
    <>
      <div
        id={id}
        ref={setElement}
        onFocus={() => {
          // A link below the cut is still in the tab order.
          if (overflows) setIsOpen(true);
        }}
        className={`${className} ${element && !isOpen ? collapsedClassName : ""}`}
      >
        {children}
      </div>
      {(isOpen || overflows) && (
        <button
          ref={toggleRef}
          type="button"
          className={css.toggle}
          aria-controls={id}
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
        >
          {isOpen ? "Show less" : moreLabel}
        </button>
      )}
    </>
  );
};

export default ExpandableText;
