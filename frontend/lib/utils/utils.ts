import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Złoty standard do łączenia klas w Tailwind (szczególnie w komponentach reużywalnych)
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
