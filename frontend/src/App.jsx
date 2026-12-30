import React, { useEffect, useState, Suspense, lazy } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import BackToTop from './components/BackToTop';
import ChatBot from './components/ChatBot';
import ErrorBoundary from './components/ErrorBoundary';
import Home from './pages/Home';
const CHUNK_RELOAD_KEY = 'smartstayx-chunk-reload';

const isChunkLoadError = (err) => {
  const msg = String(err?.message || err || '');
  return (
    err?.name === 'ChunkLoadError' ||
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed')
  );
};

const lazyWithRetry = (importer) =>
  lazy(() =>
    importer().catch((err) => {
      if (typeof window !== 'undefined' && isChunkLoadError(err)) {
        const alreadyReloaded = sessionStorage.getItem(CHUNK_RELOAD_KEY);
        if (!alreadyReloaded) {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
          window.location.reload();
          return new Promise(() => {});
        }
        sessionStorage.removeItem(CHUNK_RELOAD_KEY);
      }
      throw err;
    })
  );

const AllRooms = lazyWithRetry(() => import('./pages/AllRooms'));
const RoomDetails = lazyWithRetry(() => import('./pages/RoomDetails'));
const MyBookings = lazyWithRetry(() => import('./pages/MyBookings'));
const About = lazyWithRetry(() => import('./pages/About'));
const Experience = lazyWithRetry(() => import('./pages/Experience'));
const HotelReg = lazyWithRetry(() => import('./components/HotelReg'));
const Layout = lazyWithRetry(() => import('./owner/pages/Layout.jsx'));
const Dashboard = lazyWithRetry(() => import('./owner/pages/Dashboard'));
const HotelManagement = lazyWithRetry(() => import('./owner/pages/HotelManagement'));
const AddRoom = lazyWithRetry(() => import('./owner/pages/rooms/AddRoom'));
const ListRoom = lazyWithRetry(() => import('./owner/pages/rooms/ListRoom'));
const ManageOffers = lazyWithRetry(() => import('./owner/pages/ManageOffers'));
const PaymentManagement = lazyWithRetry(() => import('./owner/pages/PaymentManagement'));
const StaffManagement = lazyWithRetry(() => import('./owner/pages/StaffManagement'));
const ServiceManagement = lazyWithRetry(() => import('./owner/pages/ServiceManagement'));
const ReviewsManagement = lazyWithRetry(() => import('./owner/pages/ReviewsManagement'));
const TestimonialsManagement = lazyWithRetry(() => import('./owner/pages/TestimonialsManagement'));
const DestinationManagement = lazyWithRetry(() => import('./owner/pages/DestinationManagement'));
const FrontDesk = lazyWithRetry(() => import('./owner/pages/FrontDesk'));
const ReservationCalendar = lazyWithRetry(() => import('./owner/pages/ReservationCalendar'));
const Housekeeping = lazyWithRetry(() => import('./owner/pages/Housekeeping'));
const Pricing = lazyWithRetry(() => import('./owner/pages/Pricing'));
const Reports = lazyWithRetry(() => import('./owner/pages/Reports'));
const Analytics = lazyWithRetry(() => import('./owner/pages/Analytics'));
import { Toaster } from 'react-hot-toast';
import { useAppContext } from "./context/useAppContext";
import { motion } from 'framer-motion';

const TripPlanner = lazyWithRetry(() => import('./pages/TripPlanner'));
const Blog = lazyWithRetry(() => import('./pages/Blog'));
const GuestHub = lazyWithRetry(() => import('./pages/GuestHub'));
const HotelTypes = lazyWithRetry(() => import('./pages/HotelTypes'));
const AdminCatalog = lazyWithRetry(() => import('./pages/AdminCatalog'));

const RouteLoader = () => (
  <div className="flex min-h-screen items-center justify-center bg-ink">
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-gold border-t-transparent" />
  </div>
);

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
    <div className={isOwnerPath ? 'owner-shell relative min-h-dvh bg-[var(--bg)] text-[var(--text)]' : 'relative min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)] overflow-x-hidden'}>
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
      
      {showHotelReg && (
        <Suspense fallback={null}>
          <HotelReg />
        </Suspense>
      )} {/* Show HotelReg if `showHotelReg` is true */}
      
       {/* Route content */}
      <main id='main-content' className={isOwnerPath ? 'min-h-dvh w-full' : 'flex-1 min-h-[70vh] w-full'}>
        <ErrorBoundary>
        <Suspense fallback={<RouteLoader />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/rooms" element={<AllRooms />} />
          <Route path='/rooms/:id' element={<RoomDetails />} />
          <Route path="/my-bookings" element={<MyBookings />} />
          <Route path="/my-account" element={
            <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-ink"><div className="h-8 w-8 animate-spin rounded-full border-2 border-gold border-t-transparent" /></div>}>
              <GuestHub />
            </Suspense>
          } />
          <Route path="/about" element={<About />} />
          <Route path="/plan" element={
            <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-ink"><div className="h-8 w-8 animate-spin rounded-full border-2 border-gold border-t-transparent" /></div>}>
              <TripPlanner />
            </Suspense>
          } />
          <Route path="/plan/:tripId" element={
            <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-ink"><div className="h-8 w-8 animate-spin rounded-full border-2 border-gold border-t-transparent" /></div>}>
              <TripPlanner />
            </Suspense>
          } />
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
            <Route path='calendar' element={<ReservationCalendar />} />
            <Route path='housekeeping' element={<Housekeeping />} />
            <Route path='pricing' element={<Pricing />} />
            <Route path='reports' element={<Reports />} />
            <Route path='analytics' element={<Analytics />} />
            <Route path='admin-catalog' element={<AdminCatalog />} />
          </Route>
          <Route path="/hotel-types" element={<Suspense fallback={null}><HotelTypes /></Suspense>} />
          <Route path="/admin/catalog" element={<Suspense fallback={null}><AdminCatalog /></Suspense>} />
        </Routes>
        </Suspense>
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
