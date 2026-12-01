import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { FileText, Phone, X } from "lucide-react";
import { settingsQuery } from "@/lib/queries";
import { telHref, waHref } from "@/lib/contact";
import { useQuote } from "./QuoteDrawer";

function WhatsAppGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="currentColor">
      <path d="M16.04 3C9.4 3 4.02 8.37 4.02 15c0 2.12.55 4.18 1.6 6L4 28l7.17-1.88A12 12 0 0 0 16.04 27C22.67 27 28.05 21.63 28.05 15S22.67 3 16.04 3Zm0 21.98c-1.8 0-3.56-.49-5.1-1.4l-.37-.22-4.25 1.12 1.14-4.14-.24-.38A9.94 9.94 0 0 1 6.05 15c0-5.5 4.49-9.98 9.99-9.98S26.03 9.5 26.03 15s-4.48 9.98-9.99 9.98Zm5.47-7.47c-.3-.15-1.77-.87-2.04-.97-.28-.1-.48-.15-.68.15-.2.3-.78.97-.95 1.17-.18.2-.35.22-.65.07-.3-.15-1.27-.47-2.42-1.49-.9-.8-1.5-1.78-1.67-2.08-.18-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.38-.03-.53-.07-.15-.68-1.63-.93-2.24-.25-.58-.5-.5-.68-.51h-.58c-.2 0-.53.08-.8.38-.28.3-1.05 1.03-1.05 2.5s1.08 2.9 1.23 3.1c.15.2 2.1 3.2 5.08 4.49.71.3 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.77-.72 2.02-1.42.25-.7.25-1.3.18-1.42-.08-.12-.28-.2-.58-.35Z" />
    </svg>
  );
}

const TIP_KEY = "nre_wa_tip_closed";

export function ContactFloaters() {
  const { data: s } = useQuery(settingsQuery());
  const { openQuote } = useQuote();
  const wa = waHref(s?.whatsapp, "Hello NR Enterprise OPC, I'd like a quote.");
  const phone = s?.phones[0];
  const [tip, setTip] = useState(false);
  useEffect(() => {
    let closed = false;
    try { closed = sessionStorage.getItem(TIP_KEY) === "1"; } catch { /* storage unavailable */ }
    if (closed) return;
    const show = window.setTimeout(() => setTip(true), 5000);
    const hide = window.setTimeout(() => setTip(false), 16000);
    return () => { window.clearTimeout(show); window.clearTimeout(hide); };
  }, []);
  const closeTip = () => { setTip(false); try { sessionStorage.setItem(TIP_KEY, "1"); } catch { /* storage unavailable */ } };
  return (
    <>
      {wa && (
        <div className="wa-fab fixed bottom-[4.75rem] right-4 z-40 flex items-center gap-3 md:bottom-6 md:right-6">
          {tip && (
            <div className="wa-tip relative hidden max-w-[15rem] rounded-2xl rounded-br-sm bg-white px-4 py-3 pr-8 text-sm shadow-lift ring-1 ring-black/5 sm:block">
              <p className="font-semibold text-foreground">Need a quote?</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Chat with our team on WhatsApp. We reply fast.</p>
              <button type="button" onClick={closeTip} aria-label="Close" className="absolute right-2 top-2 rounded-full p-1 text-muted-foreground hover:bg-muted"><X className="size-3.5" /></button>
            </div>
          )}
          <div className="wa-fab-body relative">
            <span className="wa-ring absolute inset-0 rounded-full bg-[#25D366]" aria-hidden />
            <span className="wa-ring wa-ring-2 absolute inset-0 rounded-full bg-[#25D366]" aria-hidden />
            <a href={wa} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp" onClick={closeTip}
              className="group relative flex h-14 items-center overflow-hidden rounded-full bg-gradient-to-br from-[#2fe277] via-[#25D366] to-[#128C7E] text-white shadow-[0_10px_30px_-6px_rgba(18,140,126,.65)] ring-2 ring-white/70 transition-all duration-300 hover:shadow-[0_14px_36px_-6px_rgba(18,140,126,.8)] md:h-16">
              <span className="grid size-14 shrink-0 place-items-center md:size-16"><WhatsAppGlyph className="wa-icon size-8 drop-shadow md:size-9" /></span>
              <span className="max-w-0 overflow-hidden whitespace-nowrap text-sm font-semibold opacity-0 transition-all duration-300 group-hover:max-w-[9rem] group-hover:pr-5 group-hover:opacity-100 group-focus-visible:max-w-[9rem] group-focus-visible:pr-5 group-focus-visible:opacity-100">Chat with us</span>
              <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full" aria-hidden />
            </a>
            <span className="absolute right-0.5 top-0.5 size-3.5 rounded-full border-2 border-white bg-[#34e07f]" aria-hidden title="Online" />
          </div>
        </div>
      )}
      <nav aria-label="Quick contact" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 border-t bg-background md:hidden">
        {phone && <a href={telHref(phone)} className="flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium"><Phone className="size-5 text-secondary" />Call</a>}
        <button type="button" onClick={() => openQuote()} className="flex flex-col items-center gap-0.5 bg-primary py-2.5 text-xs font-semibold text-primary-foreground"><FileText className="size-5" />Quote</button>
      </nav>
    </>
  );
}
