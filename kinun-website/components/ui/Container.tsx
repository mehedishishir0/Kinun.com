import type { ReactNode } from "react";

interface ContainerProps {
  children: ReactNode;
  className?: string;
}

export function Container({ children, className }: ContainerProps) {
  return (
    <div
      className={
        className
          ? `mx-auto w-full max-w-[1460px] px-4 md:px-6 ${className}`
          : "mx-auto w-full max-w-[1460px] px-4 md:px-6"
      }
    >
      {children}
    </div>
  );
}
