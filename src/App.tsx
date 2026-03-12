import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './App.css';
import { Navigation } from './sections/Navigation';
import { Hero } from './sections/Hero';
import { Vendors } from './sections/Vendors';
import { Categories } from './sections/Categories';
import { HowItWorks } from './sections/HowItWorks';
import { Testimonials } from './sections/Testimonials';
import { CTA } from './sections/CTA';
import { Footer } from './sections/Footer';
import { ChatPage } from '@/pages/ChatPage';

function HomePage() {
  return (
    <>
      <Navigation />
      <main>
        <Hero />
        <Vendors />
        <Categories />
        <HowItWorks />
        <Testimonials />
        <CTA />
      </main>
      <Footer />
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-background">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/chat" element={<ChatPage />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;
