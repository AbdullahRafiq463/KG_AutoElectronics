import { Suspense } from "react";
import type { Metadata } from "next";
import ServicesClientPage from "@/components/services/ServicesClientPage";
import Catalogue, { type Query } from "@/components/services/Catalogue";
import { display } from "@/lib/services/catalogue";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";

export const dynamic="force-dynamic";
export const metadata: Metadata = {
  title: "Professional Auto Electronics Repairs | KG Auto Electronics",
  description:
    "Specialists in Mercedes, BMW, Audi, VW, Volvo, Ford, Jaguar and Land Rover electronic repairs including clock springs, ABS modules, instrument clusters, dashboards, LED taillights and ECUs.",
  keywords: [
    "auto electronics repair",
    "mercedes clock spring repair",
    "bmw squib slip ring fix",
    "audi abs module rebuild",
    "ford instrument cluster repair",
    "mercedes led tail light fix",
    "volvo bcm repair",
    "ecu remapping and bench repair",
    "auto electronics oldham",
  ],
  openGraph: {
    title: "Professional Auto Electronics Repairs | KG Auto Electronics",
    description:
      "Specialists in Mercedes, BMW, Audi, VW, Volvo, Ford, Jaguar and Land Rover electronic repairs including clock springs, ABS modules, instrument clusters, dashboards, LED taillights and ECUs.",
    url: "https://kgautoelectronics.com/services",
    siteName: "KG Auto Electronics",
    locale: "en_GB",
    type: "website",
    images: [
      {
        url: "https://kgautoelectronics.com/images/hero_car.png",
        width: 1200,
        height: 630,
        alt: "KG Auto Electronics Workshop & Diagnostic Bench",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Professional Auto Electronics Repairs | KG Auto Electronics",
    description:
      "Specialists in Mercedes, BMW, Audi, VW, Volvo, Ford, Jaguar and Land Rover electronic repairs.",
    images: ["https://kgautoelectronics.com/images/hero_car.png"],
  },
  alternates: {
    canonical: "https://kgautoelectronics.com/services",
  },
};

export default async function ServicesPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  if (display())
    return (
      <>
        <Navbar />
        <main className="pt-32">
          <h1 className="sr-only">Auto electronics repair services</h1>
          <Catalogue query={await searchParams} />
        </main>
        <Footer />
      </>
    );
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#090909]" />}>
      <ServicesClientPage />
    </Suspense>
  );
}
