"use client";

export function AudioControls() {
  return (
    <div className="bg-dark-pill rounded-full px-md py-sm flex items-center gap-md">
      {/* Animated wave bars */}
      <div className="flex items-center gap-0.5 h-5" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="w-[3px] rounded-full bg-white/80"
            style={{
              animation: `wave-bar 1.2s ease-in-out ${i * 0.15}s infinite alternate`,
            }}
          />
        ))}
      </div>

      {/* Label */}
      <span className="text-white/90 text-xs font-medium flex-1">
        AI Voice Synthesizer Active
      </span>

      {/* Pause button */}
      <button
        className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
        aria-label="Pause call"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <rect x="2" y="1" width="3.5" height="12" rx="1" fill="white" />
          <rect x="8.5" y="1" width="3.5" height="12" rx="1" fill="white" />
        </svg>
      </button>

      <style jsx>{`
        @keyframes wave-bar {
          0% {
            height: 6px;
          }
          100% {
            height: 18px;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          div[style*="wave-bar"] {
            animation: none !important;
            height: 10px !important;
          }
        }
      `}</style>
    </div>
  );
}
