import React from 'react';
import {
  BrickWall,
  Building2,
  DoorOpen,
  Flame,
  Hammer,
  Home,
  LayoutGrid,
  Package,
  PaintRoller,
  PawPrint,
  ShoppingBag,
  Sofa,
  Sparkles,
  Star,
  Trees,
  Truck,
  Wrench,
  Zap,
} from 'lucide-react';
import { CategoryId } from '../types/poslomat';

interface CategoryIconProps {
  categoryId: CategoryId;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  categoryId,
  className = 'w-5 h-5',
}) => {
  switch (categoryId) {
    case 'celicne-konstrukcije':
      return <Flame className={className} aria-hidden="true" />;
    case 'limari-krovopokrivaci':
      return <Home className={className} aria-hidden="true" />;
    case 'beton-zidari':
      return <BrickWall className={className} aria-hidden="true" />;
    case 'fasaderi-izolacija':
      return <Building2 className={className} aria-hidden="true" />;
    case 'moleri-gipsari':
      return <PaintRoller className={className} aria-hidden="true" />;
    case 'keramicari-podopolagaci':
      return <LayoutGrid className={className} aria-hidden="true" />;
    case 'vodoinstalateri-grejanje':
      return <Wrench className={className} aria-hidden="true" />;
    case 'elektricari-klime':
      return <Zap className={className} aria-hidden="true" />;
    case 'stolari-namestaj':
      return <DoorOpen className={className} aria-hidden="true" />;
    case 'uredjenje-doma':
      return <Sofa className={className} aria-hidden="true" />;
    case 'sitne-popravke':
      return <Hammer className={className} aria-hidden="true" />;
    case 'slep-prevoz':
      return <Truck className={className} aria-hidden="true" />;
    case 'selidbe-fizicki-poslovi':
      return <Package className={className} aria-hidden="true" />;
    case 'dvoriste-imanje':
      return <Trees className={className} aria-hidden="true" />;
    case 'ciscenje-pranje':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'kucni-ljubimci':
      return <PawPrint className={className} aria-hidden="true" />;
    case 'nabavka-pomoc-ostalo':
      return <ShoppingBag className={className} aria-hidden="true" />;
    case 'ostali-poslovi':
      return <Star className={className} aria-hidden="true" />;
    default:
      return <Hammer className={className} aria-hidden="true" />;
  }
};
