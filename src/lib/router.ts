import { useEffect, useState } from "react";

export function useHashRoute(): [string, (path: string) => void] {
  const [path, setPath] = useState(() => window.location.hash.replace(/^#/, "") || "/");

  useEffect(() => {
    const onChange = () => {
      setPath(window.location.hash.replace(/^#/, "") || "/");
      window.scrollTo({ top: 0, behavior: "auto" });
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  const navigate = (next: string) => {
    if (window.location.hash.replace(/^#/, "") === next) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    window.location.hash = next;
  };

  return [path, navigate];
}

export function navigateTo(path: string): void {
  window.location.hash = path;
}
