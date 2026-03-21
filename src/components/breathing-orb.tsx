"use client";

type OrbIntensity = "gentle" | "intense" | "still";

export function BreathingOrb({
  intensity = "gentle",
  size = 140,
}: {
  intensity?: OrbIntensity;
  size?: number;
}) {
  const animationClass = {
    gentle: "animate-breathe-gentle",
    intense: "animate-breathe-intense",
    still: "",
  }[intensity];

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size * 1.3, height: size * 1.3 }}
    >
      <div
        className={`rounded-full ${animationClass}`}
        style={{
          width: size,
          height: size,
          background:
            "radial-gradient(circle at 35% 35%, #FFFFFF 0%, #F0E6FF 25%, #DABCF7 60%, #B9C6FF 100%)",
          filter: intensity === "still" ? "blur(2px)" : "blur(4px)",
          boxShadow: "0 10px 40px rgba(200, 180, 255, 0.4)",
        }}
      />
      <style jsx>{`
        @keyframes breathe-gentle {
          0% { transform: scale(0.95); opacity: 0.8; filter: blur(4px); }
          100% { transform: scale(1.05); opacity: 1; filter: blur(8px); }
        }
        @keyframes breathe-intense {
          0% { transform: scale(0.9); opacity: 0.7; filter: blur(3px); }
          50% { transform: scale(1.1); opacity: 1; filter: blur(6px); }
          100% { transform: scale(0.9); opacity: 0.7; filter: blur(3px); }
        }
        .animate-breathe-gentle {
          animation: breathe-gentle 4s ease-in-out infinite alternate;
        }
        .animate-breathe-intense {
          animation: breathe-intense 2s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-breathe-gentle,
          .animate-breathe-intense {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}
