"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ShoppingBag,
  ShieldCheck,
  Check,
  AlertCircle,
  Plus,
  Minus,
  Loader2,
  Store as StoreIcon,
  Calendar,
  Clock,
  Gift,
  Tag,
  Heart,
  CheckCircle2,
  Lock,
  Truck,
} from "lucide-react";
import { Store, Product } from "@/lib/types";
import { formatINR } from "@/lib/utils";
import { validateAndComputePromo } from "@/lib/promos";
import { loadPublicStorefront } from "@/lib/publicStoreLoader";
import { getThemeConfig, getFontFamilyClass } from "@/lib/themes";
import StoreUnavailableView from "@/components/storefront/StoreUnavailableView";

function toLocalDateStr(d: Date): string {
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const dy = String(d.getDate()).padStart(2, "0");
  return `${yr}-${mo}-${dy}`;
}

export default function CheckoutPage() {
  const params = useParams();
  const router = useRouter();
  const slug = (params.slug as string)?.toLowerCase() || "";
  const storageCartKey = `sellnest_cart_${slug}`;
  const storageVariantKey = `sellnest_cart_variants_${slug}`;

  const [store, setStore] = useState<Store | null>(null);
  const [isUnpublishedStore, setIsUnpublishedStore] = useState(false);
  const [isPlanLocked, setIsPlanLocked] = useState(false);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<{ [productId: string]: number }>({});
  const [cartVariants, setCartVariants] = useState<{ [productId: string]: string }>({});
  const [loading, setLoading] = useState(true);

  // Form Fields
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [stateName, setStateName] = useState("Karnataka");
  const [pincode, setPincode] = useState("");
  const [notes, setNotes] = useState("");

  // Delivery Schedule & Customization (using local date, not UTC)
  const getRelativeDate = (offsetDays: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return toLocalDateStr(d);
  };

  const [deliveryDate, setDeliveryDate] = useState(() => getRelativeDate(1));
  const [deliverySlot, setDeliverySlot] = useState("Afternoon (1 PM - 5 PM)");
  const [customMessage, setCustomMessage] = useState("");
  const [dietaryPreference, setDietaryPreference] = useState("Standard");

  // Promo Code State (code + dynamic discount computed from live subtotal)
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(null);
  const [promoMsg, setPromoMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Submitting & Error states
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>("");

  // 1. Load store and cart from localStorage
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const result = await loadPublicStorefront(slug, false);
        if (result.isPlanExpiredLocked) {
          setStore(result.store);
          setIsPlanLocked(true);
          setLoading(false);
          return;
        }
        const storeData = result.store;
        if (!storeData) {
          setLoading(false);
          return;
        }
        if (result.isUnpublished || !storeData.is_published) {
          setStore(storeData);
          setIsUnpublishedStore(true);
          setLoading(false);
          return;
        }
        setStore(storeData);
        setIsUnpublishedStore(false);
        setIsPlanLocked(false);

        const prods = result.products;
        setAllProducts(prods);

        if (typeof window !== "undefined") {
          const savedCart = localStorage.getItem(storageCartKey);
          if (savedCart) {
            const parsed = JSON.parse(savedCart);
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
              setCart(parsed);
            }
          }
          const savedVariants = localStorage.getItem(storageVariantKey);
          if (savedVariants) {
            const parsedV = JSON.parse(savedVariants);
            if (parsedV && typeof parsedV === "object" && !Array.isArray(parsedV)) {
              setCartVariants(parsedV);
            }
          }
        }
      } catch (e) {
        console.error("Error loading checkout data:", e);
      } finally {
        setLoading(false);
      }
    }

    if (slug) {
      loadData();
    } else {
      setLoading(false);
    }
  }, [slug, storageCartKey, storageVariantKey]);

  // Sync cart modifications to localStorage with stock cap enforcement
  const updateQuantity = (productId: string, delta: number) => {
    const product = allProducts.find((p) => p.id === productId);
    setCart((prev) => {
      const current = prev[productId] || 0;
      let next = current + delta;
      if (product && product.stock_quantity > 0 && next > product.stock_quantity) {
        next = product.stock_quantity;
      }
      const updated = { ...prev };
      if (next <= 0) {
        delete updated[productId];
      } else {
        updated[productId] = next;
      }
      localStorage.setItem(storageCartKey, JSON.stringify(updated));
      return updated;
    });
  };

  // Active, non-sold-out cart item objects with resolved variant prices
  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .map(([pId, qty]) => {
        const numericQty = Number(qty) || 0;
        if (numericQty <= 0) return null;
        const product = allProducts.find(
          (p) => p.id === pId && p.is_active !== false && !p.is_sold_out
        );
        if (!product) return null;
        const selectedVariant = cartVariants[pId];
        let unitPrice = product.price;
        if (selectedVariant && product.variants && product.variants.length > 0) {
          const match = product.variants.find((v) => v.name === selectedVariant);
          if (match && match.in_stock !== false) {
            unitPrice = match.price;
          }
        }
        return { product, quantity: numericQty, unitPrice, selectedVariant };
      })
      .filter(Boolean) as Array<{
        product: Product;
        quantity: number;
        unitPrice: number;
        selectedVariant?: string;
      }>;
  }, [cart, cartVariants, allProducts]);

  const subtotal = useMemo(() => {
    return cartItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  }, [cartItems]);

  const deliveryFee = useMemo(() => {
    if (cartItems.length === 0) return 0;
    return subtotal >= 1000 ? 0 : 60;
  }, [cartItems, subtotal]);

  const appliedPromo = useMemo(() => {
    if (!appliedPromoCode) return null;
    const result = validateAndComputePromo(appliedPromoCode, subtotal);
    if (!result.valid || !result.code) return null;
    return {
      code: result.code,
      discount: result.discount,
      description: result.description || "Discount applied",
    };
  }, [appliedPromoCode, subtotal]);

  useEffect(() => {
    if (appliedPromoCode && !appliedPromo) {
      setAppliedPromoCode(null);
      setPromoMsg({
        type: "error",
        text: `${appliedPromoCode} was removed because the cart subtotal no longer meets its minimum requirement.`,
      });
    }
  }, [appliedPromoCode, appliedPromo]);

  const discountAmount = appliedPromo ? appliedPromo.discount : 0;
  const finalTotal = Math.max(0, subtotal + deliveryFee - discountAmount);

  const handleApplyPromo = () => {
    setPromoMsg(null);
    const code = promoInput.trim().toUpperCase();
    if (!code) return;

    const result = validateAndComputePromo(code, subtotal);
    if (!result.valid || !result.code) {
      setPromoMsg({ type: "error", text: result.error || "Invalid promo code." });
      return;
    }

    setAppliedPromoCode(result.code);
    setPromoMsg({
      type: "success",
      text: `Coupon ${result.code} applied! Saved ${formatINR(result.discount)}`,
    });
  };

  const handleRemovePromo = () => {
    setAppliedPromoCode(null);
    setPromoInput("");
    setPromoMsg(null);
  };

  // Validation
  const validateForm = () => {
    const errors: { [key: string]: string } = {};

    if (!fullName.trim() || fullName.trim().length < 2) {
      errors.fullName = "Please enter your full name.";
    }

    const cleanPhone = phone.replace(/[^0-9]/g, "");
    if (!cleanPhone || cleanPhone.length < 10) {
      errors.phone = "Please enter a valid 10-digit mobile number.";
    }

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Please enter a valid email address.";
    }

    if (!deliveryAddress.trim() || deliveryAddress.trim().length < 5) {
      errors.deliveryAddress = "Please enter your full street/apartment delivery address.";
    }

    if (!city.trim()) {
      errors.city = "Please enter your city.";
    }

    if (!stateName.trim()) {
      errors.stateName = "Please enter your state.";
    }

    const cleanPin = pincode.replace(/[^0-9]/g, "");
    if (!cleanPin || cleanPin.length !== 6) {
      errors.pincode = "Please enter a valid 6-digit PIN code.";
    }

    const todayStr = getRelativeDate(0);
    if (deliveryDate && deliveryDate < todayStr) {
      errors.deliveryDate = "Delivery date cannot be in the past.";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    if (!validateForm()) {
      window.scrollTo({ top: 150, behavior: "smooth" });
      return;
    }

    if (cartItems.length === 0) {
      setApiError("Your shopping bag is empty. Please add items before checking out.");
      return;
    }

    setSubmitting(true);

    try {
      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = `ord_sub_${slug}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      }
      const idempotencyKey = idempotencyKeyRef.current;

      const response = await fetch("/api/orders/place", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeSlug: slug,
          idempotencyKey,
          customer: {
            full_name: fullName.trim(),
            phone: phone.trim(),
            email: email.trim() || undefined,
            delivery_address: deliveryAddress.trim(),
            city: city.trim(),
            state: stateName.trim(),
            pincode: pincode.trim(),
            delivery_date: deliveryDate,
            delivery_slot: deliverySlot,
            custom_message: customMessage.trim() || undefined,
            dietary_preference: dietaryPreference,
            promo_code: appliedPromo?.code || undefined,
            notes: notes.trim() || undefined,
          },
          items: cartItems.map((it) => ({
            productId: it.product.id,
            quantity: it.quantity,
            variantName: it.selectedVariant,
          })),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        idempotencyKeyRef.current = "";
        setApiError(result.error || "Failed to place order. Please check your items and try again.");
        setSubmitting(false);
        return;
      }

      // Clear this store's cart in localStorage
      localStorage.removeItem(storageCartKey);
      localStorage.removeItem(storageVariantKey);
      setCart({});
      setCartVariants({});

      const orderIdentifier = result.order.order_code || result.order.id;
      router.push(`/store/${slug}/order-confirmation/${orderIdentifier}`);
    } catch (err: any) {
      console.error("Order submission failure:", err);
      idempotencyKeyRef.current = "";
      setApiError("A network error occurred. Please try again.");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FBFBFA] flex flex-col items-center justify-center p-4">
        <Loader2 className="w-8 h-8 text-purple-600 animate-spin mb-3" />
        <p className="text-xs text-zinc-500 font-medium">Loading checkout...</p>
      </div>
    );
  }

  if (isPlanLocked) {
    return (
      <StoreUnavailableView
        storeName={store?.name}
        logoUrl={store?.logo_url}
      />
    );
  }

  if (!store || isUnpublishedStore) {
    return (
      <div className="min-h-screen bg-[#FBFBFA] flex flex-col items-center justify-center p-6 text-center">
        <h2 className="text-xl font-bold text-zinc-900">
          {isUnpublishedStore ? "Storefront Currently Offline" : "Store Not Found"}
        </h2>
        <p className="text-xs text-zinc-500 mt-1">
          {isUnpublishedStore
            ? "This storefront is not accepting orders right now."
            : "We could not find the store you are looking for."}
        </p>
        <Link href="/" className="mt-4 text-xs font-semibold text-purple-600 hover:underline">
          Return to SellNest &rarr;
        </Link>
      </div>
    );
  }

  const theme = getThemeConfig(store.theme);
  const fontClass = getFontFamilyClass(store.font_family || theme.fontDefault);
  const primaryColor = store.accent_color || theme.defaultAccent;

  return (
    <div className={`min-h-screen ${theme.styles.bodyBg} ${fontClass} text-zinc-900 pb-20`}>
      {/* Header */}
      <header className={`sticky top-0 z-30 transition-all ${theme.styles.headerStyle}`}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <Link
            href={`/store/${slug}`}
            className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 hover:text-zinc-900 group"
          >
            <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
            <span>Back to {store.name}</span>
          </Link>

          <div className="flex items-center gap-1.5 text-xs text-zinc-500 font-medium">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            <span>Secure Checkout</span>
          </div>
        </div>
      </header>

      {/* Main Checkout Container */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 md:py-12">
        <div className="mb-8">
          <h1 className={`text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 ${
            store.theme === "boutique" ? "font-serif" : ""
          }`}>
            Complete Your Order
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1">
            Placing order with <span className="font-semibold text-zinc-800">{store.name}</span>. Delivered fresh to your doorstep.
          </p>
        </div>

        {apiError && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{apiError}</span>
          </div>
        )}

        {cartItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center max-w-lg mx-auto space-y-4 shadow-xs">
            <div className="w-14 h-14 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-400 mx-auto">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-zinc-900">Your shopping bag is empty</h3>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto">
              Explore delicious sourdough, pastries, and artisanal creations from {store.name}.
            </p>
            <Link
              href={`/store/${slug}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-semibold shadow-xs transition-opacity hover:opacity-90"
              style={{ backgroundColor: primaryColor }}
            >
              <span>Explore Products &rarr;</span>
            </Link>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT COLUMN: CUSTOMER DELIVERY DETAILS */}
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white p-6 sm:p-7 rounded-2xl border border-zinc-200 shadow-xs space-y-5">
                <div className="border-b border-zinc-100 pb-3 flex items-center justify-between">
                  <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                    <Truck className="w-4 h-4 text-purple-600" />
                    <span>1. Delivery Information</span>
                  </h2>
                  <span className="text-[11px] text-zinc-400">* Required</span>
                </div>

                <div className="space-y-4 text-xs">
                  {/* Full Name */}
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Aditi Sharma"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 ${
                        formErrors.fullName ? "border-red-400 bg-red-50/20" : "border-zinc-300"
                      }`}
                    />
                    {formErrors.fullName && (
                      <p className="text-[11px] text-red-500 mt-1">{formErrors.fullName}</p>
                    )}
                  </div>

                  {/* Mobile & Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold text-zinc-700 mb-1">
                        Mobile Number * (WhatsApp preferred)
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="+91 98765 43210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 ${
                          formErrors.phone ? "border-red-400 bg-red-50/20" : "border-zinc-300"
                        }`}
                      />
                      {formErrors.phone && (
                        <p className="text-[11px] text-red-500 mt-1">{formErrors.phone}</p>
                      )}
                    </div>

                    <div>
                      <label className="block font-semibold text-zinc-700 mb-1">
                        Email Address <span className="text-zinc-400 font-normal">(Optional)</span>
                      </label>
                      <input
                        type="email"
                        placeholder="aditi@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 ${
                          formErrors.email ? "border-red-400 bg-red-50/20" : "border-zinc-300"
                        }`}
                      />
                      {formErrors.email && (
                        <p className="text-[11px] text-red-500 mt-1">{formErrors.email}</p>
                      )}
                    </div>
                  </div>

                  {/* Street Address */}
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">
                      Street Address & Flat / House No. *
                    </label>
                    <textarea
                      rows={2}
                      required
                      placeholder="e.g. Flat 302, Palm Grove Apts, 12th Main Road, Indiranagar"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 ${
                        formErrors.deliveryAddress
                          ? "border-red-400 bg-red-50/20"
                          : "border-zinc-300"
                      }`}
                    />
                    {formErrors.deliveryAddress && (
                      <p className="text-[11px] text-red-500 mt-1">
                        {formErrors.deliveryAddress}
                      </p>
                    )}
                  </div>

                  {/* City, State, Pincode */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-zinc-700 mb-1">City *</label>
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 ${
                          formErrors.city ? "border-red-400 bg-red-50/20" : "border-zinc-300"
                        }`}
                      />
                      {formErrors.city && (
                        <p className="text-[11px] text-red-500 mt-1">{formErrors.city}</p>
                      )}
                    </div>

                    <div>
                      <label className="block font-semibold text-zinc-700 mb-1">State *</label>
                      <input
                        type="text"
                        required
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 ${
                          formErrors.stateName ? "border-red-400 bg-red-50/20" : "border-zinc-300"
                        }`}
                      />
                      {formErrors.stateName && (
                        <p className="text-[11px] text-red-500 mt-1">{formErrors.stateName}</p>
                      )}
                    </div>

                    <div>
                      <label className="block font-semibold text-zinc-700 mb-1">
                        PIN Code *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="560038"
                        maxLength={6}
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value)}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 ${
                          formErrors.pincode ? "border-red-400 bg-red-50/20" : "border-zinc-300"
                        }`}
                      />
                      {formErrors.pincode && (
                        <p className="text-[11px] text-red-500 mt-1">{formErrors.pincode}</p>
                      )}
                    </div>
                  </div>

                  {/* Special Notes / Instructions */}
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-1">
                      Delivery Landmarks / Extra Notes <span className="text-zinc-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Near Indiranagar Metro, leave at security"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-xs focus:outline-none focus:ring-1 focus:ring-purple-500"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 2: DELIVERY SCHEDULE & CELEBRATION CUSTOMIZATION */}
              <div className="bg-white p-6 sm:p-7 rounded-2xl border border-zinc-200 shadow-xs space-y-5">
                <div className="border-b border-zinc-100 pb-3 flex items-center justify-between">
                  <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-purple-600" />
                    <span>2. Delivery Schedule &amp; Preferences</span>
                  </h2>
                  <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                    Freshly Prepared
                  </span>
                </div>

                <div className="space-y-4 text-xs">
                  {/* Delivery Date Selection */}
                  <div>
                    <label className="block font-semibold text-zinc-700 mb-2 flex items-center justify-between">
                      <span>Preferred Delivery Date *</span>
                      <span className="text-[10px] text-zinc-400 font-normal">Select when you need this</span>
                    </label>

                    {/* Quick Date Chips */}
                    <div className="grid grid-cols-3 gap-2 mb-2.5">
                      {[
                        { label: "Today", date: getRelativeDate(0) },
                        { label: "Tomorrow", date: getRelativeDate(1) },
                        { label: "Day After", date: getRelativeDate(2) },
                      ].map((item) => {
                        const isSelected = deliveryDate === item.date;
                        return (
                          <button
                            type="button"
                            key={item.label}
                            onClick={() => setDeliveryDate(item.date)}
                            className={`py-2 px-3 rounded-xl border text-center font-medium transition-all ${
                              isSelected
                                ? "bg-purple-600 text-white border-purple-600 shadow-xs"
                                : "bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                            }`}
                          >
                            <span className="block font-bold text-xs">{item.label}</span>
                            <span className={`text-[10px] block ${isSelected ? "text-purple-100" : "text-zinc-400"}`}>
                              {new Date(item.date + "T00:00:00").toLocaleDateString("en-IN", {
                                month: "short",
                                day: "numeric",
                              })}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-zinc-500 text-[11px] shrink-0">Or pick custom date:</span>
                      <input
                        type="date"
                        min={getRelativeDate(0)}
                        max={getRelativeDate(30)}
                        value={deliveryDate}
                        onChange={(e) => setDeliveryDate(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-zinc-300 text-xs text-zinc-800 bg-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                      />
                    </div>
                  </div>

                  {/* Delivery Slot Selection */}
                  <div className="pt-2 border-t border-zinc-100">
                    <label className="block font-semibold text-zinc-700 mb-2 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Preferred Delivery Time Slot *</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {[
                        { id: "Morning (10 AM - 1 PM)", title: "Morning", time: "10 AM – 1 PM" },
                        { id: "Afternoon (1 PM - 5 PM)", title: "Afternoon", time: "1 PM – 5 PM" },
                        { id: "Evening (5 PM - 8 PM)", title: "Evening", time: "5 PM – 8 PM" },
                      ].map((slot) => {
                        const isSelected = deliverySlot === slot.id;
                        return (
                          <button
                            type="button"
                            key={slot.id}
                            onClick={() => setDeliverySlot(slot.id)}
                            className={`p-2.5 rounded-xl border text-left transition-all ${
                              isSelected
                                ? "bg-purple-50/70 border-purple-500 text-purple-900 shadow-2xs"
                                : "bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300"
                            }`}
                          >
                            <span className="font-bold text-xs block">{slot.title}</span>
                            <span className="text-[10px] text-zinc-500 block">{slot.time}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Custom Message on Cake / Gift Note */}
                  <div className="pt-2 border-t border-zinc-100">
                    <label className="block font-semibold text-zinc-700 mb-1 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Gift className="w-3.5 h-3.5 text-purple-600" />
                        <span>Message on Cake / Box Greeting</span>
                      </span>
                      <span className="text-[10px] text-zinc-400 font-normal">Optional &bull; Max 80 chars</span>
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      placeholder="e.g. Happy 25th Birthday Rhea! 🎂"
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 placeholder:text-zinc-400"
                    />
                  </div>

                  {/* Dietary Preference Selection */}
                  <div className="pt-2 border-t border-zinc-100">
                    <label className="block font-semibold text-zinc-700 mb-2 flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Dietary Preference</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        "Standard",
                        "100% Eggless 🌱",
                        "Gluten-Free 🌾",
                        "Less Sugar 🍯",
                        "Nut-Free 🚫🥜",
                      ].map((diet) => {
                        const isSelected = dietaryPreference === diet;
                        return (
                          <button
                            type="button"
                            key={diet}
                            onClick={() => setDietaryPreference(diet)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                              isSelected
                                ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                                : "bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                            }`}
                          >
                            {diet}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Trust Callout */}
              <div className="p-4 rounded-xl bg-purple-50/60 border border-purple-200/70 flex items-start gap-3 text-xs text-purple-950">
                <ShieldCheck className="w-5 h-5 text-purple-700 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <p className="font-semibold text-purple-900">Direct Maker Confirmation</p>
                  <p className="text-[11px] text-purple-700 mt-0.5">
                    Your order is confirmed directly by {store.name}. You will receive a direct WhatsApp order notification with your order number.
                  </p>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: ORDER SUMMARY */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white p-6 sm:p-7 rounded-2xl border border-zinc-200 shadow-xs space-y-5 sticky top-20">
                <div className="border-b border-zinc-100 pb-3 flex items-center justify-between">
                  <h3 className="font-bold text-base text-zinc-900">Order Summary</h3>
                  <span className="text-xs text-zinc-500">
                    {cartItems.length} item{cartItems.length === 1 ? "" : "s"}
                  </span>
                </div>

                {/* Items List */}
                <div className="divide-y divide-zinc-100 max-h-80 overflow-y-auto pr-1">
                  {cartItems.map(({ product, quantity: qty, unitPrice, selectedVariant }) => (
                    <div key={product.id} className="py-3 flex items-center gap-3">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="w-12 h-12 rounded-lg object-cover border border-zinc-200"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-400">
                          <StoreIcon className="w-5 h-5" />
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-xs text-zinc-900 truncate">
                          {product.name}
                          {selectedVariant ? ` (${selectedVariant})` : ""}
                        </h4>
                        <p className="text-[11px] text-zinc-400">
                          {formatINR(unitPrice)} &times; {qty}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className="flex items-center bg-zinc-100 rounded-lg p-0.5 border border-zinc-200">
                          <button
                            type="button"
                            onClick={() => updateQuantity(product.id, -1)}
                            className="p-1 hover:bg-white rounded text-zinc-600"
                          >
                            <Minus className="w-2.5 h-2.5" />
                          </button>
                          <span className="px-1.5 text-xs font-bold text-zinc-900">{qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(product.id, 1)}
                            className="p-1 hover:bg-white rounded text-zinc-600"
                          >
                            <Plus className="w-2.5 h-2.5" />
                          </button>
                        </div>

                        <span className="font-bold text-xs text-zinc-950 w-16 text-right">
                          {formatINR(unitPrice * qty)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Promo / Coupon Code */}
                <div className="border-t border-zinc-100 pt-3">
                  <div className="flex items-center gap-1.5 mb-2">
                    <Tag className="w-3.5 h-3.5 text-purple-600" />
                    <span className="text-xs font-bold text-zinc-900">Have a coupon code?</span>
                  </div>

                  {!appliedPromo ? (
                    <div className="space-y-1.5">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="e.g. WELCOME10"
                          value={promoInput}
                          onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                          className="flex-1 px-3 py-1.5 rounded-xl border border-zinc-300 font-mono text-xs uppercase focus:outline-none focus:ring-1 focus:ring-purple-500"
                        />
                        <button
                          type="button"
                          onClick={handleApplyPromo}
                          className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-2xs transition-colors"
                        >
                          Apply
                        </button>
                      </div>
                      <p className="text-[10px] text-zinc-400">
                        Try codes: <strong className="text-purple-700">WELCOME10</strong> (10% off) or <strong className="text-purple-700">FESTIVE50</strong> (₹50 off)
                      </p>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
                      <div>
                        <div className="flex items-center gap-1 text-emerald-800 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{appliedPromo.code}</span>
                        </div>
                        <span className="text-[10px] text-emerald-700">{appliedPromo.description}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemovePromo}
                        className="text-[11px] font-semibold text-red-600 hover:text-red-700 underline ml-2"
                      >
                        Remove
                      </button>
                    </div>
                  )}

                  {promoMsg && !appliedPromo && (
                    <p
                      className={`text-[11px] mt-1.5 ${
                        promoMsg.type === "success" ? "text-emerald-600 font-medium" : "text-red-500"
                      }`}
                    >
                      {promoMsg.text}
                    </p>
                  )}
                </div>

                {/* Pricing Breakdown */}
                <div className="border-t border-zinc-100 pt-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-zinc-600">
                    <span>Subtotal</span>
                    <span className="font-semibold text-zinc-900">{formatINR(subtotal)}</span>
                  </div>

                  {appliedPromo && (
                    <div className="flex items-center justify-between text-emerald-700 font-medium">
                      <span>Discount ({appliedPromo.code})</span>
                      <span>-{formatINR(discountAmount)}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-zinc-600">
                    <span className="flex items-center gap-1">
                      <span>Delivery Charges</span>
                      {deliveryFee === 0 && (
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1 py-0.2 rounded">
                          FREE
                        </span>
                      )}
                    </span>
                    <span className="font-semibold text-zinc-900">
                      {deliveryFee === 0 ? "FREE" : formatINR(deliveryFee)}
                    </span>
                  </div>

                  {subtotal < 1000 && (
                    <p className="text-[10px] text-zinc-400 italic">
                      Add {formatINR(1000 - subtotal)} more for free delivery!
                    </p>
                  )}

                  <div className="pt-2 border-t border-zinc-200/80 flex items-center justify-between text-base font-extrabold text-zinc-950">
                    <span>Total Amount</span>
                    <span className="text-lg text-purple-700">{formatINR(finalTotal)}</span>
                  </div>
                </div>

                {/* Confirm & Place Order Button */}
                <button
                  type="submit"
                  disabled={submitting || cartItems.length === 0}
                  className="w-full py-3.5 px-4 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.99] hover:opacity-95 disabled:opacity-50"
                  style={{ backgroundColor: primaryColor }}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Securing Your Order...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Confirm & Place Order ({formatINR(finalTotal)})</span>
                    </>
                  )}
                </button>

                <p className="text-[11px] text-zinc-400 text-center leading-relaxed">
                  By placing your order, you agree to receive delivery updates directly on WhatsApp from {store.name}.
                </p>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

