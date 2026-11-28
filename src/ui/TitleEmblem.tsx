export function TitleEmblem() {
  return (
    <div className="flex items-center gap-4 select-none">
      <svg
        viewBox="0 0 64 64"
        className="w-14 h-14 md:w-16 md:h-16 shrink-0"
        aria-hidden="true"
      >
        <polygon
          points="32,4 60,54 4,54"
          fill="#14181a"
          stroke="#f59e0b"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <polygon
          points="32,12 52,48 12,48"
          fill="none"
          stroke="#76ff3a"
          strokeWidth="1.5"
          strokeOpacity="0.6"
        />
        <circle cx="32" cy="36" r="5" fill="#76ff3a" />
        <path d="M32 22 L27 31 L37 31 Z" fill="#f59e0b" />
        <path d="M20 43 L28 38 L25 46 Z" fill="#f59e0b" />
        <path d="M44 43 L36 38 L39 46 Z" fill="#f59e0b" />
      </svg>
      <div>
        <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-[#f4f7f5] leading-none">
          WASTELAND <span className="text-[#76ff3a]">ZERO</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#9ca8a3] mt-1.5 tracking-wide">
          Top-Down Reactor Fallout Roguelike
        </p>
      </div>
    </div>
  );
}
