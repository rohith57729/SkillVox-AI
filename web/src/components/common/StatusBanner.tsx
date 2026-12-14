import { AlertCircle, CheckCircle2, Info, AlertTriangle } from "lucide-react";

interface StatusBannerProps {
  variant: "info" | "success" | "warning" | "error";
  title?: string;
  message: string;
}

const STYLES = {
  info: {
    box: "bg-sky-50 border-sky-200 text-sky-900",
    Icon: Info,
  },
  success: {
    box: "bg-emerald-50 border-emerald-200 text-emerald-900",
    Icon: CheckCircle2,
  },
  warning: {
    box: "bg-amber-50 border-amber-200 text-amber-900",
    Icon: AlertTriangle,
  },
  error: {
    box: "bg-rose-50 border-rose-200 text-rose-900",
    Icon: AlertCircle,
  },
} as const;

export function StatusBanner({ variant, title, message }: StatusBannerProps) {
  const { box, Icon } = STYLES[variant];
  return (
    <div className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${box}`}>
      <Icon className="h-5 w-5 shrink-0 mt-0.5" />
      <div>
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <p className="leading-relaxed">{message}</p>
      </div>
    </div>
  );
}
