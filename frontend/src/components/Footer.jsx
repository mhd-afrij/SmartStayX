import React from 'react';
import { assets } from '../assets/assets';
import { Link } from 'react-router-dom';

// Footer — Site-wide footer with links, social icons, and brand information
const Footer = () => {
  return (
    <footer className="bg-ink border-t border-adaptive/8 pt-12 pb-8 px-6 md:px-16 lg:px-24 xl:px-32">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap justify-between gap-12 md:gap-6">
          {/* Left section with logo and social links */}
          <div className="max-w-[300px]">
            <img src={assets.logo} alt="logo" className="mb-4 h-12 md:h-16" />
            <p className="text-sm text-adaptive/55 leading-relaxed">
              SmartStayX is your premier destination for booking luxury accommodations worldwide. Experience unparalleled comfort, exceptional service, and exclusive deals tailored to discerning travelers.
            </p>
            <div className="flex items-center gap-4 mt-6">
              <a href="#" className="flex h-10 w-10 items-center justify-center rounded-full border border-adaptive/10 bg-adaptive/5 backdrop-blur-xl transition-transform hover:-translate-y-1">
                <img src={assets.instagramIcon} alt="instagram" className="w-5 opacity-70" />
              </a>
              <a href="#" className="flex h-10 w-10 items-center justify-center rounded-full border border-adaptive/10 bg-adaptive/5 backdrop-blur-xl transition-transform hover:-translate-y-1">
                <img src={assets.facebookIcon} alt="facebook" className="w-5 opacity-70" />
              </a>
              <a href="#" className="flex h-10 w-10 items-center justify-center rounded-full border border-adaptive/10 bg-adaptive/5 backdrop-blur-xl transition-transform hover:-translate-y-1">
                <img src={assets.twitterIcon} alt="twitter" className="w-5 opacity-70" />
              </a>
              <a href="#" className="flex h-10 w-10 items-center justify-center rounded-full border border-adaptive/10 bg-adaptive/5 backdrop-blur-xl transition-transform hover:-translate-y-1">
                <img src={assets.linkendinIcon} alt="linkedin" className="w-5 opacity-70" />
              </a>
            </div>
          </div>

          {/* Company Links Section */}
          <div>
            <p className="font-space text-xs uppercase tracking-[0.28em] text-adaptive/50 mb-4">COMPANY</p>
            <ul className="flex flex-col gap-3 text-sm text-adaptive/60">
              <li><Link to="/about" className="nav-link">About</Link></li>
              <li><a href="#" className="nav-link opacity-50 cursor-not-allowed">Careers</a></li>
              <li><a href="#" className="nav-link opacity-50 cursor-not-allowed">Press</a></li>
              <li><Link to="/blog" className="nav-link">Blog</Link></li>
              <li><a href="#" className="nav-link opacity-50 cursor-not-allowed">Partners</a></li>
            </ul>
          </div>

          {/* Support Links Section */}
          <div>
            <p className="font-space text-xs uppercase tracking-[0.28em] text-adaptive/50 mb-4">SUPPORT</p>
            <ul className="flex flex-col gap-3 text-sm text-adaptive/60">
              <li><a href="#" className="nav-link opacity-50 cursor-not-allowed">Help Center</a></li>
              <li><a href="#" className="nav-link opacity-50 cursor-not-allowed">Safety Information</a></li>
              <li><Link to="/my-bookings" className="nav-link">Cancellation Options</Link></li>
              <li><a href="#" className="nav-link opacity-50 cursor-not-allowed">Contact Us</a></li>
              <li><a href="#" className="nav-link opacity-50 cursor-not-allowed">Accessibility</a></li>
            </ul>
          </div>
        </div>

        {/* Divider */}
        <div className="luxury-divider mt-12 mb-6" />

        {/* Bottom Section with Copyright and Links */}
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          <p className="text-xs text-adaptive/40">© {new Date().getFullYear()} SmartStayX. All rights reserved.</p>
          <ul className="flex items-center gap-6 text-xs text-adaptive/40">
            <li><a href="#" className="hover:text-adaptive/60 transition-colors">Privacy</a></li>
            <li><a href="#" className="hover:text-adaptive/60 transition-colors">Terms</a></li>
            <li><a href="#" className="hover:text-adaptive/60 transition-colors">Sitemap</a></li>
            <li><a href="#" className="hover:text-adaptive/60 transition-colors">Cookie Policy</a></li>
          </ul>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
