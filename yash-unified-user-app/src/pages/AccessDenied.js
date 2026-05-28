import React from 'react';
import { RefreshCw } from 'lucide-react';

export default function AccessDenied() {

  const handleRefreshClick = () => {
    globalThis.location.href = '/'; // Navigate to the home page
  };

  return (
    <div className='flex flex-col min-h-screen bg-gray-50 relative overflow-hidden font-sans selection:bg-purple-100'>
      {/* Gradient Line at Top */}
      <div className='absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400'></div>

      <main className='flex flex-col items-center justify-center flex-1 w-full px-4 sm:px-6 lg:px-8'>
        <div className='max-w-2xl w-full text-center space-y-6 sm:space-y-8'>

          {/* 403 Graphic Area */}
          <div className='relative'>
            <h1 className='text-[80px] sm:text-[140px] md:text-[180px] font-black text-gray-200 leading-none select-none tracking-tighter transition-all duration-300'>
              403
            </h1>
          </div>

          {/* Main Text */}
          <div className='space-y-3 sm:space-y-4'>
            <h2 className='text-2xl sm:text-3xl md:text-4xl font-bold text-[#3E3696] tracking-tight'>
              Platform Access Restricted
            </h2>
            <div className='flex flex-col gap-0 text-slate-500 max-w-md mx-auto leading-relaxed'>
              <div style={{ marginBottom: 0 }} className='text-sm sm:text-base md:text-lg'>You’re not authorized to access this platform.</div>
              <div style={{ marginBottom: 0 }} className='text-xs sm:text-sm text-slate-400'>Please contact the support team at <a href="mailto:niasupport@yash.com" className="text-[#5C53C0] hover:underline font-medium">niasupport@yash.com</a> for further assistance.</div>
            </div>
          </div>

          {/* Actions */}
          <div className='flex flex-col sm:flex-row gap-3 justify-center items-center w-full mt-6 sm:mt-8'>
            <button
              onClick={handleRefreshClick}
              className='flex items-center justify-center gap-1.5 px-4 py-2 border border-gray-300 text-xs font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 hover:text-gray-900 shadow-sm hover:shadow focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[#5C53C0] transition-all duration-200 sm:w-auto w-full'
            >
              <RefreshCw size={14} />
              Refresh
            </button>


            {/* <OrganizationSelector
              className='flex items-center justify-center gap-1.5 px-4 py-2 border border-transparent text-xs font-medium rounded-md text-white bg-[#5C53C0] hover:bg-[#4a4299] shadow-sm hover:shadow focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[#5C53C0] transition-all duration-200 sm:w-auto w-full'
            >
              Switch Organization
            </OrganizationSelector> */}
          </div>

        </div>
      </main>

      {/* Footer Copyright */}
      <footer className='py-4 sm:py-6 text-center'>
        <p className='text-[10px] sm:text-xs text-slate-400'>
          © {new Date().getFullYear()} YASH Technologies. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
