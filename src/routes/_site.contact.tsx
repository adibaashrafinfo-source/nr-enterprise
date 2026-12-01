import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Phone, Mail, MessageCircle, Facebook, Youtube } from "lucide-react";
import { PageBanner } from "@/components/site/TrustSections";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { Button } from "@/components/ui/button";
import { settingsQuery, productsQuery } from "@/lib/queries";
import { waHref, telHref } from "@/lib/contact";
import { useSiteContent } from "@/lib/site-content";
import { pageHead } from "@/lib/seo";
/** "a@x.com\nb@x.com\n\nc@x.com" -> [[a,b],[c]] (blank line starts a new group) */
const emailGroups = (raw: string) => raw.split(/\n\s*\n/).map((g) => g.split("\n").map((e) => e.trim()).filter(Boolean)).filter((g) => g.length);
interface ContactSearch { product?: string; sample?: number }
export const Route = createFileRoute("/_site/contact")({
  validateSearch: (s: Record<string, unknown>): ContactSearch => {
    const out: ContactSearch = {};
    if (typeof s["product"] === "string" && s["product"]) out.product = s["product"];
    if (Number(s["sample"]) === 1) out.sample = 1;
    return out;
  },
  head: () => pageHead("Contact & Request a Quote — NR Enterprise OPC", "Request a quote or sample for labels, tags and trims. Contact NR Enterprise OPC in Uttarkhan, Dhaka by phone, email or WhatsApp.", "/contact"),
  component: Contact,
});
function Contact() {
  const search = Route.useSearch();
  const { data: settings } = useQuery(settingsQuery());
  const { data: products, isLoading } = useQuery(productsQuery({ per_page: 48 }));
  const product = products?.data.find((p) => p.slug === search.product);
  const whatsapp = waHref(settings?.whatsapp);
  const content = useSiteContent();
  return <><PageBanner title={content.text("contact.banner_title")} text={content.text("contact.banner_text")} />
    <section className="mx-auto grid max-w-7xl gap-12 px-4 py-16 lg:grid-cols-[1fr_1.6fr]">
      <aside><h2 className="text-2xl font-semibold">{content.text("contact.heading")}</h2><p className="mt-3 text-sm text-muted-foreground">{content.text("contact.intro")}</p><div className="mt-8 space-y-7">
        {settings?.address && <div className="flex gap-4"><MapPin className="mt-1 size-5 shrink-0 text-secondary" /><div><h3 className="font-semibold">{content.text("contact.visit_label")}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{settings.address}</p></div></div>}
        {!!settings?.phones.length && <div className="flex gap-4"><Phone className="mt-1 size-5 shrink-0 text-secondary" /><div><h3 className="font-semibold">{content.text("contact.call_label")}</h3>{settings.phones.map((p) => <a key={p} href={telHref(p)} className="mt-2 block text-sm hover:underline">{p}</a>)}</div></div>}
        <div className="flex gap-4"><Mail className="mt-1 size-5 shrink-0 text-secondary" /><div className="min-w-0 flex-1"><h3 className="font-semibold">{content.text("contact.email_label")}</h3>
          <div className="mt-3 grid gap-y-5">{emailGroups(content.text("contact.emails")).map((g, gi) => <ul key={gi} className="space-y-2">{g.map((e) => <li key={e}><a href={`mailto:${e}`} className="group inline-flex max-w-full items-center gap-2 break-words text-sm hover:text-secondary"><span className="h-px w-3 shrink-0 bg-primary transition-all group-hover:w-5" aria-hidden />{e}</a></li>)}</ul>)}</div></div></div>
        {whatsapp && <Button asChild variant="outline"><a href={whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle />Chat on WhatsApp</a></Button>}
        <div className="flex gap-3">{settings?.facebook_url && <Button asChild variant="outline" size="icon"><a href={settings.facebook_url} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Facebook /></a></Button>}{settings?.youtube_url && <Button asChild variant="outline" size="icon"><a href={settings.youtube_url} target="_blank" rel="noopener noreferrer" aria-label="YouTube"><Youtube /></a></Button>}</div>
      </div></aside>
      <div><h2 className="mb-6 text-2xl font-semibold">{content.text("contact.form_title")}</h2>{isLoading ? <p className="text-muted-foreground">Loading products…</p> : <EnquiryForm key={`${search.product ?? ""}-${search.sample ?? 0}`} product={product} sample={search.sample === 1} />}</div>
    </section>
    <section className="border-t bg-cream"><div className="mx-auto max-w-7xl px-4 py-12">{settings?.map_embed_url ? <iframe src={settings.map_embed_url} title="NR Enterprise OPC location" loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-80 w-full rounded-2xl border" /> : <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-2xl border bg-background p-8 text-center"><MapPin className="size-8 text-secondary" /><h2 className="text-xl font-semibold">Find us in Uttarkhan, Dhaka</h2><p className="max-w-lg text-sm text-muted-foreground">{settings?.address}</p><p className="text-sm text-muted-foreground">Call our team for directions.</p></div>}</div></section>
  </>;
}
