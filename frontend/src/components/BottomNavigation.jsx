import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';
import { mainNavigationItems, resolveActiveNavId } from '../config/navigation';

const BottomNavigation = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const activeTab = resolveActiveNavId(location.pathname, location.search);

  const handleNavigation = (item) => {
    if (item.comingSoon) return;
    navigate(item.path);
  };

  const nav = (
    <nav
      aria-label="Navigasi utama"
      className="md:hidden fixed bottom-0 left-0 right-0 z-[49] w-full bg-white border-t-2 border-gray-900 pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div className="flex w-full items-center justify-around px-1.5 py-1.5">
        {mainNavigationItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigation(item)}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition-all duration-150 ${
                isActive
                  ? 'bg-[#CAFF33] border-2 border-gray-900 text-gray-900 font-extrabold shadow-nb-sm'
                  : 'border-2 border-transparent text-gray-600 hover:text-gray-900 font-semibold'
              } ${item.comingSoon ? 'cursor-not-allowed opacity-50' : ''}`}
              disabled={item.comingSoon}
            >
              <Icon
                className="shrink-0 h-4 w-4"
                strokeWidth={isActive ? 2.5 : 2}
              />
              <span className="line-clamp-1 w-full text-center text-[10px] leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );

  return createPortal(nav, document.body);
};

export default BottomNavigation;
