import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Download, HandCoins, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/nre/EmptyState";
import { LoadingSkeleton } from "@/components/nre/LoadingSkeleton";
import { PageHeader } from "@/components/nre/PageHeader";
import { PaymentDialog } from "@/components/sales/InvoiceDialogs";
import { SupplierPaymentDialog } from "@/components/purchases/PurchaseDialogs";
import { useCatalogueAccess } from "@/components/catalogue/shared";
import { adminApi } from "@/lib/api";
import { addMoney, formatBDT, toScaled } from "@/lib/money";
import { noIndexPageHead } from "@/lib/seo";
import type { Invoice, InvoiceDetail, PurchaseOrder } from "@/lib/types";

export const Route = createFileRoute("/admin/dues")({
  head: () => noIndexPageHead("Dues — NR Enterprise OPC Admin", "See who owes how much, invoice by invoice, and collect or pay dues."),
  component: DuesPage,
});

const monthEnd = (ym: string) => { const [y, m] = ym.split("-").map(Number) as [number, number]; return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
const thisMonth = () => new Date().toISOString().slice(0, 7);

function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }));
  a.download = `${name}.csv`; a.click(); URL.revokeObjectURL(a.href);
}

interface Group<T> { key: string; name: string; rows: T[]; due: string }
function group<T>(rows: T[], keyOf: (r: T) => [string, string], dueOf: (r: T) => string): Group<T>[] {
  const map = new Map<string, Group<T>>();
  for (const r of rows) { const [k, name] = keyOf(r); const g = map.get(k) ?? { key: k, name, rows: [], due: "0.00" }; g.rows.push(r); map.set(k, g); }
  return [...map.values()].map((g) => ({ ...g, due: addMoney(...g.rows.map(dueOf)) })).sort((a, b) => Number(b.due) - Number(a.due));
}

function DuesPage() {
  const { userId, role, ready, canEdit, invalidate } = useCatalogueAccess();
  const [month, setMonth] = useState(thisMonth());
  const [allTime, setAllTime] = useState(false);
  const [term, setTerm] = useState("");
  const upTo = allTime ? "" : monthEnd(month);

  const inv = useQuery({
    queryKey: ["admin", userId, role, "dues", "invoices", upTo], enabled: ready,
    queryFn: async () => {
      const q = { per_page: 100, ...(upTo ? { to: upTo } : {}) };
      const [a, b] = await Promise.all([adminApi.invoices({ ...q, status: "due" }), adminApi.invoices({ ...q, status: "partial" })]);
      return [...a.data, ...b.data].filter((i) => toScaled(i.balance) > 0n).sort((x, y) => x.invoice_date.localeCompare(y.invoice_date));
    },
  });
  const pos = useQuery({
    queryKey: ["admin", userId, role, "dues", "purchases", upTo], enabled: ready && canEdit,
    queryFn: async () => (await adminApi.purchases({ per_page: 100, has_due: 1, ...(upTo ? { to: upTo } : {}) })).data,
  });
  const [collect, setCollect] = useState<InvoiceDetail | null>(null);
  const [pay, setPay] = useState<PurchaseOrder | null>(null);
  const [quick, setQuick] = useState("");

  const t = term.trim().toLowerCase();
  const invRows = useMemo(() => (inv.data ?? []).filter((i) => !t || `${i.invoice_no} ${i.customer_name}`.toLowerCase().includes(t)), [inv.data, t]);
  const poRows = useMemo(() => (pos.data ?? []).filter((p) => !t || `${p.po_no} ${p.supplier_name} ${p.bill_no ?? ""}`.toLowerCase().includes(t)), [pos.data, t]);
  const custGroups = group(invRows, (i) => [String(i.customer_id), i.customer_name], (i) => i.balance);
  const supGroups = group(poRows, (p) => [String(p.supplier_id), p.supplier_name], (p) => p.due);
  const custTotal = addMoney(...invRows.map((i) => i.balance));
  const supTotal = addMoney(...poRows.map((p) => p.due));

  const openInvoice = async (id: number) => {
    try { setCollect(await adminApi.invoice(id)); } catch { toast.error("Could not open this invoice."); }
  };
  const done = async () => { await invalidate(); };
  const quickPick = (inv.data ?? []).find((i) => String(i.id) === quick);

  const label = allTime ? "all time" : `up to ${monthEnd(month)}`;
  const toolbar = (
    <div className="mb-4 flex flex-wrap items-end gap-3 rounded-2xl border bg-card p-4">
      <label className="text-sm font-medium">Month end
        <Input type="month" className="mt-1 w-44" value={month} disabled={allTime} onChange={(e) => e.target.value && setMonth(e.target.value)} aria-label="Month" />
      </label>
      <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={allTime} onChange={(e) => setAllTime(e.target.checked)} /> Show everything</label>
      <Input className="w-full sm:w-64" placeholder="Search invoice no., party, bill…" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search dues" />
    </div>
  );

  return (
    <>
      <PageHeader title="Dues" description="Who owes how much, invoice by invoice. Collect or pay from here — reports update automatically." />
      {toolbar}
      <Tabs defaultValue="customers">
        <TabsList className="mb-4"><TabsTrigger value="customers">Customer dues (invoices)</TabsTrigger>{canEdit && <TabsTrigger value="suppliers">Supplier dues (purchase orders)</TabsTrigger>}</TabsList>

        <TabsContent value="customers" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">Total to collect ({label})</p><p className="mt-1 text-2xl font-bold tabular-nums" data-testid="cust-due-total">{formatBDT(custTotal, { decimals: true })}</p></div>
            <div className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">Customers owing</p><p className="mt-1 text-2xl font-bold">{custGroups.length}</p></div>
            <div className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">Invoices unpaid</p><p className="mt-1 text-2xl font-bold">{invRows.length}</p></div>
          </div>
          <div className="flex flex-wrap items-end gap-2 rounded-2xl border bg-secondary/5 p-4">
            <label className="min-w-64 flex-1 text-sm font-medium">Collect a due — choose invoice number
              <select className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm" value={quick} onChange={(e) => setQuick(e.target.value)} aria-label="Choose invoice to collect">
                <option value="">Select invoice…</option>
                {(inv.data ?? []).map((i) => <option key={i.id} value={i.id}>{i.invoice_no} · {i.customer_name} · due {formatBDT(i.balance, { decimals: true })}</option>)}
              </select>
            </label>
            <Button disabled={!quickPick} onClick={() => quickPick && void openInvoice(quickPick.id)}><HandCoins className="size-4" /> Collect due</Button>
            <Button variant="outline" disabled={!invRows.length} onClick={() => downloadCsv(`nr-customer-dues-${allTime ? "all" : month}`, [["Customer", "Invoice", "Date", "Due date", "Total", "Paid", "Due"], ...invRows.map((i: Invoice) => [i.customer_name, i.invoice_no, i.invoice_date, i.due_date ?? "", i.total, i.paid, i.balance])])}><Download className="size-4" /> CSV</Button>
          </div>
          {inv.isLoading ? <LoadingSkeleton rows={5} /> : custGroups.length === 0 ? <EmptyState title="No customer dues" description="Nothing is owed for this period." /> : custGroups.map((g) => (
            <section key={g.key} className="overflow-hidden rounded-2xl border bg-card">
              <div className="flex items-center justify-between gap-3 bg-muted/60 px-4 py-3"><h3 className="font-semibold">{g.name}</h3><p className="text-sm">Total due <b className="ml-1 text-base tabular-nums text-destructive">{formatBDT(g.due, { decimals: true })}</b></p></div>
              <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="p-3">Invoice</th><th className="p-3">Date</th><th className="p-3 text-right">Total</th><th className="p-3 text-right">Paid</th><th className="p-3 text-right">Due</th><th className="p-3" /></tr></thead>
                <tbody>{g.rows.map((i) => (
                  <tr key={i.id} className="border-t">
                    <td className="p-3"><Link to="/admin/invoices/$invoiceId" params={{ invoiceId: String(i.id) }} className="font-mono font-semibold hover:underline">{i.invoice_no}</Link></td>
                    <td className="p-3">{i.invoice_date}</td>
                    <td className="p-3 text-right tabular-nums">{formatBDT(i.total, { decimals: true })}</td>
                    <td className="p-3 text-right tabular-nums">{formatBDT(i.paid, { decimals: true })}</td>
                    <td className="p-3 text-right font-semibold tabular-nums">{formatBDT(i.balance, { decimals: true })}</td>
                    <td className="p-3 text-right"><Button size="sm" onClick={() => void openInvoice(i.id)}>Collect</Button></td>
                  </tr>))}</tbody>
              </table></div>
            </section>))}
        </TabsContent>

        {canEdit && <TabsContent value="suppliers" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">Total to pay ({label})</p><p className="mt-1 text-2xl font-bold tabular-nums" data-testid="sup-due-total">{formatBDT(supTotal, { decimals: true })}</p></div>
            <div className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">Suppliers to pay</p><p className="mt-1 text-2xl font-bold">{supGroups.length}</p></div>
            <div className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">Purchase orders unpaid</p><p className="mt-1 text-2xl font-bold">{poRows.length}</p></div>
          </div>
          <div className="flex justify-end"><Button variant="outline" disabled={!poRows.length} onClick={() => downloadCsv(`nr-supplier-dues-${allTime ? "all" : month}`, [["Supplier", "PO", "Bill no.", "Date", "Total", "Paid", "Due"], ...poRows.map((p) => [p.supplier_name, p.po_no, p.bill_no ?? "", p.order_date, p.total, p.paid, p.due])])}><Download className="size-4" /> CSV</Button></div>
          {pos.isLoading ? <LoadingSkeleton rows={5} /> : supGroups.length === 0 ? <EmptyState title="No supplier dues" description="No purchase order has an unpaid balance for this period." /> : supGroups.map((g) => (
            <section key={g.key} className="overflow-hidden rounded-2xl border bg-card">
              <div className="flex items-center justify-between gap-3 bg-muted/60 px-4 py-3"><h3 className="font-semibold">{g.name}</h3><p className="text-sm">Total due <b className="ml-1 text-base tabular-nums text-destructive">{formatBDT(g.due, { decimals: true })}</b></p></div>
              <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="p-3">PO</th><th className="p-3">Bill no.</th><th className="p-3">Date</th><th className="p-3 text-right">Total</th><th className="p-3 text-right">Advance / paid</th><th className="p-3 text-right">Due</th><th className="p-3" /></tr></thead>
                <tbody>{g.rows.map((p) => (
                  <tr key={p.id} className="border-t">
                    <td className="p-3"><Link to="/admin/purchases/$purchaseId" params={{ purchaseId: String(p.id) }} className="font-mono font-semibold hover:underline">{p.po_no}</Link></td>
                    <td className="p-3">{p.bill_no ?? "—"}</td><td className="p-3">{p.order_date}</td>
                    <td className="p-3 text-right tabular-nums">{formatBDT(p.total, { decimals: true })}</td>
                    <td className="p-3 text-right tabular-nums">{formatBDT(p.paid, { decimals: true })}</td>
                    <td className="p-3 text-right font-semibold tabular-nums">{formatBDT(p.due, { decimals: true })}</td>
                    <td className="p-3 text-right"><Button size="sm" onClick={() => setPay(p)}><Wallet className="size-4" /> Pay</Button></td>
                  </tr>))}</tbody>
              </table></div>
            </section>))}
        </TabsContent>}
      </Tabs>

      {collect && <PaymentDialog open onOpenChange={(o) => { if (!o) setCollect(null); }} invoice={collect} onDone={done} />}
      {pay && <SupplierPaymentDialog open onOpenChange={(o) => { if (!o) setPay(null); }} supplierId={pay.supplier_id} supplierName={pay.supplier_name} payable={pay.due} purchases={[pay]} defaultPurchaseId={pay.id} onDone={done} />}
    </>
  );
}
