import React from "react";

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
  icon?: React.ReactNode;
}

export function GlassCard({ children, className = "", title, icon }: GlassCardProps) {
  return (
    <div className={`glass-card p-5 md:p-8 rounded-[2rem] ${className}`}>
      {(title || icon) && (
        <h2 className="text-lg md:text-xl font-bold mb-4 md:mb-6 flex items-center gap-2">
          {icon && <span className="text-flash-primary">{icon}</span>}
          {title}
        </h2>
      )}
      {children}
    </div>
  );
}
