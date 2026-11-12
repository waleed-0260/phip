export default function TopBar() {
  return (
    <div className="bg-green text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-2 text-center text-[11px] font-semibold tracking-wide sm:text-xs">
        <svg
          viewBox="0 0 24 16"
          aria-hidden="true"
          className="h-3.5 w-5 shrink-0"
        >
          <rect
            x="0.5"
            y="0.5"
            width="23"
            height="15"
            rx="1"
            fill="var(--green)"
            stroke="currentColor"
          />
          <rect x="0.5" y="0.5" width="6" height="15" fill="currentColor" />
          <path
            d="M16.6 4.1a4.4 4.4 0 1 0 0 7.8 5.2 5.2 0 0 1 0-7.8Z"
            fill="currentColor"
          />
          <circle cx="18.8" cy="6.1" r="0.8" fill="currentColor" />
        </svg>
        <span>Official platform of the Government of Pakistan</span>
      </div>
    </div>
  );
}
