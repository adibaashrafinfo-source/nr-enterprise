import spec from "@/data/spec.json";
import type { Category, Client, Customer, Enquiry, Invoice, LowStockItem, PublicProduct, PublicSettings, Supplier, User } from "@/lib/types";

interface SpecProduct {
  category_slug: string; slug: string; name: string; code: string; short_description: string; description: string;
  features: string[]; specs: Record<string, unknown>; unit_code: string; moq: number; is_featured: boolean; sort_order: number; images: string[];
}

const c = spec.company.contact;

export const settings: PublicSettings = {
  company_name: spec.company.legal_display_name,
  tagline: spec.brand.tagline,
  address: c.address,
  phones: c.phones,
  emails: [c.email],
  whatsapp: c.whatsapp,
  facebook_url: null,
  youtube_url: null,
  website_url: null,
  map_embed_url: null,
  logo_url: "/assets/brand/nr-logo-full.png",
};

export const categories: Category[] = spec.categories.map((cat, i) => ({
  id: i + 1, ...cat,
  product_count: (spec.products as SpecProduct[]).filter((p) => p.category_slug === cat.slug).length,
}));

export const products: PublicProduct[] = (spec.products as SpecProduct[]).map((p, i) => {
  const cat = categories.find((x) => x.slug === p.category_slug)!;
  return {
    id: i + 1, slug: p.slug, name: p.name, code: p.code, short_description: p.short_description,
    description: p.description, features: p.features, specs: p.specs, unit_code: p.unit_code,
    moq: Number(p.moq).toFixed(3), is_featured: p.is_featured, sort_order: p.sort_order,
    primary_image: p.images[0] ?? null,
    category: { id: cat.id, slug: cat.slug, name: cat.name },
    images: p.images.map((url, j) => ({ id: (i + 1) * 100 + j, url, is_primary: j === 0, sort_order: j })),
    variants: [],
    related: [],
  };
});

export const clients: Client[] = spec.clients.map((cl, i) => ({ id: i + 1, name: cl.name, logo_url: cl.logo }));

// Admin panel starts EMPTY: no demo customers, suppliers, invoices or enquiries.
// Only one login exists so the mock preview can be opened; the live site uses real DB users.
export const users: (User & { password: string })[] = [
  { id: 1, email: "admin@nre.test", full_name: "Admin", role: "admin", is_active: true, password: "password123" },
];

type SeedCustomer = Omit<Customer, "total_sales" | "due_balance" | "invoice_count" | "order_count">;
type SeedSupplier = Omit<Supplier, "total_purchased" | "paid" | "payable_balance">;
export const customers: SeedCustomer[] = [];
export const suppliers: SeedSupplier[] = [];
export const invoices: Invoice[] = [];
export const stockBalances: LowStockItem[] = [];
export const enquiries: Enquiry[] = [];
