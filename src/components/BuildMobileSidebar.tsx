import { Link } from "react-router-dom";
import { Home, FolderKanban, Users, Settings, X } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
}

const items = [
  { to: "/build", label: "Home", icon: Home },
  { to: "/build", label: "Projects", icon: FolderKanban },
  { to: "/community", label: "Community", icon: Users },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function BuildMobileSidebar({ open, onClose }: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 md:hidden">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      <aside className="absolute left-0 top-0 h-full w-72 bg-background border-r border-border p-4 flex flex-col gap-2">
        <button onClick={onClose} className="self-end p-2 rounded hover:bg-muted" aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
        {items.map(({ to, label, icon: Icon }) => (
          <Link
            key={label}
            to={to}
            onClick={onClose}
            className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted text-foreground"
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </Link>
        ))}
      </aside>
    </div>
  );
}