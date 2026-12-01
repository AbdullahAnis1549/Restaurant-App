import type { ImageVariants } from '../utils/imageDelivery';
import { ImageURISource } from 'react-native';

export type DishImage = string | number | ImageURISource;

export type Category = {
  id: number | string;
  _id?: string;
  name: string;
  imageVariants?: ImageVariants;
  image?: DishImage;
  cloudinaryPublicId?: string;
  description?: string;
  isActive?: boolean;
};

export type DishVariant = {
  name: string;
  price: number;
};

export type DishAddon = {
  name: string;
  price: number;
};

export type Dish = {
  id: number | string;
  _id?: string;
  name: string;
  category: string | Category;
  price: number;
  oldPrice?: number | null;
  rating: number;
  numReviews?: number;
  imageVariants?: ImageVariants;
  image: DishImage;
  cloudinaryPublicId?: string;
  description: string;
  popular?: boolean;
  special?: boolean;
  prepTime?: string;
  calories?: string;
  isAvailable?: boolean;
  spicyLevel?: 'None' | 'Mild' | 'Medium' | 'Hot' | 'Extra Hot';
  isVeg?: boolean;
  variants?: DishVariant[];
  addons?: DishAddon[];
};

export type CartItem = {
  dish: Dish;
  quantity: number;
  selectedVariant?: DishVariant;
  selectedAddons?: DishAddon[];
  instructions?: string;
};

export type OrderItem = {
  dish: string | Dish;
  name: string;
  quantity: number;
  price: number;
  image?: string;
  selectedVariant?: DishVariant;
  selectedAddons?: DishAddon[];
  instructions?: string;
};

export type OrderTimelineEvent = {
  status: string;
  timestamp?: string;
  description?: string;
  completed?: boolean;
};

export type OrderStatus =
  | 'Confirmed'
  | 'Delivered'
  | 'Cancelled'
  | 'Rejected'
  | 'Placed'
  | 'Preparing'
  | 'Ready for Delivery'
  | 'Ready for Pickup'
  | 'Out for Delivery';

export type PaymentStatus = 'Pending' | 'Paid';

export type Order = {
  id?: string;
  _id?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  orderType?: 'Delivery' | 'Pickup';
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  discount?: number;
  promoCode?: string;
  grandTotal: number;
  paymentMethod: string;
  paymentStatus?: PaymentStatus;
  isPaid?: boolean;
  paidAt?: string;
  status: OrderStatus;
  estimatedTime?: string;
  timeline?: OrderTimelineEvent[];
  riderName?: string;
  riderPhone?: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  notes?: string;
  cancellationReason?: string;
  createdAt?: string;
};

export type PromoCode = {
  id?: string;
  _id?: string;
  code: string;
  title: string;
  discountType: 'percentage' | 'fixed' | 'freeDelivery';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number;
  isActive: boolean;
  validUntil?: string;
  usageCount?: number;
};

export type Customer = {
  id: string;
  _id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  isBlocked?: boolean;
  orderCount: number;
  totalSpent: number;
  lastOrderDate?: string;
  createdAt?: string;
};

export type Notification = {
  id: string;
  _id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
  order?: string;
};

export type DeliverySlab = {minAmount:number;maxAmount:number|null;fee:number};
export type RestaurantSettings = {
  tagline?: string;
  whatsappNumber?: string;
  logoVariants?: ImageVariants;
  maxOrderAmount?: number|null;
  freeDeliveryThreshold?: number|null;
  deliverySlabs?: DeliverySlab[];
  _id?: string;
  restaurantName: string;
  logo?: string;
  logoCloudinaryPublicId?: string;
  isAcceptingOrders: boolean;
  contactPhone: string;
  contactEmail: string;
  address: string;
  openingHours: string;
  deliveryFee: number;
  minOrderAmount: number;
};

export type Banner = {
  id?: string;
  _id?: string;
  title: string;
  subtitle?: string;
  discountText?: string;
  imageVariants?: ImageVariants;
  image: DishImage;
  cloudinaryPublicId?: string;
  buttonText?: string;
  link?: string;
  isActive?: boolean;
};

export type Review = {
  id?: string;
  _id?: string;
  dish: string;
  user: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt?: string;
};

export type ContactMessage = {
  id?: string;
  _id?: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status?: 'Pending' | 'Read' | 'Replied';
  adminReply?: string;
  createdAt?: string;
};
