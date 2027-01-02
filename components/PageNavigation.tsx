import type { ReactNode } from "react";

const widths = {
  library: "max-w-4xl",
  reader: "max-w-3xl",
  account: "max-w-xl",
};

export default function PageNavigation({ children, contentWidth }: {
  children: ReactNode;
  contentWidth: keyof typeof widths;
}) {
  return <nav aria-label="Page navigation" className="sticky-navigation">
    <div className={`mx-auto flex w-full flex-wrap items-center gap-3 px-6 ${widths[contentWidth]}`}>
      {children}
    </div>
  </nav>;
}
