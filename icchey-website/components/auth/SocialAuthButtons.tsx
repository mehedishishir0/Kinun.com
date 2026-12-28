"use client";

interface SocialAuthButtonsProps {
  mode: "signin" | "signup";
  onClick: () => void;
}

export function SocialAuthButtons({ mode, onClick }: SocialAuthButtonsProps) {
  const prefix = mode === "signin" ? "Sign In" : "Sign Up";

  return (
    <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
      <button
        type="button"
        onClick={onClick}
        className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 border border-border-strong bg-surface px-3 text-[13px] font-semibold text-primary transition-colors duration-150 ease-out hover:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M21.8 12.23c0-.72-.06-1.42-.19-2.09H12v3.96h5.5a4.7 4.7 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.52Z"
          />
          <path
            fill="#34A853"
            d="M12 22c2.76 0 5.08-.91 6.77-2.47l-3.3-2.56c-.92.62-2.09.99-3.47.99-2.67 0-4.93-1.8-5.74-4.22H2.85v2.64A10 10 0 0 0 12 22Z"
          />
          <path
            fill="#FBBC05"
            d="M6.26 13.74a6 6 0 0 1 0-3.48V7.62H2.85a10 10 0 0 0 0 8.76l3.41-2.64Z"
          />
          <path
            fill="#EA4335"
            d="M12 6.04c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 2.98 14.76 2 12 2A10 10 0 0 0 2.85 7.62l3.41 2.64c.81-2.42 3.07-4.22 5.74-4.22Z"
          />
        </svg>
        <span>{prefix} with Google</span>
      </button>

      <button
        type="button"
        onClick={onClick}
        className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 border border-border-strong bg-surface px-3 text-[13px] font-semibold text-primary transition-colors duration-150 ease-out hover:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#1877F2"
            d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94Z"
          />
        </svg>
        <span>{prefix} with Facebook</span>
      </button>
    </div>
  );
}
