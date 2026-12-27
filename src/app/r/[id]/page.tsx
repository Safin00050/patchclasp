import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ReceiptDetailClient } from "@/components/ReceiptDetailClient";
import { getReceipt } from "@/lib/store";
import { verifySignedReceipt } from "@/lib/receipt";

export const dynamic = "force-dynamic";

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const receipt = await getReceipt(id);
  const verification = receipt ? verifySignedReceipt(receipt) : null;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-10 sm:px-6 lg:px-10">
        <ReceiptDetailClient receipt={receipt} verification={verification} id={id.replace(/[^a-zA-Z0-9]/g, "")} />
      </main>
      <SiteFooter />
    </>
  );
}
