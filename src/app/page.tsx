import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { PatchclaspWorkbench } from "@/components/PatchclaspWorkbench";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <PatchclaspWorkbench />
      </main>
      <SiteFooter />
    </>
  );
}
