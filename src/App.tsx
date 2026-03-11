import './App.css';
import { Navigation } from './sections/Navigation';
import { Hero } from './sections/Hero';
import { AIChat } from './sections/AIChat';
import { Vendors } from './sections/Vendors';
import { Categories } from './sections/Categories';
import { HowItWorks } from './sections/HowItWorks';
import { Testimonials } from './sections/Testimonials';
import { CTA } from './sections/CTA';
import { Footer } from './sections/Footer';

function App() {
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main>
        <Hero />
        <AIChat />
        <Vendors />
        <Categories />
        <HowItWorks />
        <Testimonials />
        <CTA />
      </main>
      <Footer />
    </div>
  );
}

export default App;
