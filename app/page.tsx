import Catalogue from "@/components/services/Catalogue";
import { display, catalogue } from "@/lib/services/catalogue";
export const metadata = { alternates: { canonical: "/" } };
export const dynamic = "force-dynamic";
import Navbar from "@/components/layout/Navbar";
import Hero from "@/components/hero/Hero";
import HeroTrustStrip from "@/components/hero/HeroTrustStrip";
import TrustBar from "@/components/common/TrustBar";
import Services from "@/components/services/Services";
import AboutPreview from "@/components/about/AboutPreview";
import BeforeAfter from "@/components/before-after/BeforeAfter";
import Testimonials from "@/components/testimonials/Testimonials";
import Faq from "@/components/faq/Faq";
import Appointment from "@/components/booking/Appointment";
import Contact from "@/components/contact/Contact";
import Footer from "@/components/layout/Footer";

export default async function Home() {
  const rows = await catalogue();
  const options = display()
    ? {
        brands: [...new Set(rows.flatMap((r) => r.makes))].sort(),
        categories: [
          ...new Set(rows.map((r) => r.category).filter(Boolean)),
        ].sort(),
      }
    : undefined;
  return (
    <>
      <Navbar />
      <main className="flex-1 w-full flex flex-col">
        <Hero options={options} />
        {process.env.BUSINESS_CLAIMS_VERIFIED === "true" && <HeroTrustStrip />}
        {process.env.BUSINESS_CLAIMS_VERIFIED === "true" && <TrustBar />}
        {display() ? <Catalogue home /> : <Services />}
        <AboutPreview />
        <BeforeAfter />
        {process.env.BUSINESS_CLAIMS_VERIFIED === "true" && <Testimonials />}
        <Faq />
        <Appointment />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
