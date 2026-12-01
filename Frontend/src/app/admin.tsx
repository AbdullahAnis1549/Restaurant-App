import { appendUploadImage } from '../services/uploadImage';
import AppImage from '../Components/Common/AppImage';
import { unregisterCurrentPushDevice } from '../services/pushNotifications';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useAppDispatch, useAppSelector } from '../store';
import {
  logout,
  selectCurrentUser,
  selectIsAdmin,
  selectIsAuthenticated,
  updateUserProfile,
} from '../store/slices/authSlice';
import { clearCart } from '../store/slices/cartSlice';
import { clearFavorites } from '../store/slices/favoritesSlice';
import {
  createAdminCategoryThunk,
  createAdminDishThunk,
  createAdminPromoThunk,
  deleteAdminCategoryThunk,
  deleteAdminDishThunk,
  deleteAdminPromoThunk,
  fetchAdminDashboard,
  fetchOrderReportsThunk,
  fetchUserOrdersThunk,
  markAllNotificationsReadThunk,
  markNotificationReadThunk,
  selectAdminCategories,
  selectAdminCustomers,
  selectAdminDishes,
  selectAdminLoading,
  selectAdminError,
  selectAdminNotifications,
  selectAdminOrders,
  selectAdminPromos,
  selectAdminReports,
  selectAdminSettings,
  selectAdminUnreadNotifCount,
  selectSelectedCustomerOrders,
  toggleDishAvailabilityThunk,
  toggleBlockUserThunk,
  updateAdminCategoryThunk,
  updateAdminDishThunk,
  updateAdminPromoThunk,
  updateOrderStatusThunk,
  updateSettingsThunk,
} from '../store/slices/adminSlice';
import { Category, Customer, Dish, Order, PromoCode } from '../types/dish';
import {
  displayOrderStatus,
  getPaymentMethodLabel,
  isOrderActive,
  isOrderPaid,
} from '../utils/orderStatus';

export type ManagementModal =
  | 'orders'
  | 'delivery'
  | 'payments'
  | 'menu'
  | 'categories'
  | 'promos'
  | 'customers'
  | 'reports'
  | 'alerts'
  | 'settings'
  | 'security'
  | null;

function getOrderCustomerName(o: Order): string {
  return o.customerName || (o as any).user?.name || (o as any).deliveryAddress?.name || 'Customer';
}

function getOrderCustomerPhone(o: Order): string {
  return o.customerPhone || (o as any).user?.phone || (o as any).deliveryAddress?.phone || 'No phone';
}

function getOrderAddress(o: Order): string {
  if (typeof o.deliveryAddress === 'string' && o.deliveryAddress) return o.deliveryAddress;
  return (o as any).deliveryAddress?.addressLine || (o as any).deliveryAddress?.address || 'Pickup';
}

function getItemName(item: any): string {
  return item?.name || (typeof item?.dish === 'object' && item?.dish?.name) || 'Dish';
}

const confirmAdminAlert: typeof Alert.alert = (title, message, buttons, options) => {
 if (Platform.OS !== 'web') return Alert.alert(title, message, buttons, options);
 const action = buttons?.find(button => button.style === 'destructive') || buttons?.find(button => button.style !== 'cancel' && button.onPress);
 if (action && window.confirm(title + '\n\n' + (message || ''))) action.onPress?.();
};

export default function AdminScreen() {
  // 1. SCREEN DIMENSIONS
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  // 2. REDUX DISPATCH & STATE
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const isAdmin = useAppSelector(selectIsAdmin);
  const currentUser = useAppSelector(selectCurrentUser);

  const orders = useAppSelector(selectAdminOrders);
  const dishes = useAppSelector(selectAdminDishes);
  const categories = useAppSelector(selectAdminCategories);
  const settings = useAppSelector(state=>selectAdminSettings(state)||state.settings.data);
  const promos = useAppSelector(selectAdminPromos);
  const customers = useAppSelector(selectAdminCustomers);
  const notifications = useAppSelector(selectAdminNotifications);
  const unreadNotifs = useAppSelector(selectAdminUnreadNotifCount);
  const reports = useAppSelector(selectAdminReports);
  const customerOrders = useAppSelector(selectSelectedCustomerOrders);
  const loading = useAppSelector(selectAdminLoading);
  const adminError = useAppSelector(selectAdminError);

  // 3. POPUP MANAGER MODAL STATE
  const [activeModal, setActiveModal] = useState<ManagementModal>(null);

  // 4. FEEDBACK TOAST
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // 5. FILTERS & SEARCH STATES
  const [orderFilter, setOrderFilter] = useState<string>('All');
  const [orderSearch, setOrderSearch] = useState('');
  const [dishSearch, setDishSearch] = useState('');
  const [dishFilter, setDishFilter] = useState<'All' | 'Available' | 'SoldOut'>('All');
  const [customerSearch, setCustomerSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'All' | 'COD' | 'Card' | 'Unpaid'>('All');
  const [reportRange, setReportRange] = useState<'today' | 'week' | 'month' | 'all'>('today');

  // 6. ACTION MODALS STATE
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [orderToReject, setOrderToReject] = useState<Order | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const [showTicketModal, setShowTicketModal] = useState(false);
  const [ticketOrder, setTicketOrder] = useState<Order | null>(null);

  const [showCustomerOrdersModal, setShowCustomerOrdersModal] = useState(false);
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);

  const [showDishModal, setShowDishModal] = useState(false);
  const [editingDish, setEditingDish] = useState<Dish | null>(null);
  const [dishName, setDishName] = useState('');
  const [dishPrice, setDishPrice] = useState('');
  const [dishOldPrice, setDishOldPrice] = useState('');
  const [dishCategory, setDishCategory] = useState('');
  const [dishDesc, setDishDesc] = useState('');
  const [dishPrepTime, setDishPrepTime] = useState('20-25 min');
  const [dishIsVeg, setDishIsVeg] = useState(false);
  const [dishImageAsset, setDishImageAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [dishExistingImage, setDishExistingImage] = useState('');

  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catImageAsset, setCatImageAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [catExistingImage, setCatExistingImage] = useState('');

  const [showPromoModal, setShowPromoModal] = useState(false);
  const [editingPromo, setEditingPromo] = useState<PromoCode | null>(null);
  const [promoCode, setPromoCode] = useState('');
  const [promoTitle, setPromoTitle] = useState('');
  const [promoType, setPromoType] = useState<'percentage' | 'fixed' | 'freeDelivery'>('percentage');
  const [promoValue, setPromoValue] = useState('15');
  const [promoMinOrder, setPromoMinOrder] = useState('');

  const [settingName, setSettingName] = useState('');
  const [settingPhone, setSettingPhone] = useState('');
  const [settingEmail, setSettingEmail] = useState('');
  const [settingAddress, setSettingAddress] = useState('');
  const [settingHours, setSettingHours] = useState('');
  const [settingFee, setSettingFee] = useState('');
  const [settingTagline,setSettingTagline]=useState('');
  const [settingWhatsApp,setSettingWhatsApp]=useState('');
  const [settingMaximum,setSettingMaximum]=useState('');
  const [settingFreeThreshold,setSettingFreeThreshold]=useState('');
  const [settingSlabs,setSettingSlabs]=useState<{minAmount:string;maxAmount:string;fee:string}[]>([]);
  const [settingRemoveLogo,setSettingRemoveLogo]=useState(false);
  const [settingMinOrder, setSettingMinOrder] = useState('');
  const [settingAccepting, setSettingAccepting] = useState(true);
  const [logoAsset, setLogoAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [existingLogo, setExistingLogo] = useState('');

  const [adminName, setAdminName] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminCurrentPassword, setAdminCurrentPassword] = useState('');
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Snapshot editable values only when opening a form; polling must not overwrite edits.
  const openManagementModal = (modal: ManagementModal) => {
    if (modal === 'settings') {
      setSettingName(settings?.restaurantName || '');
      setSettingTagline(settings?.tagline||'');setSettingWhatsApp(settings?.whatsappNumber||'');
      setSettingMaximum(settings?.maxOrderAmount==null?'':String(settings.maxOrderAmount));setSettingFreeThreshold(settings?.freeDeliveryThreshold==null?'':String(settings.freeDeliveryThreshold));
      setSettingSlabs((settings?.deliverySlabs||[]).map(row=>({minAmount:String(row.minAmount),maxAmount:row.maxAmount==null?'':String(row.maxAmount),fee:String(row.fee)})));setSettingRemoveLogo(false);
      setSettingPhone(settings?.contactPhone || ''); setSettingEmail(settings?.contactEmail || '');
      setSettingAddress(settings?.address || ''); setSettingHours(settings?.openingHours || '');
      setSettingFee(settings?.deliveryFee==null?'':String(settings.deliveryFee)); setSettingMinOrder(settings?.minOrderAmount==null?'':String(settings.minOrderAmount));
      setSettingAccepting(settings?.isAcceptingOrders !== false); setExistingLogo(settings?.logo || ''); setLogoAsset(null);
    }
    if (modal === 'security') { setAdminName(currentUser?.name || ''); setAdminPhone(currentUser?.phone || ''); setAdminNewPassword(''); setAdminCurrentPassword(''); }
    setActiveModal(modal);
  };
  const [clockNow, setClockNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isAuthenticated || !isAdmin) return;
    const timer = setInterval(() => setClockNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [isAuthenticated, isAdmin]);

  // One batched request per minute, only while the admin screen is visible.
  useFocusEffect(useCallback(() => {
    if (!isAuthenticated || !isAdmin) return;
    const refresh = () => {
      if (AppState.currentState === 'background' || AppState.currentState === 'inactive') return;
      if (Platform.OS === 'web' && typeof document !== 'undefined' && document.hidden) return;
      void dispatch(fetchAdminDashboard());
    };
    refresh();
    const interval = setInterval(refresh, 60000);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => { clearInterval(interval); subscription.remove(); };
  }, [dispatch, isAuthenticated, isAdmin]));

  // 8. UNCONDITIONAL MEMOS
  const todayOrders = useMemo(() => {
    // 24 hours rolling window so local/server timezone variance never drops recent orders
    const dayAgo = clockNow - 24 * 60 * 60 * 1000;
    return orders.filter((o) => {
      const orderTime = new Date(o.createdAt || clockNow).getTime();
      return orderTime >= dayAgo;
    });
  }, [orders, clockNow]);

  const todayRevenue = useMemo(() => {
    return todayOrders
      .filter((o) => isOrderPaid(o) && !['Cancelled', 'Rejected'].includes(o.status))
      .reduce((sum, o) => sum + (o.grandTotal || 0), 0);
  }, [todayOrders]);

  const confirmedOrdersCount = useMemo(() => {
    return orders.filter((o) => isOrderActive(o.status)).length;
  }, [orders]);

  const pendingCodCount = useMemo(() => {
    return orders.filter((o) => o.paymentMethod === 'Cash on Delivery' && !isOrderPaid(o)).length;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchesFilter =
        orderFilter === 'All'
          ? true
          : orderFilter === 'Active' || orderFilter === 'Confirmed'
          ? isOrderActive(o.status)
          : orderFilter === 'Delivered'
          ? o.status === 'Delivered'
          : orderFilter === 'Cancelled'
          ? ['Cancelled', 'Rejected'].includes(o.status)
          : displayOrderStatus(o.status) === orderFilter;

      const q = orderSearch.toLowerCase().trim();
      const custName = getOrderCustomerName(o).toLowerCase();
      const custPhone = getOrderCustomerPhone(o).toLowerCase();
      const matchesSearch =
        !q ||
        (o._id && o._id.toLowerCase().includes(q)) ||
        (o.id && o.id.toLowerCase().includes(q)) ||
        custName.includes(q) ||
        custPhone.includes(q);

      return matchesFilter && matchesSearch;
    });
  }, [orders, orderFilter, orderSearch]);

  const filteredDishes = useMemo(() => {
    return dishes.filter((d) => {
      const matchesFilter =
        dishFilter === 'All'
          ? true
          : dishFilter === 'Available'
          ? d.isAvailable !== false
          : d.isAvailable === false;

      const q = dishSearch.toLowerCase().trim();
      const catNameStr =
        typeof d.category === 'object' && d.category ? (d.category as any).name : String(d.category || '');
      const matchesSearch =
        !q || d.name.toLowerCase().includes(q) || catNameStr.toLowerCase().includes(q);

      return matchesFilter && matchesSearch;
    });
  }, [dishes, dishFilter, dishSearch]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.toLowerCase().trim();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.phone && c.phone.toLowerCase().includes(q))
    );
  }, [customers, customerSearch]);

  const filteredPayments = useMemo(() => {
    return orders.filter((o) => {
      if (paymentFilter === 'COD') return o.paymentMethod === 'Cash on Delivery';
      if (paymentFilter === 'Card') return o.paymentMethod !== 'Cash on Delivery';
      if (paymentFilter === 'Unpaid') return !isOrderPaid(o);
      return true;
    });
  }, [orders, paymentFilter]);

  const notify = (text: string, type: 'success' | 'error' = 'success') => {
    const message = typeof text === 'string' ? text : String(text || 'Could not complete the action.');
    if (type === 'error') setFormError(message);
    setFeedback({ text: message, type });
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleSignOut = () => {
    void unregisterCurrentPushDevice().catch(() => {});
    dispatch(logout());
    dispatch(clearCart());
    dispatch(clearFavorites());
    router.replace('/login');
  };

  const runAdminAction = async (operation: Promise<unknown>, success: string) => {
    try { await operation; notify(success); } catch (error) { notify(typeof error === 'string' ? error : error instanceof Error ? error.message : 'Could not complete the action.', 'error'); }
  };

  // 9. HANDLERS
  const pickImage = async (type: 'dish' | 'category' | 'logo') => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: type === 'logo' ? [1, 1] : [4, 3],
        quality: 0.8,
      });

      if (!res.canceled && res.assets && res.assets.length > 0) {
        const asset = res.assets[0];
        if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) { notify('Image exceeds 5MB. Please choose a smaller image.', 'error'); return; }
        if (asset.mimeType && !['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(asset.mimeType)) { notify('Choose a JPEG, PNG or WEBP image.', 'error'); return; }
        setFormError(null);
        if (type === 'dish') setDishImageAsset(res.assets[0]);
        if (type === 'category') setCatImageAsset(res.assets[0]);
        if (type === 'logo') {setLogoAsset(res.assets[0]);setSettingRemoveLogo(false);}
      }
    } catch  {
      notify('Could not access device gallery', 'error');
    }
  };

  const openDishModal = (dish?: Dish) => {
    if (dish) {
      setEditingDish(dish);
      setDishName(dish.name);
      setDishPrice(String(dish.price));
      setDishOldPrice(dish.oldPrice ? String(dish.oldPrice) : '');
      setDishCategory(
        typeof dish.category === 'object' && dish.category
          ? (dish.category as any).name || ''
          : String(dish.category || '')
      );
      setDishDesc(dish.description || '');
      setDishPrepTime(dish.prepTime || '20-25 min');
      setDishIsVeg(Boolean(dish.isVeg));
      setDishExistingImage(typeof dish.image === 'string' ? dish.image : '');
      setDishImageAsset(null);
    } else {
      setEditingDish(null);
      setDishName('');
      setDishPrice('');
      setDishOldPrice('');
      setDishCategory(categories[0]?.name || 'Pizza');
      setDishDesc('');
      setDishPrepTime('20-25 min');
      setDishIsVeg(false);
      setDishExistingImage('');
      setDishImageAsset(null);
    }
    setFormError(null);
    setShowDishModal(true);
  };

  const handleSaveDish = async () => {
    if (isSubmitting) return;
    setFormError(null);
    if (!dishName.trim() || !dishPrice.trim() || !Number.isFinite(Number(dishPrice)) || Number(dishPrice) < 0 || (dishOldPrice.trim() !== '' && (!Number.isFinite(Number(dishOldPrice)) || Number(dishOldPrice) < 0))) {
      notify('Enter a dish name and valid non-negative prices.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('name', dishName.trim());
      formData.append('price', dishPrice.trim());
      formData.append('oldPrice', dishOldPrice.trim());
      formData.append('category', dishCategory.trim() || 'Pizza');
      formData.append('description', dishDesc.trim() || '');
      formData.append('prepTime', dishPrepTime.trim() || '20-25 min');
      formData.append('isVeg', String(dishIsVeg));
      if (!editingDish) formData.append('isAvailable', 'true');

      if (dishImageAsset) {
        await appendUploadImage(formData, 'image', dishImageAsset, 'dish.jpg');
      } else if (dishExistingImage) {
        formData.append('image', dishExistingImage);
      }

      if (editingDish) {
        const dishId = String(editingDish._id || editingDish.id);
        await dispatch(updateAdminDishThunk({ dishId, updates: formData })).unwrap();
        notify(`Dish "${dishName}" updated successfully`);
      } else {
        await dispatch(createAdminDishThunk(formData)).unwrap();
        notify(`New dish "${dishName}" added to the menu`);
      }

      setShowDishModal(false);
    } catch (err: any) {
      notify(err || 'Failed to save dish', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openCategoryModal = (cat?: Category) => {
    if (cat) {
      setEditingCategory(cat);
      setCatName(cat.name);
      setCatDesc(cat.description || '');
      setCatExistingImage(typeof cat.image === 'string' ? cat.image : '');
      setCatImageAsset(null);
    } else {
      setEditingCategory(null);
      setCatName('');
      setCatDesc('');
      setCatExistingImage('');
      setCatImageAsset(null);
    }
    setFormError(null);
    setShowCategoryModal(true);
  };

  const handleSaveCategory = async () => {
    if (isSubmitting) return;
    setFormError(null);
    if (!catName.trim()) {
      notify('Category name is required', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('name', catName.trim());
      formData.append('description', catDesc.trim() || '');

      if (catImageAsset) {
        await appendUploadImage(formData, 'image', catImageAsset, 'category.jpg');
      } else if (catExistingImage) {
        formData.append('image', catExistingImage);
      }

      if (editingCategory) {
        const categoryId = String(editingCategory._id || editingCategory.id);
        await dispatch(updateAdminCategoryThunk({ categoryId, updates: formData })).unwrap();
        notify(`Category "${catName}" updated`);
      } else {
        await dispatch(createAdminCategoryThunk(formData)).unwrap();
        notify(`Category "${catName}" created`);
      }

      setShowCategoryModal(false);
    } catch (err: any) {
      notify(err || 'Failed to save category', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openPromoModal = (promo?: PromoCode) => {
    if (promo) {
      setEditingPromo(promo);
      setPromoCode(promo.code);
      setPromoTitle(promo.title);
      setPromoType(promo.discountType);
      setPromoValue(String(promo.discountValue));
      setPromoMinOrder(String(promo.minOrderAmount || 0));
    } else {
      setEditingPromo(null);
      setPromoCode('');
      setPromoTitle('');
      setPromoType('percentage');
      setPromoValue('15');
      setPromoMinOrder('0');
    }
    setFormError(null);
    setShowPromoModal(true);
  };

  const handleSavePromo = async () => {
    if (isSubmitting) return;
    setFormError(null);
    if (!promoCode.trim() || !promoTitle.trim() || !promoValue.trim()) {
      notify('Please fill out code, title and discount value', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        code: promoCode.trim().toUpperCase(),
        title: promoTitle.trim(),
        discountType: promoType,
        discountValue: Number(promoValue),
        minOrderAmount: Number(promoMinOrder || 0),
      };

      if (editingPromo) {
        const promoId = String(editingPromo._id || editingPromo.id);
        await dispatch(updateAdminPromoThunk({ promoId, updates: payload })).unwrap();
        notify(`Promo "${promoCode}" updated`);
      } else {
        await dispatch(createAdminPromoThunk(payload)).unwrap();
        notify(`Promo "${promoCode}" created`);
      }

      setShowPromoModal(false);
    } catch (err: any) {
      notify(err || 'Failed to save promo code', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!orderToReject) return;

    setIsSubmitting(true);
    try {
      const orderId = String(orderToReject._id || orderToReject.id);
      await dispatch(
        updateOrderStatusThunk({
          orderId,
          status: 'Rejected',
          cancellationReason: rejectReason.trim() || 'Kitchen at maximum capacity',
        })
      ).unwrap();

      notify('Order rejected');
      setShowRejectModal(false);
      setOrderToReject(null);
      setRejectReason('');
    } catch (err: any) {
      notify(err || 'Failed to reject order', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveSettings = async () => {
    if (isSubmitting) return;
    setFormError(null);
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('restaurantName', settingName.trim());
      formData.append('tagline',settingTagline.trim());formData.append('whatsappNumber',settingWhatsApp.trim());
      formData.append('maxOrderAmount',settingMaximum.trim());formData.append('freeDeliveryThreshold',settingFreeThreshold.trim());
      formData.append('deliverySlabs',JSON.stringify(settingSlabs.map(row=>({minAmount:row.minAmount.trim(),maxAmount:row.maxAmount.trim()||null,fee:row.fee.trim()}))));
      formData.append('removeLogo',String(settingRemoveLogo));
      formData.append('contactPhone', settingPhone.trim());
      formData.append('contactEmail', settingEmail.trim());
      formData.append('address', settingAddress.trim());
      formData.append('openingHours', settingHours.trim());
      formData.append('deliveryFee', settingFee.trim());
      formData.append('minOrderAmount', settingMinOrder.trim());
      formData.append('isAcceptingOrders', String(settingAccepting));

      if (logoAsset) {
        await appendUploadImage(formData, 'logo', logoAsset, 'logo.png');
      }

      await dispatch(updateSettingsThunk(formData)).unwrap();
      notify('Restaurant settings and logo saved successfully');
      setActiveModal(null);
    } catch (err: any) {
      const message=typeof err==='string'?err:err?.message||'Failed to save settings';
      setFormError(message);notify(message,'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateAdminProfile = async () => {
    if (isSubmitting) return;
    setFormError(null);
    setIsSubmitting(true);
    try {
      const payload: any = {
        name: adminName.trim(),
        phone: adminPhone.trim(),
      };
      if (adminNewPassword.trim()) {
        if (adminNewPassword.length < 8) {
          notify('Password must be at least 8 characters', 'error');
          setIsSubmitting(false);
          return;
        }
        payload.password = adminNewPassword;
        payload.currentPassword = adminCurrentPassword;
      }

      await dispatch(updateUserProfile(payload)).unwrap();
      notify('Administrator credentials updated successfully');
      setAdminNewPassword(''); setAdminCurrentPassword('');
    } catch (err: any) {
      notify(err || 'Failed to update profile', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // =========================================================================
  // 10. UNAUTHORIZED GUARD
  // =========================================================================
  if (!isAuthenticated || !isAdmin) {
    return (
      <View style={styles.centerContainer}>
        <StatusBar barStyle="light-content" />
        <Ionicons name="lock-closed-outline" size={56} color="#F5C66B" />
        <Text style={styles.authTitle}>Administrator Portal</Text>
        <Text style={styles.authSubtitle}>
          Sign in with restaurant administrator credentials to manage kitchen, menu, orders, and delivery.
        </Text>
        <TouchableOpacity
          style={styles.goldBtn}
          onPress={() => router.replace('/login?redirect=/admin')}
        >
          <Text style={styles.goldBtnText}>Sign In as Admin</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ marginTop: 16 }} onPress={() => router.replace('/')}>
          <Text style={{ color: '#F5C66B', fontSize: 13 }}>Return to Customer Dining</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // =========================================================================
  // 11. MAIN COCKPIT DASHBOARD (NO SIDEBAR / CLEAN HUB CARDS)
  // =========================================================================
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* TOP HEADER WITH LOGO, LIVE PULSE, REFRESH & DIRECT LOGOUT */}
      <View style={styles.topHeader}>
        <View style={styles.headerLeft}>
          {Boolean(settings?.logo) ? (
            <AppImage size="logo" source={{ uri: settings?.logo }} style={styles.headerLogoThumb} />
          ) : (
            <View style={styles.headerLogoBox}>
              <Ionicons name="restaurant" size={18} color="#0A0907" />
            </View>
          )}
          <View style={styles.headerBrandInfo}>
            <Text style={styles.headerBrandEyebrow}>RESTAURANT ADMIN</Text>
            <Text style={styles.headerBrandTitle} numberOfLines={1} ellipsizeMode="tail">
              {settings?.restaurantName || 'Administration'}
            </Text>
          </View>

          {width >= 560 ? (
            <View style={styles.liveIndicatorBadge}>
              <View style={styles.livePulseDot} />
              <Text style={styles.liveIndicatorText}>LIVE KITCHEN</Text>
            </View>
          ) : (
            <View style={styles.liveIndicatorBadgeCompact}>
              <View style={styles.livePulseDot} />
            </View>
          )}
        </View>

        <View style={styles.headerRight}>
          {/* Quick Refresh */}
          <TouchableOpacity
            style={styles.headerActionBtn}
            disabled={loading}
            accessibilityLabel="Refresh admin data"
            onPress={async () => {
              const result = await dispatch(fetchAdminDashboard());
              if (fetchAdminDashboard.fulfilled.match(result)) notify(result.payload.error || 'Synchronized with live kitchen', result.payload.error ? 'error' : 'success');
              else if (!result.meta.condition) notify(String(result.payload || 'Could not refresh admin data'), 'error');
            }}
          >
            <Ionicons name="refresh" size={17} color="#F5C66B" />
          </TouchableOpacity>

          {/* Direct Logout Button */}
          <TouchableOpacity style={styles.headerLogoutBtn} onPress={handleSignOut}>
            <Ionicons name="log-out-outline" size={16} color="#FF7A85" />
            {width >= 480 && <Text style={styles.headerLogoutText}>Sign Out</Text>}
          </TouchableOpacity>
        </View>
      </View>

      {/* FEEDBACK TOAST */}
      {feedback && (
        <View
          style={[
            styles.feedbackToast,
            feedback.type === 'error' ? styles.toastError : styles.toastSuccess,
          ]}
        >
          <Ionicons
            name={feedback.type === 'error' ? 'alert-circle' : 'checkmark-circle'}
            size={16}
            color="#FFF"
          />
          <Text style={styles.feedbackToastText}>{feedback.text}</Text>
        </View>
      )}

      {/* DASHBOARD CONTENT */}
      <ScrollView
        style={styles.mainScrollView}
        contentContainerStyle={styles.mainScrollContent}
        showsVerticalScrollIndicator={false}
      >
        {loading && (
          <View style={styles.inlineLoader}>
            <ActivityIndicator size="small" color="#F5C66B" />
            <Text style={styles.inlineLoaderText}>Synchronizing with live server...</Text>
          </View>
        )}

        {adminError && <View style={{ backgroundColor: '#361719', borderRadius: 12, padding: 12, marginBottom: 14 }}><Text style={{ color: '#FFADB4', fontSize: 13, lineHeight: 20 }}>{adminError}</Text><TouchableOpacity disabled={loading} onPress={() => void dispatch(fetchAdminDashboard())} style={{ paddingVertical: 8 }}><Text style={{ color: '#F5C66B', fontWeight: '700' }}>{loading ? 'Retrying...' : 'Retry loading data'}</Text></TouchableOpacity></View>}

        {/* TOP LIVE KPIS */}
        <View style={styles.metricsGrid}>
          <View style={[styles.metricCard, isDesktop && styles.metricCardDesktop]}>
            <View style={styles.metricCardHeader}>
              <Text style={styles.metricLabel}>TODAY&apos;S ORDERS</Text>
              <Ionicons name="cart-outline" size={18} color="#F5C66B" />
            </View>
            <Text style={styles.metricVal}>{todayOrders.length}</Text>
            <Text style={styles.metricSub}>Placed today</Text>
          </View>

          <View style={[styles.metricCard, isDesktop && styles.metricCardDesktop]}>
            <View style={styles.metricCardHeader}>
              <Text style={styles.metricLabel}>TODAY&apos;S REVENUE</Text>
              <Ionicons name="cash-outline" size={18} color="#4ECA77" />
            </View>
            <Text style={[styles.metricVal, { color: '#4ECA77' }]}>
              Rs {todayRevenue.toLocaleString()}
            </Text>
            <Text style={styles.metricSub}>Delivered & paid</Text>
          </View>

          <View style={[styles.metricCard, isDesktop && styles.metricCardDesktop]}>
            <View style={styles.metricCardHeader}>
              <Text style={styles.metricLabel}>CONFIRMED ORDERS</Text>
              <Ionicons name="restaurant-outline" size={18} color="#FFA726" />
            </View>
            <Text style={[styles.metricVal, { color: '#FFA726' }]}>{confirmedOrdersCount}</Text>
            <Text style={styles.metricSub}>Confirmed, awaiting delivery</Text>
          </View>

          <View style={[styles.metricCard, isDesktop && styles.metricCardDesktop]}>
            <View style={styles.metricCardHeader}>
              <Text style={styles.metricLabel}>PENDING COD</Text>
              <Ionicons name="wallet-outline" size={18} color="#29B6F6" />
            </View>
            <Text style={[styles.metricVal, { color: '#29B6F6' }]}>{pendingCodCount}</Text>
            <Text style={styles.metricSub}>Cash still to collect</Text>
          </View>
        </View>

        {/* STATUS BANNER */}
        <View style={styles.announcementBanner}>
          <Ionicons
            name={settings?.isAcceptingOrders !== false ? 'checkmark-circle' : 'pause-circle'}
            size={22}
            color={settings?.isAcceptingOrders !== false ? '#4ECA77' : '#FF5B64'}
          />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={styles.announcementTitle}>
              {settings?.isAcceptingOrders !== false
                ? 'Restaurant Dining & Online Ordering is Live'
                : 'Kitchen Ordering is Currently Paused'}
            </Text>
            <Text style={styles.announcementSub}>
              {settings?.openingHours || 'Standard Hours: 12:00 PM - 02:00 AM'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.bannerActionBtn}
            onPress={() => openManagementModal('settings')}
          >
            <Text style={styles.bannerActionText}>Settings</Text>
          </TouchableOpacity>
        </View>

        {/* MANAGEMENT HUB TITLE */}
        <View style={styles.hubHeaderRow}>
          <Text style={styles.hubTitle}>Management Hub</Text>

          <Text style={styles.hubSubtitle}>Tap any section to view & manage operations in popup</Text>
        </View>

        {/* MANAGEMENT HUB CARDS (RESPONSIVE 2/3 COLUMN TILES) */}
        <View style={styles.hubGrid}>
          <TouchableOpacity style={[styles.hubCard, isDesktop && styles.hubCardDesktop]} onPress={() => router.push('./admin-notifications')} accessibilityRole="button" accessibilityLabel="Send promotions and coupons">
            <View style={styles.hubCardTop}><View style={[styles.hubIconBox, { backgroundColor: '#2B2314' }]}><Ionicons name="gift-outline" size={22} color="#F5C66B" /></View></View>
            <Text style={styles.hubCardTitle}>Promotions & Coupons</Text>
            <Text style={styles.hubCardDesc}>Send deals to app customers or share a private coupon with selected guests.</Text>
            <View style={styles.hubCardFooter}><Text style={styles.hubCardActionText}>Create notification</Text><Ionicons name="arrow-forward" size={16} color="#F5C66B" /></View>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.hubCard, isDesktop && styles.hubCardDesktop, styles.chatHubCard]}
            onPress={() => router.push('./admin-chat')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Open customer chats"
          >
            <View style={styles.hubCardTop}>
              <View style={[styles.hubIconBox, { backgroundColor: '#2B2314' }]}>
                <Ionicons name="chatbubbles-outline" size={22} color="#F5C66B" />
              </View>
              <Text style={styles.chatHubTag}>CUSTOMER SUPPORT</Text>
            </View>
            <Text style={styles.hubCardTitle}>Chat App</Text>
            <Text style={[styles.hubCardDesc, styles.chatHubDescription]}>
              Read customer messages, manage unread chats and reply in one place.
            </Text>
            <View style={styles.hubCardFooter}>
              <Text style={[styles.hubCardActionText, { flex: 1, minWidth: 0 }]}>Open conversations</Text>
              <Ionicons name="arrow-forward" size={16} color="#F5C66B" />
            </View>
          </TouchableOpacity>
          {/* 1. ORDERS CARD */}
          <TouchableOpacity
            style={[styles.hubCard, isDesktop && styles.hubCardDesktop]}
            onPress={() => openManagementModal('orders')}
          >
            <View style={styles.hubCardTop}>
              <View style={[styles.hubIconBox, { backgroundColor: '#2B1E0D' }]}>
                <Ionicons name="receipt-outline" size={22} color="#F5C66B" />
              </View>
              {confirmedOrdersCount > 0 ? (
                <View style={styles.badgeOrange}>
                  <Text style={styles.badgeText}>{confirmedOrdersCount} Confirmed</Text>
                </View>
              ) : (
                <View style={styles.badgeMuted}>
                  <Text style={styles.badgeText}>{orders.length} Total</Text>
                </View>
              )}
            </View>
            <Text style={styles.hubCardTitle}>Kitchen & Orders</Text>
            <Text style={styles.hubCardDesc}>
              View incoming orders, mark as delivered, collect COD payment, and preview kitchen tickets.
            </Text>
            <View style={styles.hubCardFooter}>
              <Text style={styles.hubCardActionText}>Manage Orders</Text>
              <Ionicons name="arrow-forward" size={14} color="#F5C66B" />
            </View>
          </TouchableOpacity>

          {/* 2. ACTIVE DELIVERIES CARD */}
          <TouchableOpacity
            style={[styles.hubCard, isDesktop && styles.hubCardDesktop]}
            onPress={() => openManagementModal('delivery')}
          >
            <View style={styles.hubCardTop}>
              <View style={[styles.hubIconBox, { backgroundColor: '#10222D' }]}>
                <Ionicons name="bicycle-outline" size={22} color="#29B6F6" />
              </View>
              {confirmedOrdersCount > 0 ? (
                <View style={styles.badgeBlue}>
                  <Text style={styles.badgeText}>{confirmedOrdersCount} To Deliver</Text>
                </View>
              ) : (
                <View style={styles.badgeMuted}>
                  <Text style={styles.badgeText}>No confirmed orders</Text>
                </View>
              )}
            </View>
            <Text style={styles.hubCardTitle}>Confirmed Orders</Text>
            <Text style={styles.hubCardDesc}>
              Mark confirmed orders as delivered and confirm COD payment collection.
            </Text>
            <View style={styles.hubCardFooter}>
              <Text style={styles.hubCardActionText}>Update Status</Text>
              <Ionicons name="arrow-forward" size={14} color="#F5C66B" />
            </View>
          </TouchableOpacity>

          {/* 3. MENU & DISHES CARD */}
          <TouchableOpacity
            style={[styles.hubCard, isDesktop && styles.hubCardDesktop]}
            onPress={() => openManagementModal('menu')}
          >
            <View style={styles.hubCardTop}>
              <View style={[styles.hubIconBox, { backgroundColor: '#21182A' }]}>
                <Ionicons name="fast-food-outline" size={22} color="#D88BF8" />
              </View>
              <View style={styles.badgeMuted}>
                <Text style={styles.badgeText}>{dishes.length} Dishes</Text>
              </View>
            </View>
            <Text style={styles.hubCardTitle}>Menu & Dishes</Text>
            <Text style={styles.hubCardDesc}>
              Add new dishes, upload photos, change prices, and toggle Sold Out status instantly.
            </Text>
            <View style={styles.hubCardFooter}>
              <Text style={styles.hubCardActionText}>Manage Menu</Text>
              <Ionicons name="arrow-forward" size={14} color="#F5C66B" />
            </View>
          </TouchableOpacity>

          {/* 4. CATEGORIES CARD */}
          <TouchableOpacity
            style={[styles.hubCard, isDesktop && styles.hubCardDesktop]}
            onPress={() => openManagementModal('categories')}
          >
            <View style={styles.hubCardTop}>
              <View style={[styles.hubIconBox, { backgroundColor: '#19261B' }]}>
                <Ionicons name="folder-open-outline" size={22} color="#4ECA77" />
              </View>
              <View style={styles.badgeMuted}>
                <Text style={styles.badgeText}>{categories.length} Categories</Text>
              </View>
            </View>
            <Text style={styles.hubCardTitle}>Cuisine Categories</Text>
            <Text style={styles.hubCardDesc}>
              Organize food menu into categories (Pizza, BBQ, Karahi, Drinks, Desserts).
            </Text>
            <View style={styles.hubCardFooter}>
              <Text style={styles.hubCardActionText}>Manage Categories</Text>
              <Ionicons name="arrow-forward" size={14} color="#F5C66B" />
            </View>
          </TouchableOpacity>

          {/* 5. OFFERS & PROMOS CARD */}
          <TouchableOpacity
            style={[styles.hubCard, isDesktop && styles.hubCardDesktop]}
            onPress={() => openManagementModal('promos')}
          >
            <View style={styles.hubCardTop}>
              <View style={[styles.hubIconBox, { backgroundColor: '#2E1E12' }]}>
                <Ionicons name="pricetag-outline" size={22} color="#FFB74D" />
              </View>
              <View style={styles.badgeMuted}>
                <Text style={styles.badgeText}>{promos.length} Active</Text>
              </View>
            </View>
            <Text style={styles.hubCardTitle}>Offers & Promos</Text>
            <Text style={styles.hubCardDesc}>
              Create discount promo codes, percentage vouchers, and minimum order rules.
            </Text>
            <View style={styles.hubCardFooter}>
              <Text style={styles.hubCardActionText}>Manage Promos</Text>
              <Ionicons name="arrow-forward" size={14} color="#F5C66B" />
            </View>
          </TouchableOpacity>

          {/* 6. CUSTOMER DIRECTORY CARD */}
          <TouchableOpacity
            style={[styles.hubCard, isDesktop && styles.hubCardDesktop]}
            onPress={() => openManagementModal('customers')}
          >
            <View style={styles.hubCardTop}>
              <View style={[styles.hubIconBox, { backgroundColor: '#152427' }]}>
                <Ionicons name="people-outline" size={22} color="#4DD0E1" />
              </View>
              <View style={styles.badgeMuted}>
                <Text style={styles.badgeText}>{customers.length} Registered</Text>
              </View>
            </View>
            <Text style={styles.hubCardTitle}>Customer Directory</Text>
            <Text style={styles.hubCardDesc}>
              View registered customer contact details, phone numbers, and past order histories.
            </Text>
            <View style={styles.hubCardFooter}>
              <Text style={styles.hubCardActionText}>View Customers</Text>
              <Ionicons name="arrow-forward" size={14} color="#F5C66B" />
            </View>
          </TouchableOpacity>

          {/* 7. PAYMENTS & COD CARD */}
          <TouchableOpacity
            style={[styles.hubCard, isDesktop && styles.hubCardDesktop]}
            onPress={() => openManagementModal('payments')}
          >
            <View style={styles.hubCardTop}>
              <View style={[styles.hubIconBox, { backgroundColor: '#1C1F13' }]}>
                <Ionicons name="card-outline" size={22} color="#AED581" />
              </View>
              <View style={styles.badgeMuted}>
                <Text style={styles.badgeText}>COD & Card</Text>
              </View>
            </View>
            <Text style={styles.hubCardTitle}>Payments & COD</Text>
            <Text style={styles.hubCardDesc}>
              Review payment methods, track Cash on Delivery settlements, and paid transactions.
            </Text>
            <View style={styles.hubCardFooter}>
              <Text style={styles.hubCardActionText}>Review Payments</Text>
              <Ionicons name="arrow-forward" size={14} color="#F5C66B" />
            </View>
          </TouchableOpacity>

          {/* 8. SALES REPORTS & ANALYTICS CARD */}
          <TouchableOpacity
            style={[styles.hubCard, isDesktop && styles.hubCardDesktop]}
            onPress={() => openManagementModal('reports')}
          >
            <View style={styles.hubCardTop}>
              <View style={[styles.hubIconBox, { backgroundColor: '#281E15' }]}>
                <Ionicons name="bar-chart-outline" size={22} color="#FFAB91" />
              </View>
              <View style={styles.badgeGold}>
                <Text style={styles.badgeTextGold}>Rs {todayRevenue.toLocaleString()}</Text>
              </View>
            </View>
            <Text style={styles.hubCardTitle}>Sales Reports</Text>
            <Text style={styles.hubCardDesc}>
              Analyze gross sales, order volumes, and see the top-selling dishes breakdown.
            </Text>
            <View style={styles.hubCardFooter}>
              <Text style={styles.hubCardActionText}>View Reports</Text>
              <Ionicons name="arrow-forward" size={14} color="#F5C66B" />
            </View>
          </TouchableOpacity>

          {/* 9. NOTIFICATIONS & ALERTS CARD */}
          <TouchableOpacity
            style={[styles.hubCard, isDesktop && styles.hubCardDesktop]}
            onPress={() => openManagementModal('alerts')}
          >
            <View style={styles.hubCardTop}>
              <View style={[styles.hubIconBox, { backgroundColor: '#2E1517' }]}>
                <Ionicons name="notifications-outline" size={22} color="#FF7A85" />
              </View>
              {unreadNotifs > 0 ? (
                <View style={styles.badgeRed}>
                  <Text style={styles.badgeText}>{unreadNotifs} Unread</Text>
                </View>
              ) : (
                <View style={styles.badgeMuted}>
                  <Text style={styles.badgeText}>All Caught Up</Text>
                </View>
              )}
            </View>
            <Text style={styles.hubCardTitle}>System Alerts</Text>
            <Text style={styles.hubCardDesc}>
              Read incoming customer orders, kitchen notifications, and mark alerts as read.
            </Text>
            <View style={styles.hubCardFooter}>
              <Text style={styles.hubCardActionText}>View Alerts</Text>
              <Ionicons name="arrow-forward" size={14} color="#F5C66B" />
            </View>
          </TouchableOpacity>

          {/* 10. RESTAURANT SETTINGS CARD */}
          <TouchableOpacity
            style={[styles.hubCard, isDesktop && styles.hubCardDesktop]}
            onPress={() => openManagementModal('settings')}
          >
            <View style={styles.hubCardTop}>
              <View style={[styles.hubIconBox, { backgroundColor: '#211D12' }]}>
                <Ionicons name="storefront-outline" size={22} color="#F5C66B" />
              </View>
              <View style={styles.badgeMuted}>
                <Text style={styles.badgeText}>Logo & Info</Text>
              </View>
            </View>
            <Text style={styles.hubCardTitle}>Restaurant Settings</Text>
            <Text style={styles.hubCardDesc}>
              Manage the logo, name, support contacts, opening hours and delivery rules.
            </Text>
            <View style={styles.hubCardFooter}>
              <Text style={styles.hubCardActionText}>Edit Settings</Text>
              <Ionicons name="arrow-forward" size={14} color="#F5C66B" />
            </View>
          </TouchableOpacity>

          {/* 11. ADMIN SECURITY CARD */}
          <TouchableOpacity
            style={[styles.hubCard, isDesktop && styles.hubCardDesktop]}
            onPress={() => openManagementModal('security')}
          >
            <View style={styles.hubCardTop}>
              <View style={[styles.hubIconBox, { backgroundColor: '#1E1925' }]}>
                <Ionicons name="shield-checkmark-outline" size={22} color="#B39DDB" />
              </View>
              <View style={styles.badgeMuted}>
                <Text style={styles.badgeText}>Admin</Text>
              </View>
            </View>
            <Text style={styles.hubCardTitle}>Admin Security</Text>
            <Text style={styles.hubCardDesc}>
              Update administrator credentials, manager phone number, and account password.
            </Text>
            <View style={styles.hubCardFooter}>
              <Text style={styles.hubCardActionText}>Manage Profile</Text>
              <Ionicons name="arrow-forward" size={14} color="#F5C66B" />
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* ========================================================================= */}
      {/* MANAGEMENT POPUP MODAL (CLEAN DEDICATED POPUP FOR ANY CLICKED SECTION)   */}
      {/* ========================================================================= */}
      <Modal
        visible={activeModal !== null && !showDishModal && !showCategoryModal && !showPromoModal && !showRejectModal && !showTicketModal && !showCustomerOrdersModal}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveModal(null)}
      >
        <View style={styles.popupModalOverlay}>
          <View style={[styles.popupModalContainer, isDesktop && styles.popupModalContainerDesktop]}>
            {/* POPUP HEADER WITH CLOSE BUTTON */}
            <View style={styles.popupModalHeader}>
              <View style={styles.popupHeaderLeft}>
                <View style={styles.popupHeaderIconBox}>
                  <Ionicons
                    name={
                      activeModal === 'orders'
                        ? 'receipt-outline'
                        : activeModal === 'delivery'
                        ? 'bicycle-outline'
                        : activeModal === 'menu'
                        ? 'fast-food-outline'
                        : activeModal === 'categories'
                        ? 'folder-outline'
                        : activeModal === 'promos'
                        ? 'pricetag-outline'
                        : activeModal === 'customers'
                        ? 'people-outline'
                        : activeModal === 'payments'
                        ? 'card-outline'
                        : activeModal === 'reports'
                        ? 'bar-chart-outline'
                        : activeModal === 'alerts'
                        ? 'notifications-outline'
                        : activeModal === 'settings'
                        ? 'storefront-outline'
                        : 'shield-checkmark-outline'
                    }
                    size={20}
                    color="#F5C66B"
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.popupModalTitle} numberOfLines={1}>
                    {activeModal === 'orders'
                      ? 'Kitchen Orders Queue'
                      : activeModal === 'delivery'
                      ? 'Confirmed Orders'
                      : activeModal === 'menu'
                      ? 'Dishes Catalog'
                      : activeModal === 'categories'
                      ? 'Cuisine Categories'
                      : activeModal === 'promos'
                      ? 'Promo Codes & Discounts'
                      : activeModal === 'customers'
                      ? 'Customer Directory'
                      : activeModal === 'payments'
                      ? 'Payments & COD Records'
                      : activeModal === 'reports'
                      ? 'Sales Analytics & Reports'
                      : activeModal === 'alerts'
                      ? 'System & Kitchen Alerts'
                      : activeModal === 'settings'
                      ? 'Restaurant Settings'
                      : 'Administrator Security'}
                  </Text>
                  <Text style={styles.popupModalSubtitle} numberOfLines={1}>Restaurant Operations</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.popupCloseBtn}
                onPress={() => setActiveModal(null)}
              >
                <Ionicons name="close" size={20} color="#F5C66B" />
              </TouchableOpacity>
            </View>

            {/* POPUP BODY CONTENT */}
            <ScrollView
              style={styles.popupScrollBody}
              contentContainerStyle={{ padding: 16, paddingBottom: 36 }}
              showsVerticalScrollIndicator={false}
            >
              {adminError && <View style={{ backgroundColor: '#361719', borderRadius: 12, padding: 12, marginBottom: 14 }}><Text style={{ color: '#FFADB4', fontSize: 13, lineHeight: 20 }}>{adminError}</Text><TouchableOpacity disabled={loading} onPress={() => void dispatch(fetchAdminDashboard())} style={{ paddingVertical: 8 }}><Text style={{ color: '#F5C66B', fontWeight: '700' }}>{loading ? 'Retrying...' : 'Retry loading data'}</Text></TouchableOpacity></View>}
              {feedback && <View accessibilityRole="alert" style={{ backgroundColor: feedback.type === 'error' ? '#361719' : '#143121', padding: 12, borderRadius: 10, marginBottom: 12 }}><Text style={{ color: '#FFF0CD', lineHeight: 20 }}>{feedback.text}</Text></View>}
              {/* 1. ORDERS POPUP */}
              {activeModal === 'orders' && (
                <View>
                  <View style={styles.searchBar}>
                    <Ionicons name="search" size={16} color="#8A7E68" />
                    <TextInput
                      style={styles.searchInput}
                      placeholder="Search order #, customer name, phone..."
                      placeholderTextColor="#665D4D"
                      value={orderSearch}
                      onChangeText={setOrderSearch}
                    />
                    {orderSearch.length > 0 && (
                      <TouchableOpacity onPress={() => setOrderSearch('')}>
                        <Ionicons name="close-circle" size={16} color="#8A7E68" />
                      </TouchableOpacity>
                    )}
                  </View>

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                    {['All', 'Active', 'Confirmed', 'Delivered', 'Cancelled'].map(
                      (st) => (
                        <TouchableOpacity
                          key={st}
                          style={[styles.filterChip, orderFilter === st && styles.filterChipActive]}
                          onPress={() => setOrderFilter(st)}
                        >
                          <Text
                            style={[
                              styles.filterChipText,
                              orderFilter === st && styles.filterChipTextActive,
                            ]}
                          >
                            {st}
                          </Text>
                        </TouchableOpacity>
                      )
                    )}
                  </ScrollView>

                  {filteredOrders.map((order) => {
                    const orderId = String(order._id || order.id || 'N/A').slice(-6).toUpperCase();
                    const isDelivered = order.status === 'Delivered';
                    const isRejected = ['Rejected', 'Cancelled'].includes(order.status);
                    const paid = isOrderPaid(order);
                    const methodLabel = getPaymentMethodLabel(order.paymentMethod);

                    return (
                      <View key={String(order._id || order.id)} style={styles.orderFullCard}>
                        <View style={styles.orderCardHeader}>
                          <View>
                            <Text style={styles.orderIdLarge}>ORDER #{orderId}</Text>
                            <Text style={styles.orderDateText}>
                              {new Date(order.createdAt || clockNow).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </Text>
                          </View>
                          <View style={styles.statusPill}>
                            <Text style={styles.statusPillText}>{displayOrderStatus(order.status)}</Text>
                          </View>
                        </View>

                        <View style={styles.customerBox}>
                          <Ionicons name="person-circle-outline" size={16} color="#F5C66B" />
                          <Text style={styles.customerBoxName}>{getOrderCustomerName(order)}</Text>
                          <Text style={styles.customerBoxPhone}>• {getOrderCustomerPhone(order)}</Text>
                        </View>
                        <Text style={styles.addressLine} numberOfLines={2}>
                          📍 {getOrderAddress(order)}
                        </Text>

                        <View style={styles.orderItemsBox}>
                          {(order.items || []).map((item, idx) => (
                            <View key={idx} style={styles.orderItemLine}>
                              <Text style={styles.orderItemQty}>{item.quantity}x</Text>
                              <Text style={styles.orderItemName} numberOfLines={1}>
                                {getItemName(item)}
                              </Text>
                              <Text style={styles.orderItemPrice}>
                                Rs {((item.price || 0) * item.quantity).toLocaleString()}
                              </Text>
                            </View>
                          ))}
                        </View>

                        <View style={styles.statusBadgeRow}>
                          <View style={[styles.riderAssignedBadge, { backgroundColor: '#1B160C', borderColor: '#F5C66B' }]}>
                            <Ionicons name="card-outline" size={14} color="#F5C66B" />
                            <Text style={[styles.riderAssignedText, { color: '#F5C66B' }]}>{methodLabel}</Text>
                          </View>
                          <View style={[styles.riderAssignedBadge, { backgroundColor: paid ? '#0F2416' : '#2A1A0A', borderColor: paid ? '#4ECA77' : '#FFA726' }]}>
                            <Ionicons name={paid ? 'checkmark-circle' : 'time-outline'} size={14} color={paid ? '#4ECA77' : '#FFA726'} />
                            <Text style={[styles.riderAssignedText, { color: paid ? '#4ECA77' : '#FFA726' }]}>
                              {paid ? 'Paid' : 'Pending'}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.orderCardFooter}>
                          <View>
                            <Text style={styles.grandTotalLabel}>TOTAL AMOUNT</Text>
                            <Text style={styles.grandTotalVal}>Rs {order.grandTotal}</Text>
                          </View>

                          <View style={styles.actionButtonGroup}>
                            <TouchableOpacity
                              style={styles.actionBtnSmall}
                              onPress={() => {
                                setTicketOrder(order);
                                setShowTicketModal(true);
                              }}
                            >
                              <Ionicons name="print-outline" size={14} color="#F5C66B" />
                              <Text style={styles.actionBtnSmallText}>Ticket</Text>
                            </TouchableOpacity>

                            {/* Mark Delivered (only for non-delivered, non-cancelled) */}
                            {!isDelivered && !isRejected && (
                              <TouchableOpacity
                                style={[styles.actionBtnSmall, styles.actionBtnDelivered]}
                                onPress={() =>
                                  dispatch(
                                    updateOrderStatusThunk({
                                      orderId: String(order._id || order.id),
                                      status: 'Delivered',
                                    })
                                  )
                                }
                              >
                                <Ionicons name="checkmark-circle" size={14} color="#FFF" />
                                <Text style={styles.actionBtnDeliveredText}>Mark Delivered</Text>
                              </TouchableOpacity>
                            )}

                            {/* Mark Payment Collected (COD: only if not paid yet and not cancelled) */}
                            {!paid && !isRejected && order.paymentMethod === 'Cash on Delivery' && (
                              <TouchableOpacity
                                style={[styles.actionBtnSmall, styles.actionBtnGold]}
                                onPress={() =>
                                  dispatch(
                                    updateOrderStatusThunk({
                                      orderId: String(order._id || order.id),
                                      status: displayOrderStatus(order.status),
                                      isPaid: true,
                                      paymentStatus: 'Paid',
                                    })
                                  )
                                }
                              >
                                <Ionicons name="cash-outline" size={14} color="#0A0907" />
                                <Text style={styles.actionBtnGoldText}>Paid</Text>
                              </TouchableOpacity>
                            )}

                            {/* Cancel/Reject */}
                            {!isDelivered && !isRejected && (
                              <TouchableOpacity
                                style={styles.actionBtnReject}
                                onPress={() => {
                                  setOrderToReject(order);
                                  setShowRejectModal(true);
                                }}
                              >
                                <Ionicons name="close" size={14} color="#FF5B64" />
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* 2. CONFIRMED ORDERS POPUP */}
              {activeModal === 'delivery' && (
                <View>
                  {orders
                    .filter((o) => isOrderActive(o.status))
                    .map((order) => {
                      const orderId = String(order._id || order.id || 'N/A').slice(-6).toUpperCase();
                      const paid = isOrderPaid(order);
                      return (
                        <View key={String(order._id || order.id)} style={styles.deliveryCard}>
                          <View style={styles.deliveryCardHeader}>
                            <View>
                              <Text style={styles.orderIdLarge}>ORDER #{orderId}</Text>
                              <Text style={styles.deliveryCustomerText}>
                                {getOrderCustomerName(order)} • {getOrderCustomerPhone(order)}
                              </Text>
                            </View>
                            <View style={styles.statusPill}>
                              <Text style={styles.statusPillText}>{displayOrderStatus(order.status)}</Text>
                            </View>
                          </View>

                          <Text style={styles.deliveryAddressText}>📍 {getOrderAddress(order)}</Text>

                          <View style={styles.riderInfoPanel}>
                            <View style={[styles.riderAvatar, { backgroundColor: paid ? '#4ECA77' : '#FFA726' }]}>
                              <Ionicons name={paid ? 'checkmark' : 'cash-outline'} size={20} color="#0A0907" />
                            </View>
                            <View style={{ flex: 1, marginLeft: 12 }}>
                              <Text style={styles.riderNameTitle}>
                                Rs {order.grandTotal} — {getPaymentMethodLabel(order.paymentMethod)}
                              </Text>
                              <Text style={styles.riderPhoneSub}>
                                {paid ? 'Payment: Paid' : 'Payment: Pending'}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.deliveryActionsRow}>
                            {order.status !== 'Delivered' && (
                              <TouchableOpacity
                                style={styles.completeDeliveryBtn}
                                onPress={() =>
                                  dispatch(
                                    updateOrderStatusThunk({
                                      orderId: String(order._id || order.id),
                                      status: 'Delivered',
                                    })
                                  )
                                }
                              >
                                <Ionicons name="checkmark-done" size={16} color="#FFF" />
                                <Text style={styles.completeDeliveryText}>Mark Delivered</Text>
                              </TouchableOpacity>
                            )}

                            {!paid && order.paymentMethod === 'Cash on Delivery' && (
                              <TouchableOpacity
                                style={styles.reassignBtn}
                                onPress={() =>
                                  dispatch(
                                    updateOrderStatusThunk({
                                      orderId: String(order._id || order.id),
                                      status: displayOrderStatus(order.status),
                                      isPaid: true,
                                      paymentStatus: 'Paid',
                                    })
                                  )
                                }
                              >
                                <Text style={styles.reassignBtnText}>Mark COD Paid</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                      );
                    })}

                  {orders.filter((o) => isOrderActive(o.status)).length === 0 && (
                    <Text style={styles.emptyNote}>No confirmed orders waiting for delivery.</Text>
                  )}
                </View>
              )}

              {/* 3. MENU POPUP */}
              {activeModal === 'menu' && (
                <View>
                  <View style={styles.popupTopBarActions}>
                    <View style={[styles.searchBar, { flex: 1, marginBottom: 0 }]}>
                      <Ionicons name="search" size={16} color="#8A7E68" />
                      <TextInput
                        style={styles.searchInput}
                        placeholder="Search dishes..."
                        placeholderTextColor="#665D4D"
                        value={dishSearch}
                        onChangeText={setDishSearch}
                      />
                    </View>
                    <TouchableOpacity style={styles.addPrimaryBtn} onPress={() => openDishModal()}>
                      <Ionicons name="add-circle" size={17} color="#0A0907" />
                      <Text style={styles.addPrimaryBtnText}>New Dish</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={[styles.filterRow, { marginTop: 10, marginBottom: 12 }]}>
                    {(['All', 'Available', 'SoldOut'] as const).map((f) => (
                      <TouchableOpacity
                        key={f}
                        style={[styles.filterChip, dishFilter === f && styles.filterChipActive]}
                        onPress={() => setDishFilter(f)}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            dishFilter === f && styles.filterChipTextActive,
                          ]}
                        >
                          {f === 'SoldOut' ? 'Sold Out' : f}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View style={isDesktop ? styles.cardsGrid2Col : undefined}>
                    {filteredDishes.map((dish) => {
                      const dishId = String(dish._id || dish.id);
                      const isAvailable = dish.isAvailable !== false;
                      const catTitle =
                        typeof dish.category === 'object' && dish.category
                          ? (dish.category as any).name
                          : String(dish.category || '');

                      return (
                        <View
                          key={dishId}
                          style={[styles.dishAdminCard, isDesktop && styles.dishAdminCard2Col]}
                        >
                          {typeof dish.image === 'string' && Boolean(dish.image) ? (
                            <AppImage size="card" source={{ uri: dish.image }} style={styles.dishAdminThumb} />
                          ) : (
                            <View style={styles.dishAdminThumbFallback}>
                              <Ionicons name="fast-food-outline" size={24} color="#8A7E68" />
                            </View>
                          )}

                          <View style={styles.dishAdminContent}>
                            <View style={styles.dishAdminRowHeader}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.dishAdminName} numberOfLines={1}>
                                  {dish.name}
                                </Text>
                                <Text style={styles.dishAdminCategory}>{catTitle}</Text>
                              </View>
                              <View style={{ alignItems: 'flex-end' }}>
                                <Text style={styles.dishAdminPrice}>Rs {dish.price}</Text>
                                {Boolean(dish.oldPrice) && (
                                  <Text style={styles.dishAdminOldPrice}>Rs {dish.oldPrice}</Text>
                                )}
                              </View>
                            </View>

                            <Text style={styles.dishAdminDesc} numberOfLines={2}>
                              {dish.description}
                            </Text>

                            <View style={styles.dishActionToolbar}>
                              <TouchableOpacity
                                style={[
                                  styles.toggleAvailBtn,
                                  isAvailable ? styles.availOn : styles.availOff,
                                ]}
                                onPress={() =>
                                  void runAdminAction(dispatch(toggleDishAvailabilityThunk({ dishId, isAvailable: !isAvailable })).unwrap(), 'Availability updated.')
                                }
                              >
                                <Ionicons
                                  name={isAvailable ? 'checkmark-circle' : 'close-circle'}
                                  size={14}
                                  color="#FFF"
                                />
                                <Text style={styles.toggleAvailText}>
                                  {isAvailable ? 'Available' : 'Sold Out'}
                                </Text>
                              </TouchableOpacity>

                              <View style={{ flexDirection: 'row', gap: 6 }}>
                                <TouchableOpacity
                                  style={styles.iconBtnAction}
                                  onPress={() => openDishModal(dish)}
                                >
                                  <Ionicons name="pencil" size={14} color="#F5C66B" />
                                </TouchableOpacity>

                                <TouchableOpacity
                                  style={styles.iconBtnAction}
                                  onPress={() => {
                                    confirmAdminAlert(
                                      'Delete Dish',
                                      `Remove "${dish.name}" from the menu permanently?`,
                                      [
                                        { text: 'Cancel', style: 'cancel' },
                                        {
                                          text: 'Delete',
                                          style: 'destructive',
                                          onPress: () => { void runAdminAction(dispatch(deleteAdminDishThunk(dishId)).unwrap(), 'Dish deleted.'); },
                                        },
                                      ]
                                    );
                                  }}
                                >
                                  <Ionicons name="trash-outline" size={14} color="#FF5B64" />
                                </TouchableOpacity>
                              </View>
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* 4. CATEGORIES POPUP */}
              {activeModal === 'categories' && (
                <View>
                  <View style={styles.popupTopBarActions}>
                    <Text style={styles.sectionHeading}>Categories ({categories.length})</Text>
                    <TouchableOpacity
                      style={styles.addPrimaryBtn}
                      onPress={() => openCategoryModal()}
                    >
                      <Ionicons name="add-circle" size={17} color="#0A0907" />
                      <Text style={styles.addPrimaryBtnText}>New Category</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={isDesktop ? styles.cardsGrid2Col : undefined}>
                    {categories.map((cat) => {
                      const catId = String(cat._id || cat.id);
                      return (
                        <View
                          key={catId}
                          style={[styles.categoryAdminCard, isDesktop && styles.categoryAdminCard2Col]}
                        >
                          {typeof cat.image === 'string' && Boolean(cat.image) ? (
                            <AppImage size="thumb" source={{ uri: cat.image }} style={styles.categoryAdminThumb} />
                          ) : (
                            <View style={styles.categoryAdminThumbFallback}>
                              <Ionicons name="folder-open-outline" size={24} color="#8A7E68" />
                            </View>
                          )}
                          <View style={{ flex: 1, marginLeft: 12 }}>
                            <Text style={styles.catTitle}>{cat.name}</Text>
                            <Text style={styles.catSub} numberOfLines={2}>
                              {cat.description || ''}
                            </Text>
                          </View>
                          <View style={{ flexDirection: 'row', gap: 6 }}>
                            <TouchableOpacity
                              style={styles.iconBtnAction}
                              onPress={() => openCategoryModal(cat)}
                            >
                              <Ionicons name="pencil" size={14} color="#F5C66B" />
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.iconBtnAction}
                              onPress={() => {
                                confirmAdminAlert('Delete Category', `Remove category "${cat.name}"?`, [
                                  { text: 'Cancel', style: 'cancel' },
                                  {
                                    text: 'Delete',
                                    style: 'destructive',
                                    onPress: () => { void runAdminAction(dispatch(deleteAdminCategoryThunk(catId)).unwrap(), 'Category deleted.'); },
                                  },
                                ]);
                              }}
                            >
                              <Ionicons name="trash-outline" size={14} color="#FF5B64" />
                            </TouchableOpacity>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* 5. PROMOS POPUP */}
              {activeModal === 'promos' && (
                <View>
                  <View style={styles.popupTopBarActions}>
                    <Text style={styles.sectionHeading}>Active Vouchers ({promos.length})</Text>
                    <TouchableOpacity style={styles.addPrimaryBtn} onPress={() => openPromoModal()}>
                      <Ionicons name="add-circle" size={17} color="#0A0907" />
                      <Text style={styles.addPrimaryBtnText}>New Promo</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={isDesktop ? styles.cardsGrid2Col : undefined}>
                    {promos.map((promo) => {
                      const promoId = String(promo._id || promo.id);
                      return (
                        <View
                          key={promoId}
                          style={[styles.promoCard, isDesktop && styles.promoCard2Col]}
                        >
                          <View style={styles.promoCardHeader}>
                            <View style={styles.promoCodeBadge}>
                              <Text style={styles.promoCodeText}>{promo.code}</Text>
                            </View>
                            <View style={{ flexDirection: 'row', gap: 6 }}>
                              <TouchableOpacity
                                style={styles.iconBtnAction}
                                onPress={() => openPromoModal(promo)}
                              >
                                <Ionicons name="pencil" size={14} color="#F5C66B" />
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.iconBtnAction}
                                onPress={() => {
                                  confirmAdminAlert('Delete Promo', `Delete promo code "${promo.code}"?`, [
                                    { text: 'Cancel', style: 'cancel' },
                                    {
                                      text: 'Delete',
                                      style: 'destructive',
                                      onPress: () => { void runAdminAction(dispatch(deleteAdminPromoThunk(promoId)).unwrap(), 'Promo deleted.'); },
                                    },
                                  ]);
                                }}
                              >
                                <Ionicons name="trash-outline" size={14} color="#FF5B64" />
                              </TouchableOpacity>
                            </View>
                          </View>

                          <Text style={styles.promoTitle}>{promo.title}</Text>
                          <Text style={styles.promoSub}>
                            Discount:{' '}
                            {promo.discountType === 'percentage'
                              ? `${promo.discountValue}% OFF`
                              : `Rs ${promo.discountValue} OFF`}{' '}
                            • Min Order: Rs {promo.minOrderAmount || 0}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* 6. CUSTOMERS POPUP */}
              {activeModal === 'customers' && (
                <View>
                  <View style={styles.searchBar}>
                    <Ionicons name="search" size={16} color="#8A7E68" />
                    <TextInput
                      style={styles.searchInput}
                      placeholder="Search customers..."
                      placeholderTextColor="#665D4D"
                      value={customerSearch}
                      onChangeText={setCustomerSearch}
                    />
                  </View>

                  <View style={isDesktop ? styles.cardsGrid2Col : undefined}>
                    {filteredCustomers.map((cust) => {
                      const custId = String(cust._id || cust.id);
                      return (
                        <View
                          key={custId}
                          style={[styles.customerCard, isDesktop && styles.customerCard2Col, cust.isBlocked && { opacity: 0.6, borderColor: '#FF5B64' }]}
                        >
                          <View style={styles.customerCardHeader}>
                            <View style={[styles.custAvatar, cust.isBlocked && { backgroundColor: '#3D1A1A' }]}>
                              <Text style={[styles.custAvatarText, cust.isBlocked && { color: '#FF5B64' }]}>
                                {(cust.name || 'C').charAt(0).toUpperCase()}
                              </Text>
                            </View>
                            <View style={{ flex: 1, marginLeft: 12 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <Text style={styles.custName}>{cust.name}</Text>
                                {cust.isBlocked && (
                                  <View style={{ backgroundColor: '#FF5B64', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                                    <Text style={{ color: '#FFF', fontSize: 9, fontWeight: '700' }}>BLOCKED</Text>
                                  </View>
                                )}
                              </View>
                              <Text style={styles.custContact}>{cust.email}</Text>
                              <Text style={styles.custContact}>{cust.phone || 'No phone'}</Text>
                            </View>
                          </View>

                          <View style={styles.custCardFooter}>
                            <Text style={styles.custOrderCount}>Orders: {cust.orderCount ?? 0}</Text>
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                              <TouchableOpacity
                                style={[styles.viewHistoryBtn, { backgroundColor: cust.isBlocked ? '#4ECA77' : '#FF5B64' }]}
                                onPress={async () => {
                                  try {
                                    await dispatch(toggleBlockUserThunk(custId)).unwrap();
                                    notify(cust.isBlocked ? `${cust.name} unblocked` : `${cust.name} blocked`);
                                  } catch (err: any) {
                                    notify(err || 'Failed to update block status', 'error');
                                  }
                                }}
                              >
                                <Ionicons name={cust.isBlocked ? 'lock-open-outline' : 'ban-outline'} size={14} color="#FFF" />
                                <Text style={[styles.viewHistoryBtnText, { color: '#FFF' }]}>{cust.isBlocked ? 'Unblock' : 'Block'}</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={styles.viewHistoryBtn}
                                onPress={() => {
                                  setViewingCustomer(cust);
                                  dispatch(fetchUserOrdersThunk(custId));
                                  setShowCustomerOrdersModal(true);
                                }}
                              >
                                <Ionicons name="receipt-outline" size={14} color="#0A0907" />
                                <Text style={styles.viewHistoryBtnText}>History</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* 7. PAYMENTS POPUP */}
              {activeModal === 'payments' && (
                <View>
                  <View style={styles.filterRow}>
                    {(['All', 'COD', 'Card', 'Unpaid'] as const).map((filter) => (
                      <TouchableOpacity
                        key={filter}
                        style={[styles.filterChip, paymentFilter === filter && styles.filterChipActive]}
                        onPress={() => setPaymentFilter(filter)}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            paymentFilter === filter && styles.filterChipTextActive,
                          ]}
                        >
                          {filter}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {filteredPayments.map((order) => {
                    const orderId = String(order._id || order.id || 'N/A').slice(-6).toUpperCase();
                    const isCOD = order.paymentMethod === 'Cash on Delivery';
                    const paid = isOrderPaid(order);

                    return (
                      <View key={String(order._id || order.id)} style={styles.paymentCard}>
                        <View style={styles.paymentCardHeader}>
                          <View>
                            <Text style={styles.paymentOrderTitle}>ORDER #{orderId}</Text>
                            <Text style={styles.paymentCustomer}>
                              {getOrderCustomerName(order)} • {displayOrderStatus(order.status)}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.paidStatusBadge,
                              paid ? styles.badgePaid : styles.badgeUnpaid,
                            ]}
                          >
                            <Ionicons
                              name={paid ? 'checkmark-circle' : 'time-outline'}
                              size={12}
                              color="#FFF"
                            />
                            <Text style={styles.paidStatusText}>{paid ? 'PAID' : 'PENDING'}</Text>
                          </View>
                        </View>

                        <View style={styles.paymentDetailsRow}>
                          <View>
                            <Text style={styles.paymentMethodLabel}>PAYMENT METHOD</Text>
                            <Text style={styles.paymentMethodVal}>
                              {isCOD ? '💵 Cash On Delivery' : '💳 Card Payment'}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={styles.paymentAmountLabel}>AMOUNT</Text>
                            <Text style={styles.paymentAmountVal}>Rs {order.grandTotal}</Text>
                          </View>
                        </View>

                        {isCOD && !paid && (
                          <TouchableOpacity
                            style={[styles.reassignBtn, { marginTop: 12 }]}
                            onPress={() =>
                              dispatch(
                                updateOrderStatusThunk({
                                  orderId: String(order._id || order.id),
                                  status: displayOrderStatus(order.status),
                                  isPaid: true,
                                  paymentStatus: 'Paid',
                                })
                              )
                            }
                          >
                            <Text style={styles.reassignBtnText}>Mark COD Paid</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}

              {/* 8. REPORTS POPUP */}
              {activeModal === 'reports' && (
                <View>
                  <View style={styles.filterRow}>
                    {(['today', 'week', 'month', 'all'] as const).map((range) => (
                      <TouchableOpacity
                        key={range}
                        style={[styles.filterChip, reportRange === range && styles.filterChipActive]}
                        onPress={() => {
                          setReportRange(range);
                          dispatch(fetchOrderReportsThunk(range));
                        }}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            reportRange === range && styles.filterChipTextActive,
                          ]}
                        >
                          {range.toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View style={styles.metricsGrid}>
                    <View style={[styles.metricCard, { width: '48.5%' }]}>
                      <Text style={styles.metricLabel}>GROSS REVENUE</Text>
                      <Text style={[styles.metricVal, { color: '#F5C66B' }]}>
                        Rs {(
                          reports?.metrics?.totalRevenue ??
                          reports?.totalRevenue ??
                          todayRevenue
                        ).toLocaleString()}
                      </Text>
                    </View>
                    <View style={[styles.metricCard, { width: '48.5%' }]}>
                      <Text style={styles.metricLabel}>TOTAL VOLUME</Text>
                      <Text style={styles.metricVal}>
                        {reports?.metrics?.totalOrders ?? reports?.totalOrders ?? orders.length}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.sectionCard}>
                    <Text style={styles.sectionHeading}>Top Selling Dishes Breakdown</Text>
                    {((reports?.popularDishes && reports.popularDishes.length > 0)
                      ? reports.popularDishes
                      : dishes.slice(0, 5)
                    ).map((item: any, idx: number) => {
                      const name = item.name || item.dish?.name || 'Dish';
                      const soldCount = item.quantity ?? item.count ?? 0;
                      return (
                        <View key={idx} style={styles.rankRow}>
                          <View style={styles.rankBadge}>
                            <Text style={styles.rankBadgeText}>#{idx + 1}</Text>
                          </View>
                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={styles.rankTitle}>{name}</Text>
                            <Text style={styles.rankSub}>{soldCount} servings prepared</Text>
                          </View>
                          <Ionicons name="flame" size={16} color="#F5C66B" />
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* 9. ALERTS POPUP */}
              {activeModal === 'alerts' && (
                <View>
                  <View style={styles.popupTopBarActions}>
                    <Text style={styles.sectionHeading}>Recent Notifications</Text>
                    <TouchableOpacity
                      style={styles.markAllBtn}
                      onPress={() => { void runAdminAction(dispatch(markAllNotificationsReadThunk()).unwrap(), 'Alerts marked as read.'); }}
                    >
                      <Ionicons name="checkmark-done" size={14} color="#F5C66B" />
                      <Text style={styles.markAllBtnText}>Mark All Read</Text>
                    </TouchableOpacity>
                  </View>

                  {notifications.map((notif) => {
                    const notifId = String(notif._id || notif.id);
                    const isUnread = !notif.isRead;

                    return (
                      <TouchableOpacity
                        key={notifId}
                        style={[styles.notifCard, isUnread && styles.notifCardUnread]}
                        onPress={() => {
                          if (isUnread) void runAdminAction(dispatch(markNotificationReadThunk(notifId)).unwrap(), 'Alert marked as read.');
                        }}
                      >
                        <View style={styles.notifIconBox}>
                          <Ionicons
                            name={
                              notif.type === 'order'
                                ? 'receipt-outline'
                                : notif.type === 'alert'
                                ? 'warning-outline'
                                : 'information-circle-outline'
                            }
                            size={18}
                            color="#F5C66B"
                          />
                        </View>
                        <View style={{ flex: 1, marginLeft: 12 }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            <Text style={styles.notifTitle}>{notif.title}</Text>
                            {isUnread && <View style={styles.unreadDot} />}
                          </View>
                          <Text style={styles.notifMessage}>{notif.message}</Text>
                          <Text style={styles.notifTime}>
                            {new Date(notif.createdAt || clockNow).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {/* 10. SETTINGS POPUP */}
              {activeModal === 'settings' && (
                <View style={styles.formContainer}>
                  {/* Logo Picker */}
                  <View style={styles.logoPickerSection}>
                    {logoAsset ? (
                      <AppImage size="card" source={{ uri: logoAsset.uri }} style={styles.logoPreviewLarge} />
                    ) : existingLogo ? (
                      <AppImage size="card" source={{ uri: existingLogo }} style={styles.logoPreviewLarge} />
                    ) : (
                      <View style={styles.logoPlaceholderLarge}>
                        <Ionicons name="image-outline" size={36} color="#8A7E68" />
                      </View>
                    )}
                    <TouchableOpacity
                      style={styles.changeLogoBtn}
                      onPress={() => pickImage('logo')}
                    >
                      <Ionicons name="camera" size={16} color="#0A0907" />
                      <Text style={styles.changeLogoText}>Upload Logo</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.formGroup}>
                    <Text style={styles.fieldLabel}>Restaurant Name</Text>
                    <TextInput
                      style={styles.textInput}
                      accessibilityLabel="Restaurant name" value={settingName}
                      onChangeText={setSettingName}
                      placeholder="Restaurant name"
                      placeholderTextColor="#665D4D"
                    />
                  </View>

                  <View style={styles.formGroup}><Text style={styles.fieldLabel}>Tagline</Text><TextInput accessibilityLabel="App tagline" style={styles.textInput} value={settingTagline} onChangeText={setSettingTagline} placeholder="Your restaurant tagline" placeholderTextColor="#665D4D" maxLength={160}/></View>
                  <View style={styles.formGroup}><Text style={styles.fieldLabel}>WhatsApp Number (with country code)</Text><TextInput accessibilityLabel="WhatsApp support number" style={styles.textInput} value={settingWhatsApp} onChangeText={setSettingWhatsApp} keyboardType="phone-pad" placeholder="International number; blank disables WhatsApp" placeholderTextColor="#665D4D"/></View>
                  {(existingLogo||logoAsset)&&<TouchableOpacity onPress={()=>{setExistingLogo('');setLogoAsset(null);setSettingRemoveLogo(true);}}><Text style={{color:'#FF7A85',paddingBottom:14}}>Remove logo and use restaurant icon</Text></TouchableOpacity>}
                  <View style={styles.formGroup}>
                    <Text style={styles.fieldLabel}>Contact Phone</Text>
                    <TextInput
                      style={styles.textInput}
                      value={settingPhone}
                      onChangeText={setSettingPhone}
                      placeholder="Contact phone"
                      placeholderTextColor="#665D4D"
                    />
                  </View>

                  <View style={styles.formGroup}>
                    <Text style={styles.fieldLabel}>Contact Email</Text>
                    <TextInput
                      style={styles.textInput}
                      value={settingEmail}
                      onChangeText={setSettingEmail}
                      placeholder="Contact email"
                      placeholderTextColor="#665D4D"
                    />
                  </View>

                  <View style={styles.formGroup}>
                    <Text style={styles.fieldLabel}>Restaurant Address</Text>
                    <TextInput
                      style={styles.textInput}
                      value={settingAddress}
                      onChangeText={setSettingAddress}
                      placeholder="Restaurant address"
                      placeholderTextColor="#665D4D"
                    />
                  </View>

                  <View style={styles.formGroup}>
                    <Text style={styles.fieldLabel}>Opening Hours</Text>
                    <TextInput
                      style={styles.textInput}
                      value={settingHours}
                      onChangeText={setSettingHours}
                      placeholder="12:00 PM - 02:00 AM"
                      placeholderTextColor="#665D4D"
                    />
                  </View>

                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <View style={[styles.formGroup, { flex: 1 }]}>
                      <Text style={styles.fieldLabel}>Delivery Fee (Rs)</Text>
                      <TextInput
                        style={styles.textInput}
                        accessibilityLabel="Base delivery fee" value={settingFee}
                        onChangeText={setSettingFee}
                        keyboardType="numeric"
                      />
                    </View>
                    <View style={[styles.formGroup, { flex: 1 }]}>
                      <Text style={styles.fieldLabel}>Min Order (Rs)</Text>
                      <TextInput
                        style={styles.textInput}
                        accessibilityLabel="Minimum order amount" value={settingMinOrder}
                        onChangeText={setSettingMinOrder}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  <View style={styles.formGroup}><Text style={styles.fieldLabel}>Maximum Order (Rs, blank = unlimited)</Text><TextInput accessibilityLabel="Maximum order amount" style={styles.textInput} value={settingMaximum} onChangeText={setSettingMaximum} keyboardType="decimal-pad" placeholder="No maximum" placeholderTextColor="#665D4D"/></View>
                  <View style={styles.formGroup}><Text style={styles.fieldLabel}>Free Delivery From (Rs, blank = disabled)</Text><TextInput accessibilityLabel="Free delivery threshold" style={styles.textInput} value={settingFreeThreshold} onChangeText={setSettingFreeThreshold} keyboardType="decimal-pad" placeholder="Disabled" placeholderTextColor="#665D4D"/></View>
                  <Text style={styles.fieldLabel}>Delivery slabs (optional)</Text><Text style={{color:'#AD9E81',lineHeight:20,marginBottom:12}}>Item subtotal before coupons. From is included; Below is excluded. Blank Below has no upper bound. Gaps use the base fee. Pickup, free-delivery coupons and the free threshold override slabs.</Text>
                  {settingSlabs.map((row,index)=><View key={index} style={{borderWidth:1,borderColor:'#40331E',padding:12,borderRadius:10,marginBottom:12}}><View style={{flexDirection:'row',gap:8}}>{(['minAmount','maxAmount','fee'] as const).map(field=><View key={field} style={{flex:1,minWidth:0}}><Text style={styles.fieldLabel}>{field==='minAmount'?'From (Rs)':field==='maxAmount'?'Below (Rs)':'Fee (Rs)'}</Text><TextInput accessibilityLabel={'Slab '+(index+1)+' '+field} style={styles.textInput} keyboardType="decimal-pad" placeholder={field==='maxAmount'?'Unlimited':'0'} placeholderTextColor="#665D4D" value={row[field]} onChangeText={value=>setSettingSlabs(current=>current.map((item,i)=>i===index?{...item,[field]:value}:item))}/></View>)}</View><TouchableOpacity accessibilityLabel={'Remove slab '+(index+1)} onPress={()=>setSettingSlabs(current=>current.filter((_,i)=>i!==index))} style={{paddingTop:12}}><Text style={{color:'#FF7A85'}}>Remove slab</Text></TouchableOpacity></View>)}
                  <TouchableOpacity disabled={settingSlabs.length>=20} onPress={()=>setSettingSlabs(current=>[...current,{minAmount:'',maxAmount:'',fee:''}])} style={{paddingVertical:14}}><Text style={{color:'#F5C66B'}}>+ Add delivery slab</Text></TouchableOpacity>
                  {/* Open / Paused Master Toggle */}
                  <TouchableOpacity
                    style={[
                      styles.acceptingToggleRow,
                      settingAccepting ? styles.acceptingOn : styles.acceptingOff,
                    ]}
                    onPress={() => setSettingAccepting(!settingAccepting)}
                  >
                    <Ionicons
                      name={settingAccepting ? 'checkmark-circle' : 'close-circle'}
                      size={22}
                      color="#FFF"
                    />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.acceptingToggleTitle}>
                        {settingAccepting ? 'Kitchen is Open & Accepting Orders' : 'Kitchen is Paused'}
                      </Text>
                      <Text style={styles.acceptingToggleSub}>
                        Toggle to immediately stop or resume customer order placement
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.goldBtn, { marginTop: 16 }]}
                    onPress={handleSaveSettings}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <ActivityIndicator size="small" color="#0A0907" />
                    ) : (
                      <Text style={styles.goldBtnText}>Save Restaurant Settings</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {/* 11. SECURITY POPUP */}
              {activeModal === 'security' && (
                <View style={styles.formContainer}>
                  <View style={styles.formGroup}>
                    <Text style={styles.fieldLabel}>Admin Full Name</Text>
                    <TextInput
                      style={styles.textInput}
                      value={adminName}
                      onChangeText={setAdminName}
                      placeholder="Administrator"
                      placeholderTextColor="#665D4D"
                    />
                  </View>

                  <View style={styles.formGroup}>
                    <Text style={styles.fieldLabel}>Contact Phone</Text>
                    <TextInput
                      style={styles.textInput}
                      value={adminPhone}
                      onChangeText={setAdminPhone}
                      placeholder="0300 1234567"
                      placeholderTextColor="#665D4D"
                    />
                  </View>

                  <View style={styles.formGroup}>
                    <Text style={styles.fieldLabel}>Current password (required for a password change)</Text>
                    <TextInput style={styles.textInput} value={adminCurrentPassword} onChangeText={setAdminCurrentPassword} placeholder="Current password (required to change password)" placeholderTextColor="#8A7E68" secureTextEntry autoCapitalize="none" accessibilityLabel="Current password" />
                    <Text style={styles.fieldLabel}>New password (leave blank to keep current)</Text>
                    <TextInput
                      style={styles.textInput}
                      secureTextEntry
                      value={adminNewPassword}
                      onChangeText={setAdminNewPassword}
                      placeholder="Enter at least 8 characters"
                      placeholderTextColor="#665D4D"
                    />
                  </View>

                  <TouchableOpacity
                    style={[styles.goldBtn, { marginTop: 16 }]}
                    onPress={handleUpdateAdminProfile}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <ActivityIndicator size="small" color="#0A0907" />
                    ) : (
                      <Text style={styles.goldBtnText}>Update Administrator Profile</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ========================================================================= */}
      {/* ACTION MODALS (Reject, Ticket, CustomerOrders, Dish, Cat, Promo)          */}
      {/* ========================================================================= */}

      {/* REJECT ORDER MODAL */}
      <Modal
        visible={showRejectModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRejectModal(false)}
      >
        <View style={styles.modalBg}>
          <View style={styles.modalBox}>
            <Text style={[styles.modalTitle, { color: '#FF5B64' }]}>Reject Order</Text>
            <Text style={styles.modalSub}>
              Specify rejection reason for customer cancellation.
            </Text>

            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Reason</Text>
              <TextInput
                style={styles.textInput}
                value={rejectReason}
                onChangeText={setRejectReason}
                placeholder="e.g. Kitchen at maximum capacity"
                placeholderTextColor="#665D4D"
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#2B2315' }]}
                onPress={() => setShowRejectModal(false)}
              >
                <Text style={{ color: '#FFF' }}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#FF5B64' }]}
                onPress={handleConfirmReject}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text style={{ color: '#FFF', fontWeight: 'bold' }}>Confirm Rejection</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* KITCHEN RECEIPT TICKET MODAL */}
      <Modal
        visible={showTicketModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowTicketModal(false)}
      >
        <View style={styles.modalBg}>
          <View style={[styles.modalBox, { maxWidth: 380 }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.receiptPaper}>
                <Text style={styles.receiptBrand}>{settings?.restaurantName || 'Restaurant'}</Text>
                <Text style={styles.receiptSub}>KITCHEN ORDER TICKET (KOT)</Text>
                <View style={styles.receiptDivider} />

                <Text style={styles.receiptText}>
                  Order: #{String(ticketOrder?._id || ticketOrder?.id || '').slice(-6).toUpperCase()}
                </Text>
                <Text style={styles.receiptText}>
                  Time: {new Date(ticketOrder?.createdAt || clockNow).toLocaleString()}
                </Text>
                <Text style={styles.receiptText}>
                  Customer: {ticketOrder ? getOrderCustomerName(ticketOrder) : ''}
                </Text>
                <Text style={styles.receiptText}>
                  Phone: {ticketOrder ? getOrderCustomerPhone(ticketOrder) : ''}
                </Text>
                <Text style={styles.receiptText}>
                  Address: {ticketOrder ? getOrderAddress(ticketOrder) : ''}
                </Text>

                <View style={styles.receiptDivider} />
                <Text style={styles.receiptSectionHeader}>ITEMS TO PREPARE:</Text>

                {(ticketOrder?.items || []).map((i, idx) => (
                  <View key={idx} style={styles.receiptItemRow}>
                    <Text style={styles.receiptItemTitle}>
                      {i.quantity}x {getItemName(i)}
                    </Text>
                    <Text style={styles.receiptItemPrice}>Rs {(i.price || 0) * i.quantity}</Text>
                  </View>
                ))}

                <View style={styles.receiptDivider} />
                <View style={styles.receiptItemRow}>
                  <Text style={[styles.receiptItemTitle, { fontWeight: 'bold' }]}>GRAND TOTAL:</Text>
                  <Text style={[styles.receiptItemPrice, { fontSize: 14 }]}>
                    Rs {ticketOrder?.grandTotal}
                  </Text>
                </View>
                <Text style={[styles.receiptText, { marginTop: 6, textAlign: 'center' }]}>
                  Payment: {ticketOrder?.paymentMethod || 'Cash On Delivery'}
                </Text>
              </View>
            </ScrollView>

            <TouchableOpacity
              style={[styles.goldBtn, { marginTop: 14 }]}
              onPress={() => setShowTicketModal(false)}
            >
              <Text style={styles.goldBtnText}>Close Ticket</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* CUSTOMER ORDER HISTORY MODAL */}
      <Modal
        visible={showCustomerOrdersModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCustomerOrdersModal(false)}
      >
        <View style={styles.modalBg}>
          <View style={[styles.modalBox, { maxWidth: 540, maxHeight: '80%' }]}>
            <Text style={styles.modalTitle}>Order History: {viewingCustomer?.name}</Text>
            <Text style={styles.modalSub}>
              {viewingCustomer?.email} • {viewingCustomer?.phone || 'No phone'}
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              {customerOrders.map((o) => (
                <View key={String(o._id || o.id)} style={styles.historyOrderRow}>
                  <View>
                    <Text style={styles.historyOrderId}>
                      #{String(o._id || o.id).slice(-6).toUpperCase()}
                    </Text>
                    <Text style={styles.historyOrderDate}>
                      {new Date(o.createdAt || clockNow).toLocaleDateString()}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.historyOrderTotal}>Rs {o.grandTotal}</Text>
                    <Text style={styles.historyOrderStatus}>{o.status}</Text>
                  </View>
                </View>
              ))}
              {customerOrders.length === 0 && (
                <Text style={styles.emptyNote}>No previous orders found for this customer.</Text>
              )}
            </ScrollView>

            <TouchableOpacity
              style={[styles.goldBtn, { marginTop: 14 }]}
              onPress={() => setShowCustomerOrdersModal(false)}
            >
              <Text style={styles.goldBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ADD / EDIT DISH MODAL (CLOUDINARY) */}
      <Modal
        visible={showDishModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDishModal(false)}
      >
        <View style={styles.modalBg}>
          <View style={[styles.modalBox, { maxHeight: '90%' }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>{editingDish ? 'Edit Dish' : 'New Dish'}</Text>
              {formError && <View accessibilityRole="alert" style={{ backgroundColor: '#361719', padding: 12, borderRadius: 10, marginVertical: 10 }}><Text style={{ color: '#FFADB4', lineHeight: 20 }}>{formError}</Text></View>}

              <View style={styles.dishImagePickerSection}>
                {dishImageAsset ? (
                  <AppImage size="card" source={{ uri: dishImageAsset.uri }} style={styles.modalImagePreview} />
                ) : dishExistingImage ? (
                  <AppImage size="card" source={{ uri: dishExistingImage }} style={styles.modalImagePreview} />
                ) : (
                  <View style={styles.modalImagePlaceholder}>
                    <Ionicons name="fast-food-outline" size={32} color="#8A7E68" />
                  </View>
                )}
                <TouchableOpacity
                  style={styles.modalPickImageBtn}
                  onPress={() => pickImage('dish')}
                >
                  <Ionicons name="camera" size={14} color="#0A0907" />
                  <Text style={styles.modalPickImageText}>Choose Dish Photo</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.fieldLabel}>Dish Name *</Text>
                <TextInput
                  style={styles.textInput}
                  value={dishName}
                  onChangeText={setDishName}
                  placeholder="Dish name"
                  placeholderTextColor="#665D4D"
                />
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>Price (Rs) *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={dishPrice}
                    onChangeText={setDishPrice}
                    keyboardType="numeric"
                    placeholder="1250"
                    placeholderTextColor="#665D4D"
                  />
                </View>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>Old Price (Rs)</Text>
                  <TextInput
                    style={styles.textInput}
                    value={dishOldPrice}
                    onChangeText={setDishOldPrice}
                    keyboardType="numeric"
                    placeholder="1450"
                    placeholderTextColor="#665D4D"
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.fieldLabel}>Category</Text>
                <TextInput
                  style={styles.textInput}
                  value={dishCategory}
                  onChangeText={setDishCategory}
                  placeholder="Pizza, BBQ, Karahi, Dessert..."
                  placeholderTextColor="#665D4D"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.fieldLabel}>Prep Time</Text>
                <TextInput
                  style={styles.textInput}
                  value={dishPrepTime}
                  onChangeText={setDishPrepTime}
                  placeholder="20-25 min"
                  placeholderTextColor="#665D4D"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.fieldLabel}>Description</Text>
                <TextInput
                  style={[styles.textInput, { height: 60 }]}
                  multiline
                  value={dishDesc}
                  onChangeText={setDishDesc}
                  placeholder="Describe authentic taste and ingredients..."
                  placeholderTextColor="#665D4D"
                />
              </View>

              <TouchableOpacity
                style={[styles.vegToggleBtn, dishIsVeg ? styles.vegOn : styles.vegOff]}
                onPress={() => setDishIsVeg(!dishIsVeg)}
              >
                <Ionicons
                  name={dishIsVeg ? 'leaf' : 'restaurant'}
                  size={16}
                  color={dishIsVeg ? '#4ECA77' : '#F5C66B'}
                />
                <Text style={styles.vegToggleText}>
                  {dishIsVeg ? 'Vegetarian Dish' : 'Non-Vegetarian / Meat'}
                </Text>
              </TouchableOpacity>
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#2B2315' }]}
                onPress={() => setShowDishModal(false)}
              >
                <Text style={{ color: '#FFF' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#F5C66B' }]}
                onPress={handleSaveDish}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#0A0907" />
                ) : (
                  <Text style={{ color: '#0A0907', fontWeight: 'bold' }}>Save Dish</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ADD / EDIT CATEGORY MODAL */}
      <Modal
        visible={showCategoryModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCategoryModal(false)}
      >
        <View style={styles.modalBg}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>
              {editingCategory ? 'Edit Category' : 'New Menu Category'}
            </Text>
            {formError && <View accessibilityRole="alert" style={{ backgroundColor: '#361719', padding: 12, borderRadius: 10, marginVertical: 10 }}><Text style={{ color: '#FFADB4', lineHeight: 20 }}>{formError}</Text></View>}

            <View style={styles.dishImagePickerSection}>
              {catImageAsset ? (
                <AppImage size="card" source={{ uri: catImageAsset.uri }} style={styles.modalImagePreview} />
              ) : catExistingImage ? (
                <AppImage size="card" source={{ uri: catExistingImage }} style={styles.modalImagePreview} />
              ) : (
                <View style={styles.modalImagePlaceholder}>
                  <Ionicons name="folder-outline" size={32} color="#8A7E68" />
                </View>
              )}
              <TouchableOpacity
                style={styles.modalPickImageBtn}
                onPress={() => pickImage('category')}
              >
                <Ionicons name="camera" size={14} color="#0A0907" />
                <Text style={styles.modalPickImageText}>Category Image</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Category Name *</Text>
              <TextInput
                style={styles.textInput}
                value={catName}
                onChangeText={setCatName}
                placeholder="Category name"
                placeholderTextColor="#665D4D"
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Description</Text>
              <TextInput
                style={styles.textInput}
                value={catDesc}
                onChangeText={setCatDesc}
                placeholder=""
                placeholderTextColor="#665D4D"
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#2B2315' }]}
                onPress={() => setShowCategoryModal(false)}
              >
                <Text style={{ color: '#FFF' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#F5C66B' }]}
                onPress={handleSaveCategory}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#0A0907" />
                ) : (
                  <Text style={{ color: '#0A0907', fontWeight: 'bold' }}>Save Category</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ADD / EDIT PROMO MODAL */}
      <Modal
        visible={showPromoModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPromoModal(false)}
      >
        <View style={styles.modalBg}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>{editingPromo ? 'Edit Promo' : 'New Promo Voucher'}</Text>
            {formError && <View accessibilityRole="alert" style={{ backgroundColor: '#361719', padding: 12, borderRadius: 10, marginVertical: 10 }}><Text style={{ color: '#FFADB4', lineHeight: 20 }}>{formError}</Text></View>}

            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Promo Code *</Text>
              <TextInput
                style={[styles.textInput, { textTransform: 'uppercase' }]}
                value={promoCode}
                onChangeText={setPromoCode}
                placeholder="Coupon code"
                placeholderTextColor="#665D4D"
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Title / Label *</Text>
              <TextInput
                style={styles.textInput}
                value={promoTitle}
                onChangeText={setPromoTitle}
                placeholder="Coupon title"
                placeholderTextColor="#665D4D"
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={[styles.formGroup, { flex: 1 }]}>
                <Text style={styles.fieldLabel}>Discount Value *</Text>
                <TextInput
                  style={styles.textInput}
                  value={promoValue}
                  onChangeText={setPromoValue}
                  keyboardType="numeric"
                  placeholder="20"
                  placeholderTextColor="#665D4D"
                />
              </View>
              <View style={[styles.formGroup, { flex: 1 }]}>
                <Text style={styles.fieldLabel}>Min Order (Rs)</Text>
                <TextInput
                  style={styles.textInput}
                  value={promoMinOrder}
                  onChangeText={setPromoMinOrder}
                  keyboardType="numeric"
                  placeholder="500"
                  placeholderTextColor="#665D4D"
                />
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#2B2315' }]}
                onPress={() => setShowPromoModal(false)}
              >
                <Text style={{ color: '#FFF' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#F5C66B' }]}
                onPress={handleSavePromo}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#0A0907" />
                ) : (
                  <Text style={{ color: '#0A0907', fontWeight: 'bold' }}>Save Promo</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// =========================================================================
// 12. LUXURY DARK + GOLD STYLESHEET
// =========================================================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0907',
    width: '100%',
    maxWidth: '100%',
    overflow: 'hidden',
  },
  centerContainer: {
    flex: 1,
    backgroundColor: '#0A0907',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  authTitle: {
    color: '#FFF0CC',
    fontSize: 22,
    fontWeight: 'bold',
    marginTop: 16,
  },
  authSubtitle: {
    color: '#8A7E68',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
    maxWidth: 320,
    lineHeight: 18,
  },

  // TOP APP HEADER
  topHeader: {
    height: 58,
    borderBottomWidth: 1,
    borderBottomColor: '#201A10',
    backgroundColor: '#120F0A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    width: '100%',
    overflow: 'hidden',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
    marginRight: 8,
    overflow: 'hidden',
  },
  headerBrandInfo: {
    flex: 1,
    minWidth: 0,
  },
  headerLogoBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#F5C66B',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerLogoThumb: {
    width: 34,
    height: 34,
    borderRadius: 8,
    flexShrink: 0,
  },
  headerBrandEyebrow: {
    color: '#F5C66B',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  headerBrandTitle: {
    color: '#FFF0CC',
    fontSize: 14,
    fontWeight: 'bold',
  },
  liveIndicatorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#142417',
    borderWidth: 1,
    borderColor: '#2D5E37',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 5,
    flexShrink: 0,
  },
  liveIndicatorBadgeCompact: {
    padding: 5,
    borderRadius: 10,
    backgroundColor: '#142417',
    borderWidth: 1,
    borderColor: '#2D5E37',
    flexShrink: 0,
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ECA77',
  },
  liveIndicatorText: {
    color: '#4ECA77',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 0.8,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  headerActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#1C170F',
    borderWidth: 1,
    borderColor: '#2B2314',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerLogoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#261316',
    borderWidth: 1,
    borderColor: '#541A20',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    flexShrink: 0,
  },
  headerLogoutText: {
    color: '#FF7A85',
    fontSize: 12,
    fontWeight: 'bold',
  },

  // FEEDBACK TOAST
  feedbackToast: {
    marginHorizontal: 14,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toastSuccess: {
    backgroundColor: '#1B4726',
    borderWidth: 1,
    borderColor: '#2F7D43',
  },
  toastError: {
    backgroundColor: '#5A181C',
    borderWidth: 1,
    borderColor: '#9E2A31',
  },
  feedbackToastText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },

  // MAIN SCROLL CONTENT
  mainScrollView: {
    flex: 1,
    backgroundColor: '#0A0907',
    width: '100%',
  },
  mainScrollContent: {
    padding: 12,
    paddingBottom: 90,
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    flexGrow: 1,
    backgroundColor: '#0A0907',
  },
  inlineLoader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  inlineLoaderText: {
    color: '#8A7E68',
    fontSize: 11,
  },

  // METRICS GRID
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    marginBottom: 14,
    width: '100%',
  },
  metricCard: {
    width: '48.5%',
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#2B2314',
    borderRadius: 12,
    padding: 12,
  },
  metricCardDesktop: {
    width: '23.8%',
  },
  metricCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metricLabel: {
    color: '#8A7E68',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.8,
  },
  metricVal: {
    color: '#FFF0CC',
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 4,
  },
  metricSub: {
    color: '#6E624E',
    fontSize: 10,
    marginTop: 2,
  },

  // ANNOUNCEMENT BANNER
  announcementBanner: {
    backgroundColor: '#17140D',
    borderWidth: 1,
    borderColor: '#3D311A',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    width: '100%',
  },
  announcementTitle: {
    color: '#FFF0CC',
    fontSize: 13,
    fontWeight: 'bold',
  },
  announcementSub: {
    color: '#8A7E68',
    fontSize: 11,
    marginTop: 2,
  },
  bannerActionBtn: {
    backgroundColor: '#261F13',
    borderWidth: 1,
    borderColor: '#5A451E',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    flexShrink: 0,
  },
  bannerActionText: {
    color: '#F5C66B',
    fontSize: 11,
    fontWeight: 'bold',
  },

  // HUB HEADER
  hubHeaderRow: {
    marginBottom: 12,
    width: '100%',
  },
  hubTitle: {
    color: '#FFF0CC',
    fontSize: 18,
    fontWeight: 'bold',
  },
  hubSubtitle: {
    color: '#8A7E68',
    fontSize: 11,
    marginTop: 2,
  },

  chatHubCard: { minWidth: 0, overflow: 'hidden', borderColor: '#66502A' },
  chatHubTag: { color: '#C8AB75', fontSize: 9, fontWeight: '700', letterSpacing: 0.7, flexShrink: 1, textAlign: 'right', marginLeft: 10 },
  chatHubDescription: { flexShrink: 1, width: '100%' },

  // HUB CARDS GRID
  hubGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    width: '100%',
  },
  hubCard: {
    width: '100%',
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#2B2314',
    borderRadius: 14,
    padding: 14,
    justifyContent: 'space-between',
  },
  hubCardDesktop: {
    width: '32%',
    minHeight: 170,
  },
  hubCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  hubIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubCardTitle: {
    color: '#FFF0CC',
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  hubCardDesc: {
    color: '#8A7E68',
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 12,
  },
  hubCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: '#201A10',
    paddingTop: 8,
  },
  hubCardActionText: {
    color: '#F5C66B',
    fontSize: 12,
    fontWeight: 'bold',
  },

  // BADGES
  badgeOrange: {
    backgroundColor: '#3E2512',
    borderWidth: 1,
    borderColor: '#784318',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    flexShrink: 0,
  },
  badgeBlue: {
    backgroundColor: '#112938',
    borderWidth: 1,
    borderColor: '#1B4764',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    flexShrink: 0,
  },
  badgeRed: {
    backgroundColor: '#3D1518',
    borderWidth: 1,
    borderColor: '#6F2127',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    flexShrink: 0,
  },
  badgeGold: {
    backgroundColor: '#302613',
    borderWidth: 1,
    borderColor: '#614B20',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    flexShrink: 0,
  },
  badgeMuted: {
    backgroundColor: '#1E1911',
    borderWidth: 1,
    borderColor: '#332717',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    flexShrink: 0,
  },
  badgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  badgeTextGold: {
    color: '#F5C66B',
    fontSize: 10,
    fontWeight: 'bold',
  },

  // POPUP MODAL OVERLAY & CONTAINER
  popupModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 10,
    width: '100%',
  },
  popupModalContainer: {
    width: '100%',
    maxWidth: '100%',
    height: '94%',
    maxHeight: '94%',
    backgroundColor: '#120F0A',
    borderWidth: 1,
    borderColor: '#3D311A',
    borderRadius: 14,
    overflow: 'hidden',
  },
  popupModalContainerDesktop: {
    maxWidth: 860,
  },
  popupModalHeader: {
    flexShrink: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2B2314',
    backgroundColor: '#16130D',
    width: '100%',
  },
  popupHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
    minWidth: 0,
  },
  popupHeaderIconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#261F13',
    borderWidth: 1,
    borderColor: '#4A371B',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  popupModalTitle: {
    color: '#FFF0CC',
    fontSize: 15,
    fontWeight: 'bold',
  },
  popupModalSubtitle: {
    color: '#8A7E68',
    fontSize: 10,
  },
  popupCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#241D12',
    borderWidth: 1,
    borderColor: '#3D311A',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  popupScrollBody: {
    flex: 1,
    minHeight: 0,
    width: '100%',
  },
  popupTopBarActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
    width: '100%',
  },

  // SEARCH & FILTERS
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F0E0A',
    borderWidth: 1,
    borderColor: '#2B2314',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    color: '#FFF',
    fontSize: 13,
    padding: 0,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  filterChip: {
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#2B2314',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 6,
  },
  filterChipActive: {
    backgroundColor: '#F5C66B',
    borderColor: '#F5C66B',
  },
  filterChipText: {
    color: '#C7B99D',
    fontSize: 11,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: '#0A0907',
    fontWeight: 'bold',
  },
  cardsGrid2Col: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },

  // ORDER FULL CARD
  orderFullCard: {
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#2B2314',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  orderCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#201A10',
    paddingBottom: 8,
  },
  orderIdLarge: {
    color: '#F5C66B',
    fontSize: 13,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  orderDateText: {
    color: '#8A7E68',
    fontSize: 11,
    marginTop: 2,
  },
  statusPill: {
    backgroundColor: '#261F13',
    borderWidth: 1,
    borderColor: '#5A451E',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillText: {
    color: '#F5C66B',
    fontSize: 10,
    fontWeight: 'bold',
  },
  customerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  customerBoxName: {
    color: '#FFF0CC',
    fontSize: 13,
    fontWeight: 'bold',
    marginLeft: 6,
  },
  customerBoxPhone: {
    color: '#C7B99D',
    fontSize: 12,
    marginLeft: 6,
  },
  addressLine: {
    color: '#8A7E68',
    fontSize: 11,
    marginTop: 3,
    lineHeight: 16,
  },
  orderItemsBox: {
    backgroundColor: '#0F0E0A',
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
  },
  orderItemLine: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
  },
  orderItemQty: {
    color: '#F5C66B',
    fontSize: 12,
    fontWeight: 'bold',
    width: 26,
  },
  orderItemName: {
    flex: 1,
    color: '#DDD',
    fontSize: 12,
  },
  orderItemPrice: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
  statusBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
    marginBottom: 4,
  },
  riderAssignedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10222D',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    marginTop: 8,
    gap: 6,
  },
  riderAssignedText: {
    color: '#29B6F6',
    fontSize: 11,
    fontWeight: '600',
  },
  orderCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#201A10',
  },
  grandTotalLabel: {
    color: '#8A7E68',
    fontSize: 9,
    fontWeight: 'bold',
  },
  grandTotalVal: {
    color: '#4ECA77',
    fontSize: 15,
    fontWeight: 'bold',
  },
  actionButtonGroup: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  actionBtnSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E1910',
    borderWidth: 1,
    borderColor: '#3D311A',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  actionBtnSmallText: {
    color: '#F5C66B',
    fontSize: 11,
    fontWeight: 'bold',
  },
  actionBtnConfirm: {
    backgroundColor: '#153A1C',
    borderColor: '#297B38',
  },
  actionBtnConfirmText: {
    color: '#4ECA77',
    fontSize: 11,
    fontWeight: 'bold',
  },
  actionBtnGold: {
    backgroundColor: '#F5C66B',
    borderColor: '#F5C66B',
  },
  actionBtnGoldText: {
    color: '#0A0907',
    fontSize: 11,
    fontWeight: 'bold',
  },
  actionBtnDispatch: {
    backgroundColor: '#0288D1',
    borderColor: '#0288D1',
  },
  actionBtnDispatchText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  actionBtnDelivered: {
    backgroundColor: '#2E7D32',
    borderColor: '#2E7D32',
  },
  actionBtnDeliveredText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  actionBtnReject: {
    backgroundColor: '#381316',
    borderWidth: 1,
    borderColor: '#7A1F26',
    padding: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // DELIVERY CARDS
  deliveryCard: {
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#2B2314',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  deliveryCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  deliveryCustomerText: {
    color: '#FFF0CC',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  deliveryAddressText: {
    color: '#8A7E68',
    fontSize: 11,
    marginTop: 4,
  },
  riderInfoPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10171F',
    borderWidth: 1,
    borderColor: '#1C3145',
    padding: 10,
    borderRadius: 8,
    marginTop: 10,
  },
  riderAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#29B6F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  riderNameTitle: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  riderPhoneSub: {
    color: '#8AB4D5',
    fontSize: 11,
  },
  callRiderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F5C66B',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  callRiderText: {
    color: '#0A0907',
    fontSize: 11,
    fontWeight: 'bold',
  },
  deliveryActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 10,
  },
  reassignBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#2B2314',
  },
  reassignBtnText: {
    color: '#F5C66B',
    fontSize: 11,
    fontWeight: 'bold',
  },
  completeDeliveryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#2E7D32',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  completeDeliveryText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: 'bold',
  },

  // PAYMENTS CARD
  paymentCard: {
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#2B2314',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  paymentCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentOrderTitle: {
    color: '#F5C66B',
    fontSize: 13,
    fontWeight: 'bold',
  },
  paymentCustomer: {
    color: '#FFF0CC',
    fontSize: 12,
    marginTop: 1,
  },
  paidStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  badgePaid: {
    backgroundColor: '#2E7D32',
  },
  badgeUnpaid: {
    backgroundColor: '#E65100',
  },
  paidStatusText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  paymentDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#201A10',
  },
  paymentMethodLabel: {
    color: '#8A7E68',
    fontSize: 9,
    fontWeight: 'bold',
  },
  paymentMethodVal: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  paymentAmountLabel: {
    color: '#8A7E68',
    fontSize: 9,
    fontWeight: 'bold',
  },
  paymentAmountVal: {
    color: '#4ECA77',
    fontSize: 15,
    fontWeight: 'bold',
  },

  // DISH & CATEGORY CATALOG
  addPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5C66B',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  addPrimaryBtnText: {
    color: '#0A0907',
    fontSize: 12,
    fontWeight: 'bold',
  },
  dishAdminCard: {
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#2B2314',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
  },
  dishAdminCard2Col: {
    width: '48.5%',
  },
  dishAdminThumb: {
    width: '100%',
    height: 130,
    backgroundColor: '#201A10',
  },
  dishAdminThumbFallback: {
    width: '100%',
    height: 100,
    backgroundColor: '#16130D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dishAdminContent: {
    padding: 10,
  },
  dishAdminRowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  dishAdminName: {
    color: '#FFF0CC',
    fontSize: 13,
    fontWeight: 'bold',
  },
  dishAdminCategory: {
    color: '#8A7E68',
    fontSize: 10,
    marginTop: 1,
  },
  dishAdminPrice: {
    color: '#F5C66B',
    fontSize: 14,
    fontWeight: 'bold',
  },
  dishAdminOldPrice: {
    color: '#776E5B',
    fontSize: 11,
    textDecorationLine: 'line-through',
  },
  dishAdminDesc: {
    color: '#A89B85',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
    marginBottom: 8,
  },
  dishActionToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#201A10',
    paddingTop: 8,
  },
  toggleAvailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  availOn: {
    backgroundColor: '#1B4726',
  },
  availOff: {
    backgroundColor: '#4A1D20',
  },
  toggleAvailText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  iconBtnAction: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: '#241D12',
    borderWidth: 1,
    borderColor: '#3D311A',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // CATEGORY ADMIN CARD
  categoryAdminCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#2B2314',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  categoryAdminCard2Col: {
    width: '48.5%',
  },
  categoryAdminThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
  },
  categoryAdminThumbFallback: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#1E1910',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catTitle: {
    color: '#FFF0CC',
    fontSize: 13,
    fontWeight: 'bold',
  },
  catSub: {
    color: '#8A7E68',
    fontSize: 10,
    marginTop: 2,
  },

  // PROMO CARD
  promoCard: {
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#2B2314',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  promoCard2Col: {
    width: '48.5%',
  },
  promoCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  promoCodeBadge: {
    backgroundColor: '#261F13',
    borderWidth: 1,
    borderColor: '#F5C66B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  promoCodeText: {
    color: '#F5C66B',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  promoTitle: {
    color: '#FFF0CC',
    fontSize: 13,
    fontWeight: 'bold',
    marginTop: 8,
  },
  promoSub: {
    color: '#8A7E68',
    fontSize: 10,
    marginTop: 2,
  },

  // CUSTOMER CARD
  customerCard: {
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#2B2314',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  customerCard2Col: {
    width: '48.5%',
  },
  customerCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  custAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F5C66B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  custAvatarText: {
    color: '#0A0907',
    fontSize: 15,
    fontWeight: 'bold',
  },
  custName: {
    color: '#FFF0CC',
    fontSize: 13,
    fontWeight: 'bold',
  },
  custContact: {
    color: '#8A7E68',
    fontSize: 10,
  },
  custCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#201A10',
  },
  custOrderCount: {
    color: '#C7B99D',
    fontSize: 11,
  },
  viewHistoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F5C66B',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  viewHistoryBtnText: {
    color: '#0A0907',
    fontSize: 10,
    fontWeight: 'bold',
  },

  // REPORTS RANK
  sectionCard: {
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#2B2314',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  sectionHeading: {
    color: '#FFF0CC',
    fontSize: 14,
    fontWeight: 'bold',
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#201A10',
  },
  rankBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#261F13',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadgeText: {
    color: '#F5C66B',
    fontSize: 10,
    fontWeight: 'bold',
  },
  rankTitle: {
    color: '#FFF0CC',
    fontSize: 12,
    fontWeight: '600',
  },
  rankSub: {
    color: '#8A7E68',
    fontSize: 10,
  },

  // NOTIFICATIONS
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#1C170F',
    borderWidth: 1,
    borderColor: '#2B2314',
  },
  markAllBtnText: {
    color: '#F5C66B',
    fontSize: 10,
    fontWeight: 'bold',
  },
  notifCard: {
    flexDirection: 'row',
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#2B2314',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  notifCardUnread: {
    borderColor: '#5A451E',
    backgroundColor: '#1C160D',
  },
  notifIconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#261F13',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifTitle: {
    color: '#FFF0CC',
    fontSize: 12,
    fontWeight: 'bold',
  },
  notifMessage: {
    color: '#8A7E68',
    fontSize: 10,
    marginTop: 2,
    lineHeight: 15,
  },
  notifTime: {
    color: '#554B36',
    fontSize: 9,
    marginTop: 3,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#F5C66B',
  },

  // SETTINGS & FORMS
  formContainer: {
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#2B2314',
    borderRadius: 12,
    padding: 16,
  },
  logoPickerSection: {
    alignItems: 'center',
    marginVertical: 10,
  },
  logoPreviewLarge: {
    width: 70,
    height: 70,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#F5C66B',
  },
  logoPlaceholderLarge: {
    width: 70,
    height: 70,
    borderRadius: 12,
    backgroundColor: '#201A10',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#3D311A',
  },
  changeLogoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5C66B',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginTop: 8,
  },
  changeLogoText: {
    color: '#0A0907',
    fontSize: 11,
    fontWeight: 'bold',
  },
  formGroup: {
    marginBottom: 10,
  },
  fieldLabel: {
    color: '#C7B99D',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  textInput: {
    backgroundColor: '#0F0E0A',
    borderWidth: 1,
    borderColor: '#2B2315',
    borderRadius: 8,
    color: '#FFF',
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
  },
  acceptingToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    marginTop: 6,
  },
  acceptingOn: {
    backgroundColor: '#16381D',
    borderWidth: 1,
    borderColor: '#2A753B',
  },
  acceptingOff: {
    backgroundColor: '#40171B',
    borderWidth: 1,
    borderColor: '#78262C',
  },
  acceptingToggleTitle: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  acceptingToggleSub: {
    color: '#BBB',
    fontSize: 10,
    marginTop: 2,
  },
  goldBtn: {
    backgroundColor: '#F5C66B',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goldBtnText: {
    color: '#0A0907',
    fontSize: 12,
    fontWeight: 'bold',
  },

  // COMMON ACTION MODAL BOXES
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalBox: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#16130D',
    borderWidth: 1,
    borderColor: '#3D311A',
    borderRadius: 12,
    padding: 16,
  },
  modalTitle: {
    color: '#FFF0CC',
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalSub: {
    color: '#8A7E68',
    fontSize: 11,
    marginTop: 2,
    marginBottom: 12,
    lineHeight: 16,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // DISH & CATEGORY IMAGE PICKERS IN MODAL
  dishImagePickerSection: {
    alignItems: 'center',
    marginBottom: 12,
  },
  modalImagePreview: {
    width: '100%',
    height: 130,
    borderRadius: 8,
    backgroundColor: '#201A10',
  },
  modalImagePlaceholder: {
    width: '100%',
    height: 90,
    borderRadius: 8,
    backgroundColor: '#201A10',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#2B2314',
    borderStyle: 'dashed',
  },
  modalPickImageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5C66B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    marginTop: 8,
  },
  modalPickImageText: {
    color: '#0A0907',
    fontSize: 11,
    fontWeight: 'bold',
  },
  vegToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 8,
    marginTop: 4,
    marginBottom: 8,
  },
  vegOn: {
    backgroundColor: '#142A19',
    borderWidth: 1,
    borderColor: '#296335',
  },
  vegOff: {
    backgroundColor: '#241B10',
    borderWidth: 1,
    borderColor: '#4A371B',
  },
  vegToggleText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '600',
  },

  // THERMAL RECEIPT
  receiptPaper: {
    backgroundColor: '#FFFEEA',
    padding: 14,
    borderRadius: 8,
  },
  receiptBrand: {
    color: '#0A0907',
    fontSize: 15,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  receiptSub: {
    color: '#555',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 2,
  },
  receiptDivider: {
    borderBottomWidth: 1,
    borderColor: '#CCC',
    borderStyle: 'dashed',
    marginVertical: 8,
  },
  receiptSectionHeader: {
    color: '#333',
    fontSize: 10,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  receiptText: {
    color: '#444',
    fontSize: 10,
    lineHeight: 15,
  },
  receiptItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  receiptItemTitle: {
    color: '#111',
    fontSize: 11,
    fontWeight: '600',
  },
  receiptItemPrice: {
    color: '#111',
    fontSize: 11,
    fontWeight: 'bold',
  },

  // HISTORY
  historyOrderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#2B2314',
  },
  historyOrderId: {
    color: '#F5C66B',
    fontSize: 12,
    fontWeight: 'bold',
  },
  historyOrderDate: {
    color: '#8A7E68',
    fontSize: 10,
    marginTop: 2,
  },
  historyOrderTotal: {
    color: '#4ECA77',
    fontSize: 13,
    fontWeight: 'bold',
  },
  historyOrderStatus: {
    color: '#C7B99D',
    fontSize: 10,
  },
  emptyNote: {
    color: '#6E624E',
    fontSize: 12,
    textAlign: 'center',
    marginVertical: 12,
    fontStyle: 'italic',
  },
});
