import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LoadingSkeleton } from "@/components/nre/LoadingSkeleton";
import { useAuth } from "@/hooks/use-auth";
import { adminApi } from "@/lib/api";
import { addQty, amountInWords, formatBDT, formatQty, toScaled } from "@/lib/money";
import { noIndexPageHead } from "@/lib/seo";
import type { CompanyBlock, Customer, SalesLine, Supplier } from "@/lib/types";

type Kind = "invoice" | "challan" | "receipt" | "quotation" | "purchase" | "voucher";
const KINDS: Kind[] = ["invoice", "challan", "receipt", "quotation", "purchase", "voucher"];
type Party = Pick<Customer, "name" | "billing_address" | "area" | "phone" | "bin">;
const supplierParty = (s: Supplier): Party => ({ name: s.name, billing_address: s.address, area: null, phone: s.phone, bin: null });

export const Route = createFileRoute("/admin_/print/$kind/$id")({
  head: () => noIndexPageHead("Print — NR Enterprise OPC", "Printable NR Enterprise OPC document."),
  component: PrintPage,
});

const fmtDate = (d: string | null | undefined) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—");

interface Doc {
  title: string; number: string; date: string; due?: string | null; terms?: string; company: CompanyBlock; customer: Party; partyLabel?: string;
  refs: { buyer_ref?: string | null; po_no?: string | null; style_no?: string | null };
  lines?: SalesLine[]; priced: boolean; totals?: { subtotal: string; discount: string; tax_rate?: string; tax_amount?: string; total: string; paid?: string; balance?: string };
  partial?: boolean; extra?: [string, string][]; words?: string; signLeft: string; signRight: string; paidLabel?: string; balanceLabel?: string;
}

function useDoc(kind: Kind, id: number) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["admin", user?.id ?? 0, "print", kind, id], enabled: Boolean(user) && KINDS.includes(kind) && id > 0,
    queryFn: async (): Promise<Doc> => {
      if (kind === "invoice") {
        const i = await adminApi.invoice(id);
        return { title: i.status === "draft" ? "DRAFT INVOICE" : i.company.tax_enabled ? "TAX INVOICE" : "INVOICE", number: i.invoice_no, date: i.invoice_date, due: i.due_date ?? null, terms: i.customer.credit_days ? `Credit ${i.customer.credit_days}d` : "Cash",
          company: i.company, customer: i.customer, refs: i, lines: i.items, priced: true, words: amountInWords(i.total),
          totals: { subtotal: i.subtotal, discount: i.discount, ...(i.tax_rate ? { tax_rate: i.tax_rate } : {}), tax_amount: i.tax_amount, total: i.total, paid: i.paid, balance: i.balance }, signLeft: "Received by", signRight: "Authorised by" };
      }
      if (kind === "quotation") {
        const o = await adminApi.order(id);
        const c = (await adminApi.customer(o.customer_id));
        return { title: "QUOTATION", number: o.order_no, date: o.order_date, due: o.delivery_date, company: o.company, customer: c, refs: o, lines: o.items, priced: true, words: amountInWords(o.total),
          totals: { subtotal: o.subtotal, discount: o.discount, total: o.total }, signLeft: "Accepted by", signRight: "Authorised by" };
      }
      if (kind === "challan") {
        const ch = await adminApi.challan(id);
        return { title: "DELIVERY CHALLAN", number: ch.challan_no, date: ch.challan_date, company: ch.company, customer: ch.customer, refs: ch,
          lines: ch.items.map((l) => ({ ...l, variant_id: null, rate: "0", discount_percent: "0" })), priced: false, partial: ch.items.some((l) => l.ordered_qty !== undefined),
          extra: [["Invoice", ch.invoice_no], ["Vehicle no.", ch.vehicle_no ?? "—"], ["Driver", ch.driver_name ?? "—"], ["Note", ch.note ?? "—"]], signLeft: `Received by${ch.received_by ? `: ${ch.received_by}` : ""}`, signRight: "Delivered by" };
      }
      if (kind === "purchase") {
        const po = await adminApi.purchase(id);
        return { title: po.status === "draft" ? "DRAFT PURCHASE ORDER" : "PURCHASE ORDER", number: po.po_no, date: po.order_date, due: po.expected_date, company: po.company, customer: supplierParty(po.supplier), partyLabel: "Supplier", refs: {},
          lines: po.items.map((l) => ({ variant_id: l.variant_id, description: `${l.display_name} (${l.sku})`, unit_code: l.unit_code, quantity: l.qty_ordered, rate: l.rate, discount_percent: "0", amount: l.line_total })), priced: true, words: amountInWords(po.total),
          totals: { subtotal: po.total, discount: "0.00", total: po.total, paid: po.paid, balance: po.due }, paidLabel: "Advance / paid", balanceLabel: "DUE", extra: [["Supplier bill no.", po.bill_no ?? "—"], ["Notes", po.notes ?? "—"]], signLeft: "Supplier acceptance", signRight: "Authorised by" };
      }
      if (kind === "voucher") {
        const v = await adminApi.supplierPayment(id);
        return { title: "PAYMENT VOUCHER", number: v.voucher_no, date: v.payment_date, company: v.company, customer: supplierParty(v.supplier), partyLabel: "Paid to", refs: {}, priced: true,
          extra: [["Against PO", v.po_no ?? "—"], ["Method", v.method], ["Reference", v.reference_no ?? "—"], ["Amount", formatBDT(v.amount, { decimals: true })], ["Payable after", formatBDT(v.supplier.payable_balance, { decimals: true })], ["Note", v.note ?? "—"]],
          words: amountInWords(v.amount), signLeft: "Received by", signRight: "Paid by" };
      }
      const p = await adminApi.payment(id);
      const c = p.invoice?.customer ?? (await adminApi.customer(p.customer_id));
      return { title: p.method === "credit_note" ? "CREDIT NOTE" : "MONEY RECEIPT", number: p.receipt_no, date: p.payment_date, company: p.company, customer: c, refs: p.invoice ?? {}, priced: true,
        extra: [["Against invoice", p.invoice_no ?? "—"], ["Method", p.method.replace("_", " ")], ["Reference", p.reference_no ?? "—"], ["Amount", formatBDT(p.amount, { decimals: true })], ...(p.invoice ? [["Balance after", formatBDT(p.invoice.balance, { decimals: true })] as [string, string]] : []), ["Note", p.note ?? "—"]],
        words: amountInWords(p.amount), signLeft: "Paid by", signRight: "Received by" };
    },
  });
}

/** One item label for every printed document: "Name (SKU)". Invoice, quotation and challan all use this, so they match. */
const itemLabel = (l: { description: string; sku?: string | null }) => (l.sku && !l.description.includes(l.sku) ? `${l.description} (${l.sku})` : l.description);

const GREEN = "#2f5a1d"; const GOLD = "#f5c518"; const INK = "#1d1b1a"; const MUTED = "#6b6761"; const SOFT = "#f7f5ee";

async function savePdf(el: HTMLElement, name: string) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false });
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = 210; const pageH = 297;
  const imgH = (canvas.height * pageW) / canvas.width;
  const img = canvas.toDataURL("image/jpeg", 0.95);
  let y = 0; let first = true;
  while (y < imgH - 0.5) {
    if (!first) pdf.addPage();
    pdf.addImage(img, "JPEG", 0, -y, pageW, imgH);
    y += pageH; first = false;
  }
  pdf.save(`${name}.pdf`);
}

function PrintPage() {
  const { kind, id } = Route.useParams();
  const router = useRouter();
  const { user, loading } = useAuth();
  const q = useDoc(kind as Kind, Number(id));
  const sheet = useRef<HTMLElement>(null);
  const [saving, setSaving] = useState(false);
  if (loading) return <div className="p-8"><LoadingSkeleton /></div>;
  if (!user) return <div className="p-8 text-center"><p className="mb-4">Please sign in to view this document.</p><Button asChild><Link to="/admin/login">Sign in</Link></Button></div>;
  if (!KINDS.includes(kind as Kind)) return <p className="p-8">Unknown document type.</p>;
  if (q.isLoading) return <div className="p-8"><LoadingSkeleton rows={8} /></div>;
  if (!q.data) return <p className="p-8">This document could not be loaded.</p>;
  const d = q.data;
  const totalQty = d.lines ? addQty(...d.lines.map((l) => l.quantity)) : null;
  const tot = d.totals;
  const download = async () => {
    if (!sheet.current) return;
    setSaving(true);
    try { await savePdf(sheet.current, `${d.title.toLowerCase().replaceAll(" ", "-")}-${d.number}`); toast.success("PDF downloaded."); } catch { toast.error("Could not create the PDF. Try Print → Save as PDF."); } finally { setSaving(false); }
  };
  const lbl = { fontSize: 9, letterSpacing: 1.2, textTransform: "uppercase" as const, color: MUTED, fontWeight: 600 };
  return (
    <div className="min-h-screen bg-muted py-6 print:bg-transparent print:py-0">
      <div data-print-hide className="mx-auto mb-4 flex max-w-[210mm] flex-wrap justify-between gap-2 px-2">
        <Button variant="outline" onClick={() => router.history.back()}><ArrowLeft className="size-4" /> Back</Button>
        <div className="flex gap-2">
          <Button variant="outline" disabled={saving} onClick={() => void download()}><Download className="size-4" /> {saving ? "Preparing…" : "Download PDF"}</Button>
          <Button onClick={() => window.print()}><Printer className="size-4" /> Print</Button>
        </div>
      </div>
      <div className="overflow-x-auto px-2 print:overflow-visible print:p-0">
        <article ref={sheet} className="print-sheet mx-auto flex flex-col bg-white shadow-md print:shadow-none" style={{ width: "210mm", minHeight: "297mm", color: INK, fontSize: 11.5, lineHeight: 1.45, fontFamily: "Poppins, 'Hind Siliguri', sans-serif" }}>
          {/* top brand band */}
          <div style={{ background: GREEN, height: 10 }} /><div style={{ background: GOLD, height: 4 }} />
          <div className="flex flex-1 flex-col" style={{ padding: "10mm 12mm 0" }}>
            <header className="flex items-start justify-between gap-6">
              <div className="flex gap-3">
                <img src={d.company.logo_url} alt="NR Enterprise OPC" crossOrigin="anonymous" style={{ height: 64, width: 64, objectFit: "contain" }} />
                <div><p style={{ fontSize: 17, fontWeight: 700, color: GREEN }}>{d.company.company_name}</p>
                  <p style={{ maxWidth: "82mm", color: MUTED }}>{d.company.address}</p>
                  <p style={{ color: MUTED }}>{d.company.phones.join(" · ")}</p>
                  <p style={{ color: MUTED }}>{d.company.emails.join(" · ")}{d.company.bin ? ` · BIN: ${d.company.bin}` : ""}</p></div>
              </div>
              <div style={{ textAlign: "right" }}>
                <p style={{ fontSize: 21, fontWeight: 800, letterSpacing: 1.5, color: GREEN, lineHeight: 1.1 }}>{d.title}</p>
                <div style={{ marginTop: 8, display: "inline-block", background: SOFT, borderLeft: `4px solid ${GOLD}`, padding: "6px 12px", textAlign: "left", minWidth: "52mm" }}>
                  <p>No: <b>{d.number}</b></p><p>Date: <b>{fmtDate(d.date)}</b></p>
                  {d.due !== undefined && <p>{d.title === "QUOTATION" ? "Delivery" : d.title.includes("PURCHASE") ? "Expected" : "Due"}: <b>{fmtDate(d.due)}</b></p>}
                  {d.terms && <p>Terms: <b>{d.terms}</b></p>}
                </div>
              </div>
            </header>

            <section className="mt-5 grid grid-cols-2 gap-4">
              <div style={{ background: SOFT, borderRadius: 8, padding: "10px 12px" }}>
                <p style={lbl}>{d.partyLabel ?? "Bill to"}</p>
                <p style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }} lang="bn">{d.customer.name}</p>
                <p style={{ color: MUTED }}>{d.customer.billing_address ?? d.customer.area ?? ""}</p>
                <p style={{ color: MUTED }}>{[d.customer.phone, d.customer.bin ? `BIN: ${d.customer.bin}` : null].filter(Boolean).join(" · ")}</p>
              </div>
              <div style={{ background: SOFT, borderRadius: 8, padding: "10px 12px" }}>
                <p style={lbl}>Details</p>
                {d.refs.buyer_ref && <p>Buyer: <b>{d.refs.buyer_ref}</b></p>}{d.refs.po_no && <p>PO: <b>{d.refs.po_no}</b></p>}{d.refs.style_no && <p>Style: <b>{d.refs.style_no}</b></p>}
                {d.extra?.map(([k, v]) => <p key={k}><span style={{ color: MUTED }}>{k}:</span> <b>{v}</b></p>)}
                {!d.refs.buyer_ref && !d.refs.po_no && !d.refs.style_no && !d.extra && <p style={{ color: MUTED }}>—</p>}
              </div>
            </section>

            {d.lines && (
              <table className="mt-5 w-full" style={{ borderCollapse: "collapse" }}>
                <thead><tr style={{ background: GREEN, color: "#fff", textAlign: "left" }}>
                  <th style={{ padding: "7px 8px", width: 28 }}>#</th><th style={{ padding: "7px 8px" }}>Item</th>{d.partial ? <><th style={{ padding: "7px 8px", textAlign: "right" }}>Order Qty</th><th style={{ padding: "7px 8px", textAlign: "right" }}>Delivery Qty</th><th style={{ padding: "7px 8px" }}>Unit</th><th style={{ padding: "7px 8px", textAlign: "right" }}>Total Delivery Qty</th><th style={{ padding: "7px 8px", textAlign: "right" }}>Pending</th></> : <><th style={{ padding: "7px 8px", textAlign: "right" }}>Qty</th><th style={{ padding: "7px 8px" }}>Unit</th></>}
                  {d.priced && <><th style={{ padding: "7px 8px", textAlign: "right" }}>Rate</th><th style={{ padding: "7px 8px", textAlign: "right" }}>Amount</th></>}</tr></thead>
                <tbody>{d.lines.map((l, i) => (
                  <tr key={i} style={{ background: i % 2 ? SOFT : "#fff", borderBottom: "1px solid #ece8dc" }}>
                    <td style={{ padding: "6px 8px" }}>{i + 1}</td>
                    <td style={{ padding: "6px 8px" }} lang="bn">{itemLabel(l)}{l.discount_percent && Number(l.discount_percent) > 0 ? ` (−${Number(l.discount_percent)}%)` : ""}</td>
                    {d.partial ? <>
                      <td style={{ padding: "6px 8px", textAlign: "right" }}>{formatQty(l.ordered_qty ?? "0")}</td><td style={{ padding: "6px 8px", textAlign: "right", fontWeight: 600 }}>{formatQty(l.quantity)}</td><td style={{ padding: "6px 8px" }}>{l.unit_code}</td>
                      <td style={{ padding: "6px 8px", textAlign: "right" }}>{formatQty(l.delivered_to_date ?? "0")}</td><td style={{ padding: "6px 8px", textAlign: "right", fontWeight: 600 }}>{formatQty(l.balance_qty ?? "0")}</td></> : <>
                      <td style={{ padding: "6px 8px", textAlign: "right" }}>{formatQty(l.quantity)}</td><td style={{ padding: "6px 8px" }}>{l.unit_code}</td></>}
                    {d.priced && <><td style={{ padding: "6px 8px", textAlign: "right" }}>{formatBDT(l.rate, { decimals: true }).replace("৳ ", "")}</td><td style={{ padding: "6px 8px", textAlign: "right", fontWeight: 600 }}>{formatBDT(l.amount, { decimals: true }).replace("৳ ", "")}</td></>}
                  </tr>))}</tbody>
                <tfoot><tr style={{ borderTop: `2px solid ${GREEN}`, fontWeight: 700 }}>
                  {d.partial && d.lines ? <>
                    <td colSpan={2} style={{ padding: "7px 8px", textAlign: "right" }}>Total</td><td style={{ padding: "7px 8px", textAlign: "right" }}>{formatQty(addQty(...d.lines.map((l) => l.ordered_qty ?? "0")))}</td><td style={{ padding: "7px 8px", textAlign: "right" }}>{formatQty(totalQty ?? "0")}</td><td />
                    <td style={{ padding: "7px 8px", textAlign: "right" }}>{formatQty(addQty(...d.lines.map((l) => l.delivered_to_date ?? "0")))}</td><td style={{ padding: "7px 8px", textAlign: "right" }}>{formatQty(addQty(...d.lines.map((l) => l.balance_qty ?? "0")))}</td></> : <>
                    <td colSpan={2} style={{ padding: "7px 8px", textAlign: "right" }}>Total Qty</td><td style={{ padding: "7px 8px", textAlign: "right" }}>{formatQty(totalQty ?? "0")}</td><td colSpan={d.priced ? 3 : 1} /></>}
                </tr></tfoot>
              </table>
            )}

            {(tot || d.words) && (
              <section className="mt-5 flex justify-between gap-6">
                <div style={{ maxWidth: "98mm" }}>
                  {d.words && <p><span style={{ color: MUTED }}>In words (BDT):</span> <b>{d.words}</b></p>}
                  {d.company.bank_details && d.title !== "DELIVERY CHALLAN" && <p className="mt-2 whitespace-pre-line" style={{ color: MUTED }}>{d.company.bank_details}</p>}
                </div>
                {tot && <table style={{ width: "74mm", borderCollapse: "collapse" }}><tbody>
                  <tr><td style={{ padding: "4px 6px" }}>Subtotal</td><td style={{ padding: "4px 6px", textAlign: "right" }}>{formatBDT(tot.subtotal, { decimals: true })}</td></tr>
                  {toScaled(tot.discount) > 0n && <tr><td style={{ padding: "4px 6px" }}>Discount</td><td style={{ padding: "4px 6px", textAlign: "right" }}>−{formatBDT(tot.discount, { decimals: true })}</td></tr>}
                  {tot.tax_amount !== undefined && toScaled(tot.tax_amount) > 0n && <tr><td style={{ padding: "4px 6px" }}>VAT{tot.tax_rate && toScaled(tot.tax_rate) > 0n ? ` ${tot.tax_rate}%` : ""}</td><td style={{ padding: "4px 6px", textAlign: "right" }}>{formatBDT(tot.tax_amount, { decimals: true })}</td></tr>}
                  <tr style={{ background: SOFT, fontWeight: 700 }}><td style={{ padding: "6px", borderTop: `2px solid ${GREEN}` }}>TOTAL (৳)</td><td style={{ padding: "6px", textAlign: "right", borderTop: `2px solid ${GREEN}` }}>{formatBDT(tot.total, { decimals: true })}</td></tr>
                  {tot.paid !== undefined && <tr><td style={{ padding: "4px 6px" }}>{d.paidLabel ?? "Paid"}</td><td style={{ padding: "4px 6px", textAlign: "right" }}>{formatBDT(tot.paid, { decimals: true })}</td></tr>}
                  {tot.balance !== undefined && <tr style={{ background: GREEN, color: "#fff", fontWeight: 800 }}><td style={{ padding: "7px 6px" }}>{d.balanceLabel ?? "BALANCE DUE"}</td><td style={{ padding: "7px 6px", textAlign: "right" }}>{formatBDT(tot.balance, { decimals: true })}</td></tr>}
                </tbody></table>}
              </section>
            )}

            <div className="flex-1" />
            <div className="mt-14 flex items-end justify-between gap-6">
              <p style={{ width: 150, borderTop: `1px solid ${INK}`, paddingTop: 4, textAlign: "center" }}>{d.signLeft}</p>
              <p style={{ width: 150, borderTop: `1px solid ${INK}`, paddingTop: 4, textAlign: "center" }}>{d.signRight}</p>
            </div>
          </div>
          {/* footer band */}
          <footer style={{ marginTop: 16 }}>
            <div style={{ background: GOLD, height: 4 }} />
            <div className="flex items-center justify-between gap-4" style={{ background: GREEN, color: "#fff", padding: "9px 12mm", fontSize: 10.5 }}>
              <span style={{ fontWeight: 600 }}>{d.company.footer || "Thank you for your business."}</span>
              <span style={{ opacity: 0.9 }}>{d.company.phones[0] ?? ""}{d.company.emails[0] ? ` · ${d.company.emails[0]}` : ""}</span>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}
