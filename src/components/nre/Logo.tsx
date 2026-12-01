import { cn } from "@/lib/utils";
import { useSiteContent } from "@/lib/site-content";

/** `slot` lets the owner replace the logo in Admin → Website content (header / footer). */
export function Logo({ variant = "full", className, slot }: { variant?: "full" | "mark"; className?: string; slot?: "header" | "footer" }) {
  const { media } = useSiteContent();
  if (slot) {
    const src = media(slot === "header" ? "header.logo" : "footer.logo");
    return <img src={src} alt="NR Enterprise OPC" className={cn("w-auto object-contain", className)} />;
  }
  return variant === "full"
    ? <img src="/assets/brand/nr-logo-full.png" alt="NR Enterprise OPC" className={cn("h-10 w-auto", className)} />
    : <img src="/assets/brand/nr-logo-mark.png" alt="NR Enterprise OPC" className={cn("h-10 w-10", className)} />;
}
