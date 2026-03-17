import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './App.css';
import { AuthProvider } from '@/contexts/AuthContext';
import { Navigation } from './sections/Navigation';
import { Hero } from './sections/Hero';
import { Vendors } from './sections/Vendors';
import { Categories } from './sections/Categories';
import { HowItWorks } from './sections/HowItWorks';
import { Testimonials } from './sections/Testimonials';
import { CTA } from './sections/CTA';
import { Footer } from './sections/Footer';
import { ChatPage } from '@/pages/ChatPage';
import { TenderExtractPage } from '@/pages/TenderExtractPage';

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
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-background">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/tender-extract" element={<TenderExtractPage />} />
          </Routes>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
