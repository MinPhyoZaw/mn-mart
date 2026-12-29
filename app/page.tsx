export const revalidate = 60;

import PromoBanner from './components/PromoBanner';
import Categories from './components/Categories';
import ProductColumn from './components/ProductColumn';

import ShoppingCategoryShowcase from './components/ShoppingCategoryShowcase';
import HomeCategoryCarousel from "./components/HomeCategoryCarousel";
import NewYearDeliveryBanner from "./components/NewYearDeliveryBanner";
import LocalStoresSection from "./components/shops/LocalStoresSection";
import IOSInstallGuide from "./components/IOSInstallGuide";

export default function HomePage() {
  return (
    <div className='w-[90%] mx-auto'>
      <div className="homepage-feature-row">
        <HomeCategoryCarousel />
        <NewYearDeliveryBanner />
      </div>
      <LocalStoresSection />
      <ShoppingCategoryShowcase />
       {/* <ProductColumn tagName="NewArrival" title="New Arrival" /> */}
      <PromoBanner/>
      <Categories/>
      
      {/* <Advertisement/> */}
     
     
      <ProductColumn tagName="RecomendedForYou" title="Recommended For You" />
      <div className="mx-auto flex w-[96%] flex-col gap-5 py-8 lg:flex-row lg:items-stretch">
  <IOSInstallGuide />
  
</div>
    
      

    </div>
  );
}
