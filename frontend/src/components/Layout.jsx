import PropTypes from "prop-types";
import Header from "./Header";
import Footer from "./Footer";
import BottomNavigation from "./BottomNavigation";
import FloatingFixedAd from "./FloatingFixedAd";
import { useAds } from "../hooks/useAds";

const Layout = ({ children }) => {
  const { ads: floatingTopAds } = useAds("floating-fixed-top");
  const { ads: floatingBottomAds } = useAds("floating-fixed-bottom");

  return (
    <div className="relative min-h-screen nb-dot-bg text-gray-900 dark:text-gray-100">
      <div className="relative z-[1] flex min-h-screen flex-col">
        <Header />

        <main className="flex-1 pt-20 pb-24 md:pb-12">{children}</main>

        <Footer />

        <BottomNavigation />
      </div>

      <FloatingFixedAd position="top" ads={floatingTopAds} />
      <FloatingFixedAd position="bottom" ads={floatingBottomAds} />
    </div>
  );
};

Layout.propTypes = {
  children: PropTypes.node.isRequired,
};

export default Layout;
