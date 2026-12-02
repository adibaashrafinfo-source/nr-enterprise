import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ImageIcon, Plus, RotateCcw, Trash2, Upload, Video } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LoadingSkeleton } from "@/components/nre/LoadingSkeleton";
import { Field, apiFieldErrors, useCatalogueAccess } from "@/components/catalogue/shared";
import { adminApi } from "@/lib/api";
import { DEFAULT_SLIDES, MEDIA_DEFAULTS, TEXT_DEFAULTS, parseSlides, type HeroSlide, type MediaKey } from "@/lib/site-content";
import type { CompanySettings } from "@/lib/types";

function useAdminSiteContent() {
  const { userId, role, ready, invalidate } = useCatalogueAccess();
  const q = useQuery({ queryKey: ["admin", userId, role, "site-content"], queryFn: adminApi.siteContent, enabled: ready });
  return { q, invalidate };
}

const MEDIA: { key: MediaKey; label: string; hint: string; kind: "image" | "video" }[] = [
  { key: "header.logo", label: "Header logo", hint: "Shown at the top of every page. PNG with white or transparent background works best.", kind: "image" },
  { key: "footer.logo", label: "Footer logo", hint: "Shown in the dark footer. A square or round logo looks best.", kind: "image" },
  { key: "hero.video", label: "Home hero background video", hint: "MP4 or WebM, up to 25 MB (keep it under 8 MB for fast loading). Plays muted on a loop.", kind: "video" },
  { key: "hero.poster", label: "Hero poster image", hint: "Shown while the video loads and on devices that save data.", kind: "image" },
  { key: "about.md_photo", label: "Managing Director photo", hint: "Shown on the About page. Portrait photo, 4:5 ratio looks best.", kind: "image" },
];

function MediaCard({ item, url, custom, onChanged }: { item: (typeof MEDIA)[number]; url: string; custom: boolean; onChanged: () => Promise<unknown> }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    const max = item.kind === "video" ? 25 : 5;
    if (file.size > max * 1024 * 1024) { toast.error(`File is too large (max ${max} MB).`); return; }
    setBusy(true);
    try { await adminApi.uploadSiteMedia(item.key, file); toast.success(`${item.label} updated.`); await onChanged(); } catch (e) { apiFieldErrors(e); } finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  const reset = async () => {
    if (!window.confirm(`Go back to the default ${item.label.toLowerCase()}?`)) return;
    setBusy(true);
    try { await adminApi.resetSiteMedia(item.key); toast.success("Default restored."); await onChanged(); } catch (e) { apiFieldErrors(e); } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-soft">
      <div className="grid h-40 place-items-center overflow-hidden rounded-xl border bg-muted/50">
        {item.kind === "video"
          ? <video key={url} src={url} muted loop playsInline autoPlay className="size-full object-cover" />
          : url ? <img src={url} alt="" className="size-full object-contain p-2" /> : <ImageIcon className="size-8 text-muted-foreground" />}
      </div>
      <div>
        <p className="flex items-center gap-2 font-semibold">{item.kind === "video" ? <Video className="size-4" /> : <ImageIcon className="size-4" />}{item.label}
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${custom ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground"}`}>{custom ? "Custom" : "Default"}</span></p>
        <p className="mt-1 text-xs text-muted-foreground">{item.hint}</p>
      </div>
      <input ref={input} type="file" hidden accept={item.kind === "video" ? "video/mp4,video/webm" : "image/png,image/jpeg,image/webp"} onChange={(e) => void pick(e.target.files?.[0])} />
      <div className="mt-auto flex gap-2">
        <Button size="sm" disabled={busy} onClick={() => input.current?.click()}><Upload className="size-4" /> {busy ? "Working…" : "Upload new"}</Button>
        {custom && <Button size="sm" variant="outline" disabled={busy} onClick={() => void reset()}><RotateCcw className="size-4" /> Use default</Button>}
      </div>
    </div>
  );
}

export function MediaPanel() {
  const { q, invalidate } = useAdminSiteContent();
  if (q.isLoading) return <LoadingSkeleton rows={4} />;
  const c = q.data ?? {};
  return (
    <div>
      <p className="mb-4 text-sm text-muted-foreground">Logos, hero video and photos. Changes go live on the website right after upload.</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {MEDIA.map((m) => <MediaCard key={m.key} item={m} url={c[m.key] || MEDIA_DEFAULTS[m.key]} custom={Boolean(c[m.key])} onChanged={invalidate} />)}
      </div>
    </div>
  );
}

export function HeroPanel() {
  const { q, invalidate } = useAdminSiteContent();
  const [slides, setSlides] = useState<HeroSlide[]>(DEFAULT_SLIDES);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (q.data) setSlides(parseSlides(q.data["hero.slides"])); }, [q.data]);
  if (q.isLoading) return <LoadingSkeleton rows={4} />;
  const set = (i: number, patch: Partial<HeroSlide>) => setSlides(slides.map((s, n) => (n === i ? { ...s, ...patch } : s)));
  const save = async (value: string) => {
    setSaving(true);
    try { await adminApi.saveSiteContent({ "hero.slides": value }); toast.success("Hero headlines saved."); await invalidate(); } catch (e) { apiFieldErrors(e); } finally { setSaving(false); }
  };
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">The home page hero rotates through these headlines every 3 seconds. The highlighted part is shown in yellow.</p>
      {slides.map((s, i) => (
        <div key={i} className="space-y-3 rounded-2xl border bg-card p-4 shadow-soft">
          <div className="flex items-center justify-between"><p className="font-semibold">Headline {i + 1}</p>
            {slides.length > 1 && <Button size="icon" variant="ghost" className="text-destructive" aria-label={`Remove headline ${i + 1}`} onClick={() => setSlides(slides.filter((_, n) => n !== i))}><Trash2 className="size-4" /></Button>}</div>
          <div className="grid gap-3 md:grid-cols-2">
            <Field id={`h-head-${i}`} label="Headline"><Input id={`h-head-${i}`} value={s.head} maxLength={90} onChange={(e) => set(i, { head: e.target.value })} /></Field>
            <Field id={`h-acc-${i}`} label="Highlighted part (yellow)"><Input id={`h-acc-${i}`} value={s.accent} maxLength={60} onChange={(e) => set(i, { accent: e.target.value })} /></Field>
          </div>
          <Field id={`h-sub-${i}`} label="Subheading"><Textarea id={`h-sub-${i}`} rows={2} value={s.sub} maxLength={200} onChange={(e) => set(i, { sub: e.target.value })} /></Field>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {slides.length < 6 && <Button variant="outline" onClick={() => setSlides([...slides, { head: "", accent: "", sub: "" }])}><Plus className="size-4" /> Add headline</Button>}
        <Button disabled={saving} onClick={() => void save(JSON.stringify(slides.filter((s) => s.head.trim() || s.accent.trim())))}>{saving ? "Saving…" : "Save headlines"}</Button>
        <Button variant="ghost" disabled={saving} onClick={() => { if (window.confirm("Restore the original 4 headlines?")) { setSlides(DEFAULT_SLIDES); void save(""); } }}><RotateCcw className="size-4" /> Restore defaults</Button>
      </div>
    </div>
  );
}

type TextField = { key: keyof typeof TEXT_DEFAULTS; label: string; hint?: string; long?: boolean; max: number };
const TEXT_GROUPS: { title: string; fields: TextField[] }[] = [
  { title: "Header", fields: [
    { key: "header.phone", label: "Header phone number", hint: "Leave empty to use the first company phone.", max: 40 },
    { key: "header.cta_label", label: "Header button text", max: 40 },
  ] },
  { title: "Home page", fields: [{ key: "home.about_text", label: "“About” paragraph", long: true, max: 1200 }] },
  { title: "Contact page", fields: [
    { key: "contact.banner_title", label: "Page title", max: 120 },
    { key: "contact.banner_text", label: "Page subtitle", long: true, max: 300 },
    { key: "contact.heading", label: "Left column heading", max: 120 },
    { key: "contact.intro", label: "Left column intro line", long: true, max: 600 },
    { key: "contact.visit_label", label: "“Visit us” label", max: 60 },
    { key: "contact.call_label", label: "“Call us” label", max: 60 },
    { key: "contact.email_label", label: "“Email” label", max: 60 },
    { key: "contact.form_title", label: "Quote form heading", max: 120 },
  ] },
  { title: "About page — Managing Director", fields: [
    { key: "about.md_name", label: "Name", hint: "Leave the name empty to hide the whole section.", max: 120 },
    { key: "about.md_title", label: "Title", max: 120 },
    { key: "about.md_message", label: "Message", hint: "Leave a blank line between paragraphs.", long: true, max: 2000 },
  ] },
  { title: "Footer", fields: [
    { key: "footer.emails", label: "Emails shown in the footer", hint: "One email per line.", long: true, max: 600 },
    { key: "footer.about", label: "Text under the company name", hint: "Leave empty to use the tagline.", max: 400 },
    { key: "footer.copyright", label: "Copyright line", hint: "The year is added automatically.", max: 200 },
  ] },
];

export function TextPanel() {
  const { q, invalidate } = useAdminSiteContent();
  const [vals, setVals] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (q.data) setVals(q.data); }, [q.data]);
  if (q.isLoading) return <LoadingSkeleton rows={6} />;
  const save = async () => {
    setSaving(true); setErrors({});
    const out: Record<string, string> = {};
    for (const g of TEXT_GROUPS) for (const f of g.fields) { const v = (vals[f.key] ?? "").trim(); out[f.key] = v === TEXT_DEFAULTS[f.key] ? "" : v; }
    try { await adminApi.saveSiteContent(out); toast.success("Website text saved."); await invalidate(); } catch (e) { setErrors(apiFieldErrors(e)); } finally { setSaving(false); }
  };
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">Edit the wording shown on the public website. Empty fields use the original text.</p>
      {TEXT_GROUPS.map((g) => (
        <section key={g.title} className="rounded-2xl border bg-card p-4 shadow-soft md:p-5">
          <h3 className="mb-4 font-semibold">{g.title}</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {g.fields.map((f) => (
              <div key={f.key} className={f.long ? "md:col-span-2" : ""}>
                <Field id={`t-${f.key}`} label={f.label} error={errors[f.key]} hint={f.hint}>
                  {f.long
                    ? <Textarea id={`t-${f.key}`} rows={f.key === "about.md_message" ? 7 : 3} maxLength={f.max} value={vals[f.key] ?? TEXT_DEFAULTS[f.key]} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
                    : <Input id={`t-${f.key}`} maxLength={f.max} placeholder={TEXT_DEFAULTS[f.key]} value={vals[f.key] ?? TEXT_DEFAULTS[f.key]} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />}
                </Field>
              </div>
            ))}
          </div>
        </section>
      ))}
      <Button disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save website text"}</Button>
    </div>
  );
}

export function ContactPanel() {
  const { userId, role, ready, invalidate } = useCatalogueAccess();
  const q = useQuery({ queryKey: ["admin", userId, role, "company-settings"], queryFn: adminApi.companySettings, enabled: ready });
  const site = useAdminSiteContent();
  const [pageEmails, setPageEmails] = useState<string | null>(null);
  const [f, setF] = useState<CompanySettings | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (q.data) setF(q.data); }, [q.data]);
  if (q.isLoading || site.q.isLoading || !f) return <LoadingSkeleton rows={6} />;
  const emailsValue = pageEmails ?? (site.q.data?.["contact.emails"]?.trim() ? site.q.data["contact.emails"]! : TEXT_DEFAULTS["contact.emails"]);
  const list = (v: string) => v.split(",").map((x) => x.trim());
  const save = async () => {
    setSaving(true); setErrors({});
    try { await adminApi.saveCompanySettings({ ...f, phones: f.phones.filter(Boolean), emails: f.emails.filter(Boolean) });
      if (pageEmails !== null) await adminApi.saveSiteContent({ "contact.emails": pageEmails.trim() === TEXT_DEFAULTS["contact.emails"] ? "" : pageEmails.trim() });
      toast.success("Contact details saved."); await invalidate(); } catch (e) { setErrors(apiFieldErrors(e)); } finally { setSaving(false); }
  };
  const text = (k: "address" | "whatsapp" | "facebook_url" | "youtube_url" | "website_url" | "map_embed_url") => ({ value: f[k] ?? "", onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value || null }) });
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Address, phones, emails and social links shown on the Contact page, header and footer.</p>
      <section className="grid gap-4 rounded-2xl border bg-card p-4 shadow-soft md:grid-cols-2 md:p-5">
        <div className="md:col-span-2"><Field id="c-address" label="Address" error={errors["address"]}><Textarea id="c-address" rows={2} {...text("address")} /></Field></div>
        <Field id="c-phones" label="Phone numbers" hint="Separate with commas." error={errors["phones"]}><Input id="c-phones" value={f.phones.join(", ")} onChange={(e) => setF({ ...f, phones: list(e.target.value) })} /></Field>
        <Field id="c-emails" label="Main company email(s)" hint="Used on invoices and the footer. Separate with commas." error={errors["emails"]}><Input id="c-emails" value={f.emails.join(", ")} onChange={(e) => setF({ ...f, emails: list(e.target.value) })} /></Field>
        <div className="md:col-span-2"><Field id="c-page-emails" label="Emails shown on the Contact page" hint="One email per line. Leave a blank line to start a new group." error={errors["contact.emails"]}>
          <Textarea id="c-page-emails" rows={8} maxLength={1500} value={emailsValue} onChange={(e) => setPageEmails(e.target.value)} /></Field></div>
        <Field id="c-wa" label="WhatsApp number" hint="With country code, e.g. 8801XXXXXXXXX" error={errors["whatsapp"]}><Input id="c-wa" {...text("whatsapp")} /></Field>
        <Field id="c-fb" label="Facebook page link" error={errors["facebook_url"]}><Input id="c-fb" {...text("facebook_url")} /></Field>
        <Field id="c-yt" label="YouTube link" error={errors["youtube_url"]}><Input id="c-yt" {...text("youtube_url")} /></Field>
        <Field id="c-web" label="Website link" error={errors["website_url"]}><Input id="c-web" {...text("website_url")} /></Field>
        <div className="md:col-span-2"><Field id="c-map" label="Google Map embed link" hint="Google Maps → Share → Embed a map → copy the src=… link." error={errors["map_embed_url"]}><Input id="c-map" {...text("map_embed_url")} /></Field></div>
      </section>
      <Button disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save contact details"}</Button>
    </div>
  );
}
