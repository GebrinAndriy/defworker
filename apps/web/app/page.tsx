import { MotionObserver } from "./components/motion-observer";
import { SiteNav } from "./components/site-nav";
import { Alerts } from "./landing/alerts";
import { Closing } from "./landing/closing";
import { Faq } from "./landing/faq";
import { Features } from "./landing/features";
import { Hero } from "./landing/hero";
import { Night } from "./landing/night";
import { Product } from "./landing/product";
import { StatusPages } from "./landing/status-pages";

export default function HomePage() {
  return (
    <>
      <SiteNav />
      <main id="main">
        <Hero />
        <Product />
        <Features />
        <StatusPages />
        <Alerts />
        <Night />
        <Faq />
      </main>
      <Closing />
      <MotionObserver />
    </>
  );
}
