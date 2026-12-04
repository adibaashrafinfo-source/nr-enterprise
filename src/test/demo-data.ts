// Demo admin data used ONLY by the test suite (loaded in src/test/setup.ts).
// The app itself ships with NO demo data in the admin panel.
import type { Customer, Enquiry, Invoice, Supplier, User } from "@/lib/types";

export const demoUsers: (User & { password: string })[] = [
  { id: 1, email: "admin@nre.test", full_name: "Demo Admin", role: "admin", is_active: true, password: "password123" },
  { id: 2, email: "manager@nre.test", full_name: "Demo Manager", role: "manager", is_active: true, password: "password123" },
  { id: 3, email: "staff@nre.test", full_name: "Demo Staff", role: "staff", is_active: true, password: "password123" },
  { id: 4, email: "pending@nre.test", full_name: "Pending User", role: null, is_active: true, password: "password123" },
];

type SeedCustomer = Omit<Customer, "total_sales" | "due_balance" | "invoice_count" | "order_count">;
type SeedSupplier = Omit<Supplier, "total_purchased" | "paid" | "payable_balance">;
export const demoCustomers: SeedCustomer[] = [
  { id: 1, code: "CUS-0001", name: "Rahim Apparels Ltd", contact_person: "Rahim Uddin", phone: "+8801700000001", whatsapp: "+8801700000001", email: null, billing_address: "Gazipur", delivery_address: "Gazipur", area: "Gazipur", type: "factory", credit_days: 30, credit_limit: "500000.00", opening_balance: "0.00", buyers_served: null, bin: null, notes: null, is_active: true },
  { id: 2, code: "CUS-0002", name: "Sonali Knitwear", contact_person: null, phone: "+8801700000002", whatsapp: null, email: null, billing_address: "Ashulia", delivery_address: null, area: "Ashulia", type: "factory", credit_days: 15, credit_limit: "0.00", opening_balance: "12000.00", buyers_served: null, bin: null, notes: null, is_active: true },
];

export const demoSuppliers: SeedSupplier[] = [
  { id: 1, code: "SUP-0001", name: "Dhaka Thread House", contact_person: null, phone: "+8801800000001", email: null, address: "Tongi", payment_terms: "30 days", opening_balance: "25440.00", notes: null, is_active: true, product_ids: [] },
];

export const demoInvoices: Invoice[] = [
  { id: 1, invoice_no: "INV-00001", invoice_date: "2026-11-20", customer_id: 1, customer_name: "Rahim Apparels Ltd", status: "due", due_date: "2026-12-20", buyer_ref: "H&M", po_no: "PO-7781", style_no: "ST-204", notes: null, tax_rate: "0.00", items: [], subtotal: "184500.00", discount: "0.00", tax_amount: "0.00", total: "184500.00", paid: "0.00", balance: "184500.00" },
  { id: 2, invoice_no: "INV-00002", invoice_date: "2026-11-21", customer_id: 2, customer_name: "Sonali Knitwear", status: "draft", due_date: null, buyer_ref: null, po_no: null, style_no: null, notes: null, tax_rate: "0.00", items: [], subtotal: "25440.00", discount: "440.00", tax_amount: "0.00", total: "25000.00", paid: "0.00", balance: "25000.00" },
];


export const demoEnquiries: Enquiry[] = [
  { id: 1, name: "Karim", company: "Karim Fashions", phone: "+8801900000001", email: null, product_name: "Woven Labels", quantity: "20000 pcs", message: "Need a sample first", wants_sample: true, status: "new", created_at: "2026-11-21T09:30:00Z" },
];
