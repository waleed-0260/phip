import TopBar from "@/components/TopBar";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import About from "@/components/About";
import HowItWorks from "@/components/HowItWorks";
import Audience from "@/components/Audience";
import Security from "@/components/Security";
import Faq from "@/components/Faq";
import Cta from "@/components/Cta";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <>
      <TopBar />
      <Header />
      <main id="main-content">
        <Hero />
        <About />
        <HowItWorks />
        <Audience />
        <Security />
        <Faq />
        <Cta />
      </main>
      <Footer />
    </>
  );
}
