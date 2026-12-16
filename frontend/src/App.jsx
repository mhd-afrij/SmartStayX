import React, { useEffect, useState, Suspense, lazy } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import BackToTop from './components/BackToTop';
import ChatBot from './components/ChatBot';
import ErrorBoundary from './components/ErrorBoundary';
import Home from './pages/Home';
const LocationOverview = lazy(() => import('./pages/LocationOverview'));
import AllRooms from './pages/AllRooms';
import RoomDetails from './pages/RoomDetails';
import MyBookings from './pages/MyBookings';
import About from './pages/About';
import Experience from './pages/Experience';
import HotelReg from './components/HotelReg';
import Layout from './owner/pages/Layout.jsx';
import Dashboard from './owner/pages/Dashboard';
import HotelManagement from './owner/pages/HotelManagement';
import AddRoom from './owner/pages/rooms/AddRoom';
import ListRoom from './owner/pages/rooms/ListRoom';
import ManageOffers from './owner/pages/ManageOffers';
import PaymentManagement from './owner/pages/PaymentManagement';
import StaffManagement from './owner/pages/StaffManagement';
import ServiceManagement from './owner/pages/ServiceManagement';
import ReviewsManagement from './owner/pages/ReviewsManagement';
import TestimonialsManagement from './owner/pages/TestimonialsManagement';
import DestinationManagement from './owner/pages/DestinationManagement';
import FrontDesk from './owner/pages/FrontDesk';
import Housekeeping from './owner/pages/Housekeeping';
import Pricing from './owner/pages/Pricing';
import Reports from './owner/pages/Reports';
import Analytics from './owner/pages/Analytics';
import { Toaster } from 'react-hot-toast';
import { useAppContext } from "./context/useAppContext";
import { motion } from 'framer-motion';

const TripPlanner = lazy(() => import('./pages/TripPlanner'));
const Blog = lazy(() => import('./pages/Blog'));
const GuestHub = lazy(() => import('./pages/GuestHub'));
const HotelTypes = lazy(() => import('./pages/HotelTypes'));
const AdminCatalog = lazy(() => import('./pages/AdminCatalog'));

// App — Root layout with navbar, routes, footer, chatbot, and scroll progress bar
const App = () => {
  const location = useLocation();
  const { showHotelReg } = useAppContext();
  const isOwnerPath = location.pathname.toLowerCase().startsWith('/owner'); // Check if the path starts with '/owner' (case-insensitive)
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const progress = total > 0 ? (window.scrollY / total) * 100 : 0;
      setScrollProgress(Math.min(100, Math.max(0, progress)));
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className={isOwnerPath ? 'relative' : 'relative legacy-dark dark min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)] overflow-x-hidden'}>
      <Toaster />

      {/* Scroll progress indicator — public pages only (owner console scrolls its own main) */}
      {!isOwnerPath && (
        <div className='fixed left-0 top-0 z-[70] h-1 w-full bg-adaptive/10'>
          <motion.div
            className='h-full bg-gold'
            style={{ width: `${scrollProgress}%` }}
          />
        </div>
      )}
      
      {/* Shared layout for public pages */}
      {!isOwnerPath && <Navbar />}  {/* Show Navbar only on non-owner paths */}
      
      {showHotelReg && <HotelReg />} {/* Show HotelReg if `showHotelReg` is true */}
      
       {/* Route content */}
      <main id='main-content' className='flex-1 min-h-[70vh] w-full'>
        <ErrorBoundary>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/location-overview" element={
            <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[#070B14] text-[#94A3B8]">Loading Location Overview...</div>}>
              <LocationOverview />
            </Suspense>
          } />
          <Route path="/rooms" element={<AllRooms />} />
          <Route path='/rooms/:id' element={<RoomDetails />} />
          <Route path="/my-bookings" element={<MyBookings />} />
          <Route path="/my-account" element={
            <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-ink"><div className="h-8 w-8 animate-spin rounded-full border-2 border-gold border-t-transparent" /></div>}>
              <GuestHub />
            </Suspense>
          } />
          <Route path="/about" element={<About />} />
          <Route path="/trip-planner" element={
            <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-ink"><div className="h-8 w-8 animate-spin rounded-full border-2 border-gold border-t-transparent" /></div>}>
              <TripPlanner />
            </Suspense>
          } />
          <Route path="/experience" element={<Experience />} />
          <Route path="/blog" element={
            <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-ink"><div className="h-8 w-8 animate-spin rounded-full border-2 border-gold border-t-transparent" /></div>}>
              <Blog />
            </Suspense>
          } />

          {/* Owner dashboard layout and nested routes */}
          <Route path='/Owner' element={<Layout />}>
            <Route index element={<Dashboard />} />  {/* Default owner dashboard */}
            <Route path='hotel-management' element={<HotelManagement />} />
            <Route path='add-room' element={<AddRoom />} />
            <Route path='list-room' element={<ListRoom />} />
            <Route path='offers' element={<ManageOffers />} />
            <Route path='payments' element={<PaymentManagement />} />
            <Route path='staff-management' element={<StaffManagement />} />
            <Route path='service-management' element={<ServiceManagement />} />
            <Route path='reviews' element={<ReviewsManagement />} />
            <Route path='testimonials' element={<TestimonialsManagement />} />
            <Route path='destinations' element={<DestinationManagement />} />
            <Route path='front-desk' element={<FrontDesk />} />
            <Route path='housekeeping' element={<Housekeeping />} />
            <Route path='pricing' element={<Pricing />} />
            <Route path='reports' element={<Reports />} />
            <Route path='analytics' element={<Analytics />} />
          </Route>
          <Route path="/hotel-types" element={<Suspense fallback={null}><HotelTypes /></Suspense>} />
          <Route path="/admin/catalog" element={<Suspense fallback={null}><AdminCatalog /></Suspense>} />
        </Routes>
        </ErrorBoundary>
      </main>
      
      {/* Footer on public pages only */}
      {!isOwnerPath && <Footer />}
      
      {/* Back to top button */}
      {!isOwnerPath && <BackToTop />}

      {/* AI Concierge chatbot */}
      {!isOwnerPath && <ChatBot />}
    </div>
  );
};

export default App;
