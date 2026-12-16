import { useEffect, useId, useState } from "react";

import css from "./ExpandableText.module.css";

// Text cut to a few lines, with a button that shows all of it and hides it
// again. collapsedClassName sets the cut. Shown in full, with no button, until
// the page runs JavaScript.
const ExpandableText = ({
  children,
  className,
  collapsedClassName,
  moreLabel,
}) => {
  // null until mounted: open, and nothing to toggle
  const [isOpen, setIsOpen] = useState(null);
  useEffect(() => setIsOpen(false), []);
  const id = useId();

  return (
    <>
      <div
        id={id}
        className={`${className} ${isOpen === false ? collapsedClassName : ""}`}
      >
        {children}
      </div>
      {isOpen !== null && (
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
