import { useNavigate } from 'react-router-dom';
import Logo from '../assets/kingkomik-logo.jpg';

const Footer = () => {
  const navigate = useNavigate();

  return (
    <footer className="bg-white pb-20 md:pb-8 text-gray-900 border-t-2 border-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col items-center space-y-6">
          {/* Logo */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="focus:outline-none"
          >
            <img
              src={Logo}
              alt="KingKomik"
              className="h-12 sm:h-14 w-auto object-contain rounded-lg"
            />
          </button>

          {/* Links */}
          <div className="flex flex-wrap justify-center gap-2.5 text-sm">
            {[
              { label: 'Beranda', path: '/' },
              { label: 'Daftar Komik', path: '/content' },
              { label: 'Populer', path: '/populer' },
              { label: 'Library', path: '/library' },
              { label: 'Kontak Kami', path: '/contact' },
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className="px-3.5 py-1.5 rounded-xl border-2 border-gray-900 bg-[#FBF8F1] font-bold text-gray-900 shadow-nb-sm hover:bg-[#CAFF33] hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb transition-all"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Copyright */}
          <div className="text-center">
            <p className="text-sm font-extrabold text-gray-900">
              © {new Date().getFullYear()} KingKomik. All Rights Reserved.
            </p>
          </div>

          {/* Disclaimer */}
          <div className="text-center max-w-2xl">
            <p className="text-xs leading-relaxed text-gray-600 font-medium">
              Semua komik di website ini hanya preview dari komik aslinya, mungkin terdapat perbedaan terjemahan. Untuk mendukung kreator, silakan beli komik versi resminya jika tersedia di kotamu.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
