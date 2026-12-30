// OwnerLayout — dashboard shell with grouped sidebar, top bar, and routed content
import { useEffect, useState } from 'react';
import Navbar from '../../components/dashboard/Navbar';
import Sidebar from '../../components/dashboard/Sidebar';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAppContext } from '../../context/useAppContext';
import { PageSkeleton } from '../../components/ui/Skeletons';

const Layout = () => {
  const { isOwner, user, userLoaded, ownerResolved, axios, getToken, dashboardData, setDashboardData } = useAppContext();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Redirect non-owner users away from the owner area.
  useEffect(() => {
    if (!userLoaded || !ownerResolved) return;
    if (!user || !isOwner) navigate('/');
  }, [isOwner, user, navigate, userLoaded, ownerResolved]);

  // Preload owned hotels so the navbar property selector and operations pages work on deep links.
  useEffect(() => {
    if (!user || !isOwner || dashboardData?.allHotels?.length > 0) return;
    let active = true;
    (async () => {
      try {
        const { data } = await axios.get('/api/hotels/owner', {
          headers: { Authorization: `Bearer ${await getToken()}` },
        });
        if (active && data?.success && Array.isArray(data.hotels) && data.hotels.length > 0) {
          setDashboardData((prev) => ({
            ...prev,
            hotel: prev.hotel || data.hotel || data.hotels[0],
            allHotels: data.hotels,
          }));
        }
      } catch {
        // Non-critical preload; individual pages handle their own load errors.
      }
    })();
    return () => { active = false; };
  }, [user, isOwner, dashboardData?.allHotels?.length, axios, getToken, setDashboardData]);

  if (!userLoaded || !ownerResolved) {
    return (
      <div className="owner-shell min-h-dvh bg-[var(--bg)] text-[var(--text)]">
        <PageSkeleton />
      </div>
    );
  }

  if (!user || !isOwner) return null;

  return (
    <div className="owner-shell flex min-h-dvh w-full bg-[var(--bg)] text-[var(--text)]">
      <Sidebar mobileOpen={mobileNavOpen} onMobileClose={() => setMobileNavOpen(false)} />
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <Navbar onOpenNav={() => setMobileNavOpen(true)} />
        <main id="owner-main" className="flex-1">
          <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
