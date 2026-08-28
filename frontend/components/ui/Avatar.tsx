import { ReactNode } from "react";
import Image from "next/image";
import { User as UserIcon } from "lucide-react";
import { cn } from "@/lib/utils/utils";

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  sizeClassName?: string;
  iconSizeClassName?: string;
  className?: string;
  children?: ReactNode;
}

// A picture that never loaded through a real upload flow can still leak into
// this field as the literal string "string" (a leftover Swagger/seed placeholder).
function hasValidPicture(src?: string | null): src is string {
  return !!src && src !== "string";
}

export function Avatar({ src, name, sizeClassName = "w-8 h-8", iconSizeClassName = "w-1/2 h-1/2", className, children }: AvatarProps) {
  return (
    <div
      className={cn(
        "relative shrink-0 rounded-full overflow-hidden border border-white/10 flex items-center justify-center bg-gradient-to-br from-flash-primary/30 to-flash-accent/30 text-flash-primary",
        sizeClassName,
        className
      )}
    >
      {hasValidPicture(src) ? (
        <Image src={src} alt={name ?? "Avatar"} fill sizes="128px" className="object-cover" />
      ) : (
        <UserIcon className={iconSizeClassName} />
      )}
      {children}
    </div>
  );
}
