import Link from "next/link";
import type { Metadata } from "next";
import { listCatalog } from "@/lib/rate-card-catalog";
import CheckoutForm from "./CheckoutForm";

export const metadata: Metadata = {
  title: "Pay RADARCharts invoice",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ service?: string }> };

export default async function CheckoutPage({ searchParams }: Props) {
  const params = await searchParams;
  const items = listCatalog();
  return (
    <main className="min-h-screen bg-paper px-4 py-16 text-ink md:px-8">
      <div className="mx-auto max-w-3xl">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">RADARCharts · Checkout</p>
        <h1 className="display mt-4 text-4xl">Pay by invoice.</h1>
        <p className="mt-4 max-w-2xl font-mono text-sm text-muted-foreground">
          Pick the service, enter your details, and Flutterwave will open a secure payment page.
          Your receipt appears at the invoice link after payment.
        </p>
        <CheckoutForm items={items} initialService={params.service || ""} />
        <Link href="/rate-card" className="mt-10 inline-block font-mono text-xs font-bold uppercase tracking-widest underline">← Back to the rate card</Link>
      </div>
    </main>
  );
}
