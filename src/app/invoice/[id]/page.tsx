import Link from "next/link";
import type { Metadata } from "next";
import { getInvoice, invoiceAmount } from "@/lib/flutterwave";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "RADARCharts invoice",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ id: string }> };

export default async function InvoicePage({ params }: Props) {
  const { id } = await params;
  let invoice = null;
  try {
    invoice = await getInvoice(id);
  } catch {
    invoice = null;
  }

  if (!invoice) {
    return (
      <main className="min-h-screen bg-paper px-4 py-24 text-ink md:px-8">
        <div className="mx-auto max-w-3xl">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">(Invoice)</p>
          <h1 className="display mt-4 text-4xl">Invoice not found.</h1>
          <p className="mt-4 font-mono text-sm text-muted-foreground">
            Check the link in your email, or contact <a className="underline" href="mailto:music@radarcharts.net">music@radarcharts.net</a>.
          </p>
          <Link href="/rate-card" className="mt-8 inline-block font-mono text-xs font-bold uppercase tracking-widest underline">← Back to the rate card</Link>
        </div>
      </main>
    );
  }

  const paid = invoice.status === "paid";

  return (
    <main className="min-h-screen bg-paper px-4 py-16 text-ink md:px-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-border pb-8">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">RADARCharts by REM</p>
            <h1 className="display mt-3 text-4xl">Invoice</h1>
            <p className="mt-2 font-mono text-sm">{invoice.number}</p>
          </div>
          <span className={`border-2 px-4 py-2 font-mono text-xs font-bold uppercase tracking-widest ${paid ? "border-ink bg-ink text-paper" : "border-border"}`}>
            {paid ? "Paid" : invoice.status}
          </span>
        </div>

        <dl className="mt-8 grid gap-6 font-mono text-sm md:grid-cols-2">
          <div>
            <dt className="text-xs uppercase tracking-widest text-muted-foreground">Billed to</dt>
            <dd className="mt-2">{invoice.customerName}</dd>
            <dd className="text-muted-foreground">{invoice.customerEmail}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-widest text-muted-foreground">Issued</dt>
            <dd className="mt-2">{new Date(invoice.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</dd>
            {invoice.paidAt && (
              <>
                <dt className="mt-4 text-xs uppercase tracking-widest text-muted-foreground">Paid</dt>
                <dd className="mt-1">{new Date(invoice.paidAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</dd>
              </>
            )}
          </div>
        </dl>

        <table className="mt-10 w-full border-collapse font-mono text-sm">
          <thead>
            <tr className="border-b-2 border-border text-left text-xs uppercase tracking-widest text-muted-foreground">
              <th className="py-3">Service</th>
              <th className="py-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-hairline">
              <td className="py-4">{invoice.serviceName}</td>
              <td className="py-4 text-right">{invoice.currency} {invoiceAmount(invoice)}</td>
            </tr>
            <tr>
              <td className="py-4 text-right font-bold uppercase tracking-widest">Total</td>
              <td className="py-4 text-right text-lg font-bold">{invoice.currency} {invoiceAmount(invoice)}</td>
            </tr>
          </tbody>
        </table>

        {invoice.note && (
          <p className="mt-8 whitespace-pre-line font-mono text-sm text-muted-foreground">{invoice.note}</p>
        )}

        <div className="mt-10 border-t-2 border-border pt-6 font-mono text-xs uppercase tracking-widest text-muted-foreground">
          <p>Reference: {invoice.txRef}</p>
          <p className="mt-2">hello@radarcharts.net · radarcharts.net</p>
        </div>

        <Link href="/rate-card" className="mt-10 inline-block font-mono text-xs font-bold uppercase tracking-widest underline">← Back to the rate card</Link>
      </div>
    </main>
  );
}
