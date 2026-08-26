import { showToast } from "../components/ui/Toast";

export function useToast() {
  return {
    success: (msg: string, onClick?: () => void) => showToast(msg, "success", onClick),
    error: (msg: string, onClick?: () => void) => showToast(msg, "error", onClick),
    info: (msg: string, onClick?: () => void) => showToast(msg, "info", onClick),
  };
}
