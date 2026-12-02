// CMS: website text and media the owner can edit in Admin → Website content.
// A key with no saved value falls back to the default below, so the site always renders.
import { useQuery } from "@tanstack/react-query";
import { siteContentQuery } from "./queries";

export interface HeroSlide { head: string; accent: string; sub: string }

export const DEFAULT_SLIDES: HeroSlide[] = [
  { head: "All kinds of garments accessories,", accent: "under one roof.", sub: "Labels, tags, stickers and trims for garment factories, buying houses and brands." },
  { head: "Woven labels & hangtags", accent: "that carry your brand.", sub: "Custom artwork, die cut, emboss and foil finishing, matched to your approved sample." },
  { head: "Buttons, thread & zippers", accent: "ready for every line.", sub: "Metal snaps, shell buttons, sewing thread, elastic and drawcords from one trusted supplier." },
  { head: "From brief to delivery,", accent: "on time, every time.", sub: "One team for artwork, production, quality check and delivery to your factory." },
];

export const TEXT_DEFAULTS = {
  "header.phone": "",
  "header.cta_label": "Request a Quote",
  "footer.about": "",
  "footer.emails": "cs@nrenterpriseopc.com",
  "footer.copyright": "NR Enterprise OPC. All rights reserved.",
  "contact.banner_title": "Contact & Request a Quote",
  "contact.banner_text": "Tell us about your next order. Our team is ready to help with artwork, samples and options.",
  "contact.heading": "Let's talk",
  "contact.form_title": "Request a quote",
  "contact.visit_label": "Visit us",
  "contact.call_label": "Call us",
  "contact.email_label": "Email",
  "contact.emails": "info@nrenterpriseopc.com\nrazwan@nrenterpriseopc.com\nShathi@nrenterpriseopc.com\n\ncs@nrenterpriseopc.com\nsaymun@nrenterpriseopc.com\nnazmul@nrenterpriseopc.com",
  "contact.intro": "NR Enterprise OPC · All Kinds of Garments Accessories",
  "home.about_text": "We supply labels, tags, stickers and trims to garment factories, buying houses and brands, with consistent quality and support from artwork to delivery.",
  "about.md_name": "MD Nazmul",
  "about.md_title": "Managing Director",
  "about.md_message": "At NR Enterprise we believe a small label or trim carries a brand's promise. Every order, big or small, gets the same care from artwork to delivery.\n\nWe are here to make sourcing simple for you: clear communication, consistent quality and on-time delivery. Tell us what you need, and our team will take it from there.",
} as const;
export type TextKey = keyof typeof TEXT_DEFAULTS | "hero.slides";

export const MEDIA_DEFAULTS = {
  "header.logo": "/assets/brand/nr-logo-full.png",
  "footer.logo": "/assets/brand/nr-logo-mark.png",
  "hero.video": "/assets/site/hero.mp4",
  "hero.poster": "/assets/site/hero-poster.jpg",
  "about.md_photo": "/assets/site/ceo.jpg",
} as const;
export type MediaKey = keyof typeof MEDIA_DEFAULTS;

export type SiteContent = Record<string, string>;

export function parseSlides(raw: string | undefined): HeroSlide[] {
  if (!raw) return DEFAULT_SLIDES;
  try {
    const j = JSON.parse(raw) as unknown;
    if (!Array.isArray(j)) return DEFAULT_SLIDES;
    const out = j.map((x) => ({ head: String((x as HeroSlide).head ?? "").trim(), accent: String((x as HeroSlide).accent ?? "").trim(), sub: String((x as HeroSlide).sub ?? "").trim() }))
      .filter((x) => x.head || x.accent);
    return out.length ? out : DEFAULT_SLIDES;
  } catch { return DEFAULT_SLIDES; }
}

export function useSiteContent() {
  const { data } = useQuery(siteContentQuery());
  const c: SiteContent = data ?? {};
  return {
    raw: c,
    text: (k: keyof typeof TEXT_DEFAULTS): string => (c[k]?.trim() ? c[k]! : TEXT_DEFAULTS[k]),
    media: (k: MediaKey): string => (c[k] || MEDIA_DEFAULTS[k]),
    isCustomMedia: (k: MediaKey): boolean => Boolean(c[k]),
    slides: parseSlides(c["hero.slides"]),
  };
}
