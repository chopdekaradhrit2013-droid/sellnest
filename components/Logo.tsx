import React from "react";

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
}

export function Logo({ className = "", size = "md", showWordmark = true }: LogoProps) {
  const iconSizes = {
    sm: "w-8 h-8",
    md: "w-10 h-10",
    lg: "w-12 h-12",
  };

  const textSizes = {
    sm: "text-lg",
    md: "text-xl",
    lg: "text-2xl",
  };

  return (
    <div className={`flex items-center gap-2 font-sans ${className}`}>
      <img
        src="/sellnest-icon.png"
        alt="SellNest Logo"
        className={`${iconSizes[size]} object-contain shrink-0`}
      />

      {showWordmark && (
        <div className="flex items-baseline tracking-tight">
          <span className={`${textSizes[size]} font-extrabold text-[#4E2A96] tracking-tight`}>
            Sell
          </span>
          <span className={`${textSizes[size]} font-extrabold bg-gradient-to-r from-[#5B21B6] to-[#7C3AED] bg-clip-text text-transparent`}>
            Nest
          </span>
        </div>
      )}
    </div>
  );
}

