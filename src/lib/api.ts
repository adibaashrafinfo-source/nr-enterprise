// The only place that talks to the REST API. Components call these typed functions, never fetch.
import { API_BASE, USE_MOCK } from "@/config/flags";
import { mockRequest } from "@/mocks";
import { ApiError } from "./api-error";
import { shouldRedirectAdminUnauthorized } from "./admin-access";
import type {
  AdminCategory, AdminProduct, AdminProductSummary, AdminSearchResults, Category, CategoryInput, Certification, Client,
  DashboardSummary, Enquiry, Invoice, LowStockItem, MeResponse, Paged, ProductImage, ProductImportResult, ProductImportRow,
  ProductInput, PublicProduct, PublicProductSummary, PublicSettings, SalesDay, Challan, ChallanInput, CompanyBlock, InvoiceDetail, InvoiceInput, OrderStatus, PaymentInput, SalesLine, SalesOrder, SalesOrderInput, VariantPick, Customer, CustomerDue, CustomerInput, LedgerRow, PartyImportResult, Payment, Supplier, SupplierInput, StockAdjustInput, StockLedgerRow, StockRow, StockValue, OpeningStockInput, Unit, UnitInput, Variant, VariantInput,
  ActivityRow, AdminCertification, AdminClient, AdminUser, CertificationInput, ClientInput, CompanySettings, DocCounter, EnquiryStatus, Role,
  PendingReceipt, PurchaseDetail, PurchaseInput, PurchaseOrder, PurchaseStatus, ReceiveResult, ReorderSuggestion, SupplierPayment, SupplierPaymentInput,
} from "./types";

export { ApiError };

let csrfToken: string | null = null;
export const setCsrfToken = (t: string | null) => { csrfToken = t; };

type Query = Record<string, string | number | undefined>;

async function request<T>(method: string, path: string, opts: { query?: Query; body?: unknown } = {}): Promise<T> {
  const { query = {}, body } = opts;
  if (USE_MOCK) {
    try {
      return (await mockRequest(method, path, query, body)) as T;
    } catch (e) {
      handleAuthErrors(e, path);
      throw e;
    }
  }
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== "") qs.set(k, String(v));
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (!isForm && body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET" && csrfToken) headers["X-CSRF-Token"] = csrfToken;

  const init: RequestInit = { method, headers, credentials: "same-origin" };
  if (body !== undefined) init.body = isForm ? (body as FormData) : JSON.stringify(body);
  const res = await fetch(`${API_BASE}${path}${qs.size ? `?${qs}` : ""}`, init);
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const err = json?.error;
    const e = new ApiError(res.status, err?.code ?? "error", err?.message ?? "Something went wrong.", err?.fields);
    handleAuthErrors(e, path);
    throw e;
  }
  return json as T;
}

function handleAuthErrors(e: unknown, apiPath: string) {
  if (!(e instanceof ApiError) || typeof window === "undefined" || e.status !== 401) return;
  if (shouldRedirectAdminUnauthorized(window.location.pathname, apiPath)) window.location.assign("/admin/login");
}

type One<T> = { data: T };

export const authApi = {
  me: () => request<One<MeResponse>>("GET", "/auth/me").then((r) => r.data),
  login: (email: string, password: string) => request<One<MeResponse>>("POST", "/auth/login", { body: { email, password } }).then((r) => r.data),
  logout: () => request<One<{ ok: boolean }>>("POST", "/auth/logout"),
  register: (b: { email: string; password: string; full_name: string }) => request<One<MeResponse>>("POST", "/auth/register", { body: b }),
  forgotPassword: (email: string) => request<One<{ ok: boolean; demo_reset_url?: string }>>("POST", "/auth/forgot-password", { body: { email } }).then((r) => r.data),
  resetPassword: (token: string, password: string) => request<One<{ ok: boolean }>>("POST", "/auth/reset-password", { body: { token, password } }).then((r) => r.data),
  changePassword: (current_password: string, new_password: string) => request<One<{ ok: boolean }>>("POST", "/auth/change-password", { body: { current_password, new_password } }).then((r) => r.data),
};

export interface ProductListQuery { category?: string; q?: string; featured?: 1; page?: number; per_page?: number }
export interface AdminProductListQuery { q?: string; category_id?: number; status?: "active" | "archived"; page?: number; per_page?: number }

export interface StockListQuery { q?: string; category_id?: number; status?: "ok" | "low" | "out"; page?: number; per_page?: number }
export interface StockMovementQuery { type?: string; from?: string; to?: string; page?: number; per_page?: number }

export interface CustomerListQuery { q?: string; type?: string; has_due?: 1; page?: number; per_page?: number }
export interface LedgerRange { from?: string; to?: string }
export type CustomerProfile = Customer & { invoices: Invoice[]; payments: Pick<Payment, "id" | "receipt_no" | "payment_date" | "amount">[] };
export type SupplierProfile = Supplier & { purchases: { id: number; po_no: string; date: string; received_value: string }[]; payments: SupplierPayment[] };
export interface PurchaseListQuery { q?: string; status?: PurchaseStatus; supplier_id?: number; from?: string; to?: string; has_due?: 1; page?: number; per_page?: number }
export interface ReportRange { from?: string; to?: string }
export interface GroupRow { key: string; label: string; count: number; total: string }
export interface StockReportRow { variant_id: number; sku: string; display_name: string; category_name: string; unit_code: string; qty_on_hand: string; purchase_price: string; value: string }
export interface MovementReportRow extends StockLedgerRow { date: string; display_name: string; sku: string }
export interface DuesAgingRow { customer_id: number; customer_name: string; total: string; "0-30": string; "31-60": string; "61-90": string; "90+": string }
export interface PayableRow { supplier_id: number; code: string; name: string; total_purchased: string; paid: string; payable_balance: string }
export interface EnquiryListQuery { status?: EnquiryStatus; q?: string; page?: number; per_page?: number }
export interface ActivityQuery { table?: string; action?: string; user_id?: number; from?: string; to?: string; page?: number }
export type VoucherPrint = SupplierPayment & { supplier: Supplier; company: CompanyBlock };

export interface SalesListQuery { q?: string; status?: string; customer_id?: number; from?: string; to?: string; page?: number; per_page?: number }
export type ChallanPrint = Challan & { invoice_no: string; invoice_date: string; buyer_ref: string | null; po_no: string | null; style_no: string | null; customer: Customer; company: CompanyBlock; items: Pick<SalesLine, "description" | "unit_code" | "quantity" | "sku" | "ordered_qty" | "delivered_to_date" | "balance_qty">[] };

export const publicApi = {
  settings: () => request<One<PublicSettings>>("GET", "/public/settings").then((r) => r.data),
  siteContent: () => request<One<Record<string, string>>>("GET", "/public/site-content").then((r) => r.data),
  categories: () => request<One<Category[]>>("GET", "/public/categories").then((r) => r.data),
  products: (q: ProductListQuery = {}) => request<Paged<PublicProductSummary>>("GET", "/public/products", { query: { ...q } }),
  product: (slug: string) => request<One<PublicProduct>>("GET", `/public/products/${encodeURIComponent(slug)}`).then((r) => r.data),
  clients: () => request<One<Client[]>>("GET", "/public/clients").then((r) => r.data),
  certifications: () => request<One<Certification[]>>("GET", "/public/certifications").then((r) => r.data),
  submitEnquiry: (form: FormData) => request<One<{ id: number; ok: boolean }>>("POST", "/public/enquiries", { body: form }).then((r) => r.data),
};

export const adminApi = {
  dashboardSummary: () => request<One<DashboardSummary>>("GET", "/dashboard/summary").then((r) => r.data),
  salesByDay: (days: 7 | 30) => request<One<SalesDay[]>>("GET", "/dashboard/sales-by-day", { query: { days } }).then((r) => r.data),
  lowStock: () => request<Paged<LowStockItem>>("GET", "/stock", { query: { status: "low", per_page: 5 } }),
  stock: (query: StockListQuery = {}) => request<Paged<StockRow>>("GET", "/stock", { query: { ...query } }),
  stockMovements: (variantId: number, query: StockMovementQuery = {}) => request<Paged<StockLedgerRow> & { variant: StockRow }>("GET", `/stock/${variantId}/movements`, { query: { ...query } }),
  stockValue: () => request<One<StockValue>>("GET", "/stock/value").then((r) => r.data),
  openingStock: (input: OpeningStockInput) => request<One<StockLedgerRow>>("POST", "/stock/opening", { body: input }).then((r) => r.data),
  adjustStock: (input: StockAdjustInput) => request<One<StockLedgerRow>>("POST", "/stock/adjust", { body: input }).then((r) => r.data),
  recentInvoices: () => request<Paged<Invoice>>("GET", "/invoices", { query: { page: 1, per_page: 5 } }),
  newEnquiries: () => request<Paged<Enquiry>>("GET", "/enquiries", { query: { status: "new", page: 1, per_page: 5 } }),
  search: (q: string) => request<One<AdminSearchResults>>("GET", "/search", { query: { q } }).then((r) => r.data),
  products: (query: AdminProductListQuery = {}) => request<Paged<AdminProductSummary>>("GET", "/products", { query: { ...query } }),
  product: (id: number) => request<One<AdminProduct>>("GET", `/products/${id}`).then((r) => r.data),
  createProduct: (input: ProductInput) => request<One<AdminProduct>>("POST", "/products", { body: input }).then((r) => r.data),
  updateProduct: (id: number, input: ProductInput) => request<One<AdminProduct>>("PUT", `/products/${id}`, { body: input }).then((r) => r.data),
  archiveProduct: (id: number) => request<One<{ ok: boolean; archived?: boolean }>>("DELETE", `/products/${id}`).then((r) => r.data),
  deleteProduct: (id: number) => request<One<{ ok: boolean; archived?: boolean }>>("DELETE", `/products/${id}`).then((r) => r.data),
  deleteUnit: (code: string) => request<One<{ ok: boolean }>>("DELETE", `/units/${encodeURIComponent(code)}`).then((r) => r.data),
  deleteEnquiry: (id: number) => request<One<{ ok: boolean }>>("DELETE", `/enquiries/${id}`).then((r) => r.data),
  deleteOrder: (id: number) => request<One<{ ok: boolean }>>("DELETE", `/orders/${id}`).then((r) => r.data),
  deletePurchase: (id: number) => request<One<{ ok: boolean }>>("DELETE", `/purchases/${id}`).then((r) => r.data),
  categories: () => request<One<AdminCategory[]>>("GET", "/categories").then((r) => r.data),
  createCategory: (input: CategoryInput) => request<One<AdminCategory>>("POST", "/categories", { body: input }).then((r) => r.data),
  updateCategory: (id: number, input: CategoryInput) => request<One<AdminCategory>>("PUT", `/categories/${id}`, { body: input }).then((r) => r.data),
  deleteCategory: (id: number) => request<One<{ ok: boolean }>>("DELETE", `/categories/${id}`).then((r) => r.data),
  units: () => request<One<Unit[]>>("GET", "/units").then((r) => r.data),
  saveUnit: (input: UnitInput) => request<One<Unit>>("POST", "/units", { body: input }).then((r) => r.data),
  uploadProductImage: (productId: number, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<One<ProductImage>>("POST", `/products/${productId}/images`, { body: form }).then((r) => r.data);
  },
  orderProductImages: (productId: number, ids: number[], primaryId: number) =>
    request<One<ProductImage[]>>("PUT", `/products/${productId}/images/order`, { body: { ids, primary_id: primaryId } }).then((r) => r.data),
  deleteProductImage: (imageId: number) => request<One<{ ok: boolean }>>("DELETE", `/product-images/${imageId}`).then((r) => r.data),
  createVariant: (productId: number, input: VariantInput) => request<One<Variant>>("POST", `/products/${productId}/variants`, { body: input }).then((r) => r.data),
  updateVariant: (id: number, input: VariantInput) => request<One<Variant>>("PUT", `/variants/${id}`, { body: input }).then((r) => r.data),
  archiveVariant: (id: number) => request<One<{ ok: boolean }>>("DELETE", `/variants/${id}`).then((r) => r.data),
  customers: (query: CustomerListQuery = {}) => request<Paged<Customer>>("GET", "/customers", { query: { ...query } }),
  customerDues: () => request<Paged<CustomerDue>>("GET", "/customers/dues", { query: { per_page: 100 } }),
  customer: (id: number) => request<One<CustomerProfile>>("GET", `/customers/${id}`).then((r) => r.data),
  customerLedger: (id: number, range: LedgerRange = {}) => request<One<LedgerRow[]>>("GET", `/customers/${id}/ledger`, { query: { ...range } }).then((r) => r.data),
  createCustomer: (input: CustomerInput) => request<One<Customer>>("POST", "/customers", { body: input }).then((r) => r.data),
  updateCustomer: (id: number, input: CustomerInput) => request<One<Customer>>("PUT", `/customers/${id}`, { body: input }).then((r) => r.data),
  deleteCustomer: (id: number) => request<One<{ ok: boolean; archived: boolean }>>("DELETE", `/customers/${id}`).then((r) => r.data),
  importCustomers: (rows: Partial<CustomerInput>[]) => request<One<PartyImportResult>>("POST", "/customers/import", { body: { rows } }).then((r) => r.data),
  suppliers: (query: { q?: string; page?: number; per_page?: number } = {}) => request<Paged<Supplier>>("GET", "/suppliers", { query: { ...query } }),
  supplier: (id: number) => request<One<SupplierProfile>>("GET", `/suppliers/${id}`).then((r) => r.data),
  supplierLedger: (id: number, range: LedgerRange = {}) => request<One<LedgerRow[]>>("GET", `/suppliers/${id}/ledger`, { query: { ...range } }).then((r) => r.data),
  createSupplier: (input: SupplierInput) => request<One<Supplier>>("POST", "/suppliers", { body: input }).then((r) => r.data),
  updateSupplier: (id: number, input: SupplierInput) => request<One<Supplier>>("PUT", `/suppliers/${id}`, { body: input }).then((r) => r.data),
  purchases: (query: PurchaseListQuery = {}) => request<Paged<PurchaseOrder>>("GET", "/purchases", { query: { ...query } }),
  purchase: (id: number) => request<One<PurchaseDetail>>("GET", `/purchases/${id}`).then((r) => r.data),
  createPurchase: (input: PurchaseInput) => request<One<PurchaseDetail>>("POST", "/purchases", { body: input }).then((r) => r.data),
  updatePurchase: (id: number, input: PurchaseInput) => request<One<PurchaseDetail>>("PUT", `/purchases/${id}`, { body: input }).then((r) => r.data),
  setPurchaseStatus: (id: number, status: PurchaseStatus) => request<One<PurchaseDetail>>("POST", `/purchases/${id}/status`, { body: { status } }).then((r) => r.data),
  pendingReceipts: () => request<One<PendingReceipt[]>>("GET", "/receiving/pending").then((r) => r.data),
  receiveItem: (itemId: number, input: { quantity: string; batch_no: string | null; note: string | null }) => request<One<ReceiveResult>>("POST", `/purchase-items/${itemId}/receive`, { body: input }).then((r) => r.data),
  returnPurchaseItem: (itemId: number, input: { quantity: string; note: string | null }) => request<One<ReceiveResult>>("POST", `/purchase-items/${itemId}/return`, { body: input }).then((r) => r.data),
  reorderSuggestions: () => request<One<ReorderSuggestion[]>>("GET", "/purchases/reorder-suggestions").then((r) => r.data),
  paySupplier: (supplierId: number, input: SupplierPaymentInput) => request<One<SupplierPayment>>("POST", `/suppliers/${supplierId}/payments`, { body: input }).then((r) => r.data),
  supplierPayment: (id: number) => request<One<VoucherPrint>>("GET", `/supplier-payments/${id}`).then((r) => r.data),
  reportStock: () => request<One<StockReportRow[]>>("GET", "/reports/stock").then((r) => r.data),
  reportLowStock: () => request<One<StockRow[]>>("GET", "/reports/low-stock").then((r) => r.data),
  reportMovements: (q: ReportRange & { type?: string }) => request<One<MovementReportRow[]>>("GET", "/reports/movements", { query: { ...q } }).then((r) => r.data),
  reportSales: (q: ReportRange & { group: "day" | "customer" | "product" }) => request<One<GroupRow[]>>("GET", "/reports/sales", { query: { ...q } }).then((r) => r.data),
  reportPurchases: (q: ReportRange & { group: "day" | "supplier" | "product" }) => request<One<GroupRow[]>>("GET", "/reports/purchases", { query: { ...q } }).then((r) => r.data),
  reportDues: () => request<One<DuesAgingRow[]>>("GET", "/reports/dues").then((r) => r.data),
  reportPayables: () => request<One<PayableRow[]>>("GET", "/reports/payables").then((r) => r.data),
  reportProfit: (q: ReportRange) => request<One<{ sales: string; cost: string; profit: string }>>("GET", "/reports/profit", { query: { ...q } }).then((r) => r.data),
  enquiries: (q: EnquiryListQuery = {}) => request<Paged<Enquiry>>("GET", "/enquiries", { query: { ...q } }),
  enquiry: (id: number) => request<One<Enquiry>>("GET", `/enquiries/${id}`).then((r) => r.data),
  updateEnquiry: (id: number, input: { status?: EnquiryStatus; internal_note?: string | null }) => request<One<Enquiry>>("PUT", `/enquiries/${id}`, { body: input }).then((r) => r.data),
  enquiryAttachment: (id: number) => request<One<{ name: string; url: string | null; note?: string }>>("GET", `/enquiries/${id}/attachment`).then((r) => r.data),
  convertEnquiry: (id: number, customerId?: number) => request<One<{ order_id: number }>>("POST", `/enquiries/${id}/convert`, { body: customerId ? { customer_id: customerId } : {} }).then((r) => r.data),
  adminClients: () => request<One<AdminClient[]>>("GET", "/clients").then((r) => r.data),
  saveClient: (input: ClientInput, id?: number) => request<One<AdminClient>>(id ? "PUT" : "POST", id ? `/clients/${id}` : "/clients", { body: input }).then((r) => r.data),
  deleteClient: (id: number) => request<One<{ ok: boolean }>>("DELETE", `/clients/${id}`).then((r) => r.data),
  adminCertifications: () => request<One<AdminCertification[]>>("GET", "/certifications").then((r) => r.data),
  saveCertification: (input: CertificationInput, id?: number) => request<One<AdminCertification>>(id ? "PUT" : "POST", id ? `/certifications/${id}` : "/certifications", { body: input }).then((r) => r.data),
  deleteCertification: (id: number) => request<One<{ ok: boolean }>>("DELETE", `/certifications/${id}`).then((r) => r.data),
  siteContent: () => request<One<Record<string, string>>>("GET", "/site-content").then((r) => r.data),
  saveSiteContent: (values: Record<string, string>) => request<One<Record<string, string>>>("PUT", "/site-content", { body: { values } }).then((r) => r.data),
  uploadSiteMedia: (key: string, file: File) => { const f = new FormData(); f.append("key", key); f.append("file", file); return request<One<{ key: string; url: string | null }>>("POST", "/site-content/media", { body: f }).then((r) => r.data); },
  resetSiteMedia: (key: string) => { const f = new FormData(); f.append("key", key); f.append("reset", "1"); return request<One<{ key: string; url: string | null }>>("POST", "/site-content/media", { body: f }).then((r) => r.data); },
  companySettings: () => request<One<CompanySettings>>("GET", "/settings").then((r) => r.data),
  saveCompanySettings: (input: CompanySettings) => request<One<CompanySettings>>("PUT", "/settings", { body: input }).then((r) => r.data),
  numbering: () => request<One<DocCounter[]>>("GET", "/settings/numbering").then((r) => r.data),
  saveNumbering: (counters: DocCounter[]) => request<One<DocCounter[]>>("PUT", "/settings/numbering", { body: { counters } }).then((r) => r.data),
  users: () => request<One<AdminUser[]>>("GET", "/users").then((r) => r.data),
  createUser: (input: { email: string; full_name: string; role: Role | null; password: string }) => request<One<AdminUser>>("POST", "/users", { body: input }).then((r) => r.data),
  updateUser: (id: number, input: { role?: Role | null; is_active?: boolean; full_name?: string }) => request<One<AdminUser>>("PUT", `/users/${id}`, { body: input }).then((r) => r.data),
  resetUserPassword: (id: number) => request<One<{ temporary_password: string }>>("POST", `/users/${id}/reset-password`).then((r) => r.data),
  activityLog: (q: ActivityQuery = {}) => request<Paged<ActivityRow>>("GET", "/activity-log", { query: { ...q } }),
  deleteSupplier: (id: number) => request<One<{ ok: boolean; archived: boolean }>>("DELETE", `/suppliers/${id}`).then((r) => r.data),
  variantSearch: (q: string) => request<One<VariantPick[]>>("GET", "/variants/search", { query: { q } }).then((r) => r.data),
  orders: (query: SalesListQuery = {}) => request<Paged<SalesOrder>>("GET", "/orders", { query: { ...query } }),
  order: (id: number) => request<One<SalesOrder & { company: CompanyBlock }>>("GET", `/orders/${id}`).then((r) => r.data),
  createOrder: (input: SalesOrderInput) => request<One<SalesOrder>>("POST", "/orders", { body: input }).then((r) => r.data),
  updateOrder: (id: number, input: SalesOrderInput) => request<One<SalesOrder>>("PUT", `/orders/${id}`, { body: input }).then((r) => r.data),
  setOrderStatus: (id: number, status: OrderStatus) => request<One<SalesOrder>>("POST", `/orders/${id}/status`, { body: { status } }).then((r) => r.data),
  convertOrder: (id: number) => request<One<{ invoice_id: number }>>("POST", `/orders/${id}/convert`).then((r) => r.data),
  invoices: (query: SalesListQuery = {}) => request<Paged<Invoice>>("GET", "/invoices", { query: { ...query } }),
  invoice: (id: number) => request<One<InvoiceDetail>>("GET", `/invoices/${id}`).then((r) => r.data),
  createInvoice: (input: InvoiceInput) => request<One<InvoiceDetail>>("POST", "/invoices", { body: input }).then((r) => r.data),
  updateInvoice: (id: number, input: InvoiceInput) => request<One<InvoiceDetail>>("PUT", `/invoices/${id}`, { body: input }).then((r) => r.data),
  deleteInvoice: (id: number) => request<One<{ ok: boolean }>>("DELETE", `/invoices/${id}`).then((r) => r.data),
  confirmInvoice: (id: number) => request<One<InvoiceDetail & { warnings: string[] }>>("POST", `/invoices/${id}/confirm`).then((r) => r.data),
  cancelInvoice: (id: number, reason: string) => request<One<InvoiceDetail>>("POST", `/invoices/${id}/cancel`, { body: { reason } }).then((r) => r.data),
  returnInvoiceItem: (itemId: number, quantity: string, note: string) => request<One<{ credit_note: Payment }>>("POST", `/invoice-items/${itemId}/return`, { body: { quantity, note } }).then((r) => r.data),
  receivePayment: (invoiceId: number, input: PaymentInput) => request<One<Payment>>("POST", `/invoices/${invoiceId}/payments`, { body: input }).then((r) => r.data),
  payment: (id: number) => request<One<Payment & { invoice: InvoiceDetail | null; company: CompanyBlock }>>("GET", `/payments/${id}`).then((r) => r.data),
  deletePayment: (id: number) => request<One<{ ok: boolean }>>("DELETE", `/payments/${id}`).then((r) => r.data),
  createChallan: (invoiceId: number, input: ChallanInput) => request<One<Challan>>("POST", `/invoices/${invoiceId}/challans`, { body: input }).then((r) => r.data),
  challan: (id: number) => request<One<ChallanPrint>>("GET", `/challans/${id}`).then((r) => r.data),
  importProducts: (rows: ProductImportRow[]) => request<One<ProductImportResult>>("POST", "/products/import", { body: { rows } }).then((r) => r.data),
};
