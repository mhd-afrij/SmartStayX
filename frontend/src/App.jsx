import React, { useEffect, useState, Suspense, lazy } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import BackToTop from './components/BackToTop';
import ChatBot from './components/ChatBot';
import ErrorBoundary from './components/ErrorBoundary';
import Home from './pages/Home';
const LocationOverview = lazy(() => import('./pages/LocationOverview'));
const AllRooms = lazy(() => import('./pages/AllRooms'));
const RoomDetails = lazy(() => import('./pages/RoomDetails'));
const MyBookings = lazy(() => import('./pages/MyBookings'));
const About = lazy(() => import('./pages/About'));
const Experience = lazy(() => import('./pages/Experience'));
const HotelReg = lazy(() => import('./components/HotelReg'));
const Layout = lazy(() => import('./owner/pages/Layout.jsx'));
const Dashboard = lazy(() => import('./owner/pages/Dashboard'));
const HotelManagement = lazy(() => import('./owner/pages/HotelManagement'));
const AddRoom = lazy(() => import('./owner/pages/rooms/AddRoom'));
const ListRoom = lazy(() => import('./owner/pages/rooms/ListRoom'));
const ManageOffers = lazy(() => import('./owner/pages/ManageOffers'));
const PaymentManagement = lazy(() => import('./owner/pages/PaymentManagement'));
const StaffManagement = lazy(() => import('./owner/pages/StaffManagement'));
const ServiceManagement = lazy(() => import('./owner/pages/ServiceManagement'));
const ReviewsManagement = lazy(() => import('./owner/pages/ReviewsManagement'));
const TestimonialsManagement = lazy(() => import('./owner/pages/TestimonialsManagement'));
const DestinationManagement = lazy(() => import('./owner/pages/DestinationManagement'));
const FrontDesk = lazy(() => import('./owner/pages/FrontDesk'));
const Housekeeping = lazy(() => import('./owner/pages/Housekeeping'));
const Pricing = lazy(() => import('./owner/pages/Pricing'));
const Reports = lazy(() => import('./owner/pages/Reports'));
const Analytics = lazy(() => import('./owner/pages/Analytics'));
import { Toaster } from 'react-hot-toast';
import { useAppContext } from "./context/useAppContext";
import { motion } from 'framer-motion';

const TripPlanner = lazy(() => import('./pages/TripPlanner'));
const Blog = lazy(() => import('./pages/Blog'));
const GuestHub = lazy(() => import('./pages/GuestHub'));
const HotelTypes = lazy(() => import('./pages/HotelTypes'));
const AdminCatalog = lazy(() => import('./pages/AdminCatalog'));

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
    <div className={isOwnerPath ? 'relative h-dvh overflow-hidden' : 'relative legacy-dark dark min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)] overflow-x-hidden'}>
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
      <main id='main-content' className={isOwnerPath ? 'h-full w-full' : 'flex-1 min-h-[70vh] w-full'}>
        <ErrorBoundary>
        <Suspense fallback={<RouteLoader />}>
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
