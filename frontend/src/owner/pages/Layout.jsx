// OwnerLayout — dashboard shell with grouped sidebar, top bar, and routed content
import { useEffect, useState } from 'react';
import Navbar from '../../components/dashboard/Navbar';
import Sidebar from '../../components/dashboard/Sidebar';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAppContext } from '../../context/AppContext';

const Layout = () => {
  const { isOwner, user, userLoaded, ownerResolved } = useAppContext();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Redirect non-owner users away from the owner area.
  useEffect(() => {
    if (!userLoaded || !ownerResolved) return;
    if (!user || !isOwner) navigate('/');
  }, [isOwner, user, navigate, userLoaded, ownerResolved]);

  if (!userLoaded || !ownerResolved) {
    return (
      <div className="owner-shell flex min-h-dvh items-center justify-center bg-ink">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-line border-t-[var(--action)]" />
          <span className="text-sm text-muted">Loading dashboard…</span>
        </div>
      </div>
    );
  }

  if (!user || !isOwner) return null;

  return (
    <div className="owner-shell flex h-dvh overflow-hidden bg-ink text-adaptive">
      <Sidebar mobileOpen={mobileNavOpen} onMobileClose={() => setMobileNavOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar onOpenNav={() => setMobileNavOpen(true)} />
        <main id="owner-main" className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
