import Link from "next/link";
import InboxReview from "@/features/inbox/InboxReview";

export const metadata = {
  title: "Invoice review",
};

export default function InboxPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-8">
        <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
          <Link href="/" className="transition hover:text-[var(--foreground)]">
            Portfolio
          </Link>
          <span>/</span>
          <span>Invoice review</span>
        </div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-indigo-700">Accounts payable</p>
        <h1 className="text-4xl leading-none">Invoice review</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Invoices emailed to your Gmail inbox. Confirm the amount, pick a property and
          category, then file each one as an expense with the attachment as its receipt.
        </p>
      </div>
      <InboxReview />
    </main>
  );
}
