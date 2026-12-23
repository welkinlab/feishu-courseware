import type { AnchorHTMLAttributes, ReactNode } from "react";

export default function Link({
  href,
  children,
  prefetch,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  children: ReactNode;
  prefetch?: boolean;
}) {
  void prefetch;
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}
