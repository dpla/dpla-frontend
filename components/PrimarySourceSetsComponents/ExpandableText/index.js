import { useEffect, useId, useRef, useState } from "react";

import css from "./ExpandableText.module.css";

// Text cut to a few lines, with a button that shows all of it and hides it
// again. collapsedClassName sets the cut. Shown in full, with no button, until
// the page runs JavaScript, and with no button when the whole text fits
// within the cut at the current width.
const ExpandableText = ({
  children,
  className,
  collapsedClassName,
  moreLabel,
}) => {
  // null until mounted: open, and nothing to toggle
  const [isOpen, setIsOpen] = useState(null);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => setIsOpen(false), []);
  const id = useId();
  const ref = useRef(null);

  // Only a collapsed box can be measured; while open, the last answer stands
  // (the observer's first callback, on observe, takes the first reading)
  useEffect(() => {
    if (isOpen !== false) return undefined;
    const element = ref.current;
    const observer = new ResizeObserver(() =>
      setOverflows(element.scrollHeight > element.clientHeight),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [isOpen]);

  return (
    <>
      <div
        id={id}
        ref={ref}
        className={`${className} ${isOpen === false ? collapsedClassName : ""}`}
      >
        {children}
      </div>
      {isOpen !== null && (isOpen || overflows) && (
        <button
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
