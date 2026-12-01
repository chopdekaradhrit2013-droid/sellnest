import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createOrder, getStoreBySlug, getStoreProducts, getStoreSubscription } from "@/lib/dashboardService";
import { getStorePlanLockStatus } from "@/lib/planExpiry";
import { notifyNewOrder, notifyProductOutOfStock } from "@/lib/notificationService";
import { validateAndComputePromo } from "@/lib/promos";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";
import { Product } from "@/lib/types";
import { escapeSqlLike } from "@/lib/utils";

const recentSubmissions = new Map<string, { timestamp: number; response: any }>();

function cleanupOldSubmissions() {
  const now = Date.now();
  recentSubmissions.forEach((val, key) => {
    if (now - val.timestamp > 15000) {
      recentSubmissions.delete(key);
    }
  });
}

function asTrimmedString(val: unknown): string {
  return typeof val === "string" ? val.trim() : "";
}

interface NormalizedReqItem {
  productId: string;
  quantity: number;
  variantName?: string;
}

function validateAndAggregateItems(rawItems: unknown): {
  items?: NormalizedReqItem[];
  error?: string;
} {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { error: "Your shopping bag is empty." };
  }

  const normalized: NormalizedReqItem[] = [];
  for (const raw of rawItems) {
    if (!raw || typeof raw !== "object") {
      return { error: "Invalid item in shopping bag." };
    }
    const productId = typeof (raw as any).productId === "string" ? (raw as any).productId.trim() : "";
    if (!productId) {
      return { error: "Invalid product identifier in shopping bag." };
    }
    const parsedQty = Number((raw as any).quantity);
    if (!Number.isInteger(parsedQty) || parsedQty < 1 || parsedQty > 100) {
      return { error: "Item quantities must be whole numbers between 1 and 100." };
    }
    const variantName =
      typeof (raw as any).variant === "string" && (raw as any).variant.trim()
        ? (raw as any).variant.trim()
        : typeof (raw as any).variantName === "string" && (raw as any).variantName.trim()
        ? (raw as any).variantName.trim()
        : undefined;

    const existing = normalized.find(
      (n) => n.productId === productId && n.variantName === variantName
    );
    if (existing) {
      existing.quantity += parsedQty;
    } else {
      normalized.push({ productId, quantity: parsedQty, variantName });
    }
  }

  return { items: normalized };
}

function resolveLineItemPriceAndCheckStock(
  product: Product,
  reqItem: NormalizedReqItem,
  totalProductQtyRequested: number
): { unitPrice?: number; displayName?: string; error?: string } {
  if (product.is_active === false) {
    return { error: `Product "${product.name}" is currently unavailable.` };
  }
  if (product.is_sold_out) {
    return { error: `Product "${product.name}" is currently sold out.` };
  }

  // Stock enforcement: stock_quantity === 0 (and not is_sold_out) represents "Made to Order"
  if (
    typeof product.stock_quantity === "number" &&
    product.stock_quantity > 0 &&
    product.stock_quantity < totalProductQtyRequested
  ) {
    return {
      error: `Insufficient stock for "${product.name}". Only ${product.stock_quantity} left in stock.`,
    };
  }

  let unitPrice = Number(product.price) || 0;
  let displayName = product.name;

  if (reqItem.variantName && Array.isArray(product.variants) && product.variants.length > 0) {
    const matchedVariant = product.variants.find(
      (v) => v.name.toLowerCase() === reqItem.variantName!.toLowerCase()
    );
    if (!matchedVariant) {
      return { error: `Selected option "${reqItem.variantName}" is no longer available for "${product.name}".` };
    }
    if (matchedVariant.in_stock === false) {
      return { error: `Option "${matchedVariant.name}" for "${product.name}" is out of stock.` };
    }
    unitPrice = Number(matchedVariant.price) || unitPrice;
    displayName = `${product.name} (${matchedVariant.name})`;
  }

  return { unitPrice, displayName };
}

export async function POST(request: NextRequest) {
  cleanupOldSubmissions();

  try {
    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const storeSlug = asTrimmedString(body?.storeSlug).toLowerCase();
    const customer = body?.customer;
    const idempotencyKey = asTrimmedString(body?.idempotencyKey);

    if (idempotencyKey && recentSubmissions.has(idempotencyKey)) {
      const cached = recentSubmissions.get(idempotencyKey)!;
      return NextResponse.json(cached.response);
    }

    if (!storeSlug) {
      return NextResponse.json({ error: "Store slug is required." }, { status: 400 });
    }

    if (!customer || typeof customer !== "object") {
      return NextResponse.json(
        { error: "Customer name, mobile number, and delivery address are required." },
        { status: 400 }
      );
    }

    const customerName = asTrimmedString(customer.full_name);
    const customerPhoneRaw = asTrimmedString(customer.phone);
    const customerEmail = asTrimmedString(customer.email);
    const deliveryAddress = asTrimmedString(customer.delivery_address);
    const city = asTrimmedString(customer.city) || "Bengaluru";
    const state = asTrimmedString(customer.state) || "Karnataka";
    const pincode = asTrimmedString(customer.pincode) || "560001";
    const deliveryDate = asTrimmedString(customer.delivery_date);
    const deliverySlot = asTrimmedString(customer.delivery_slot);
    const customMessage = asTrimmedString(customer.custom_message);
    const dietaryPreference = asTrimmedString(customer.dietary_preference);
    const promoCodeInput = asTrimmedString(customer.promo_code);
    const notes = asTrimmedString(customer.notes);

    if (!customerName || !customerPhoneRaw || !deliveryAddress) {
      return NextResponse.json(
        { error: "Customer name, mobile number, and delivery address are required." },
        { status: 400 }
      );
    }

    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    const cleanPhone = customerPhoneRaw.replace(/[^0-9]/g, "");
    if (cleanPhone.length < 10) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit mobile number." },
        { status: 400 }
      );
    }

    const { items, error: itemsValidationErr } = validateAndAggregateItems(body?.items);
    if (itemsValidationErr || !items) {
      return NextResponse.json({ error: itemsValidationErr || "Invalid bag items." }, { status: 400 });
    }

    // Helper for demo / local fallback path
    const placeLocalOrDemoOrder = async () => {
      const { store, isUnpublished } = await getStoreBySlug(storeSlug, false);
      if (!store) {
        return NextResponse.json({ error: "Storefront not found." }, { status: 404 });
      }
      if (isUnpublished || !store.is_published) {
        return NextResponse.json(
          { error: "This storefront is currently offline and not accepting orders." },
          { status: 403 }
        );
      }

      const localSub = await getStoreSubscription(store.id, store.seller_id);
      if (getStorePlanLockStatus(store, localSub).isLocked) {
        return NextResponse.json(
          { error: "This storefront is temporarily unavailable." },
          { status: 403 }
        );
      }

      const allProds = await getStoreProducts(store.id);
      const qtyByProduct = new Map<string, number>();
      for (const it of items) {
        qtyByProduct.set(it.productId, (qtyByProduct.get(it.productId) || 0) + it.quantity);
      }

      let trustedSubtotal = 0;
      const orderItemsToSave: Array<{
        product_id?: string;
        product_name: string;
        quantity: number;
        unit_price: number;
        total_price: number;
      }> = [];

      for (const reqItem of items) {
        const product = allProds.find((p) => p.id === reqItem.productId);
        if (!product) {
          return NextResponse.json(
            { error: "A product in your bag is no longer available." },
            { status: 400 }
          );
        }

        const totalProdQty = qtyByProduct.get(reqItem.productId) || reqItem.quantity;
        const resolved = resolveLineItemPriceAndCheckStock(product, reqItem, totalProdQty);
        if (resolved.error || resolved.unitPrice === undefined || !resolved.displayName) {
          return NextResponse.json({ error: resolved.error || "Invalid item." }, { status: 400 });
        }

        const lineTotal = resolved.unitPrice * reqItem.quantity;
        trustedSubtotal += lineTotal;

        orderItemsToSave.push({
          product_id: product.id,
          product_name: resolved.displayName,
          quantity: reqItem.quantity,
          unit_price: resolved.unitPrice,
          total_price: lineTotal,
        });
      }

      const promoResult = validateAndComputePromo(promoCodeInput, trustedSubtotal);
      if (promoCodeInput && !promoResult.valid) {
        return NextResponse.json(
          { error: promoResult.error || "Invalid promo code." },
          { status: 400 }
        );
      }
      const discountAmount = promoResult.discount;
      const deliveryFee = trustedSubtotal >= 1000 ? 0 : 60;
      const finalTotal = Math.max(0, trustedSubtotal + deliveryFee - discountAmount);
      const orderCode = `SN-${crypto.randomInt(100000, 1000000)}`;

      const { data: createdOrder, error: createErr } = await createOrder(
        store.id,
        {
          order_code: orderCode,
          customer_name: customerName,
          customer_phone: customerPhoneRaw,
          customer_email: customerEmail || undefined,
          delivery_address: deliveryAddress,
          city,
          state,
          pincode,
          delivery_date: deliveryDate || undefined,
          delivery_slot: deliverySlot || undefined,
          custom_message: customMessage || undefined,
          dietary_preference: dietaryPreference || undefined,
          discount_amount: discountAmount,
          promo_code: promoResult.code || undefined,
          subtotal_amount: trustedSubtotal,
          delivery_fee: deliveryFee,
          total_amount: finalTotal,
          status: "pending",
          notes,
        },
        orderItemsToSave
      );

      if (createErr || !createdOrder) {
        return NextResponse.json(
          { error: createErr || "Failed to create order." },
          { status: 500 }
        );
      }

      try {
        await notifyNewOrder({
          sellerId: store.seller_id || "seller-1",
          sellerEmail: store.email || "maker@thebutterroom.in",
          sellerName: store.name || "Artisan Seller",
          storeName: store.name,
          orderCode,
          totalAmount: finalTotal,
          customerName,
          customerEmail: customerEmail || undefined,
          customerPhone: customerPhoneRaw,
          deliveryAddress,
          items: orderItemsToSave,
        });

        for (const [prodId, reqQty] of Array.from(qtyByProduct.entries())) {
          const product = allProds.find((p) => p.id === prodId);
          if (
            product &&
            typeof product.stock_quantity === "number" &&
            product.stock_quantity > 0 &&
            product.stock_quantity - reqQty <= 0
          ) {
            await notifyProductOutOfStock({
              sellerId: store.seller_id || "seller-1",
              productName: product.name,
              productId: product.id,
            });
          }
        }
      } catch (notifErr) {
        console.warn("Order notification dispatch warning:", notifErr);
      }

      const successResp = {
        success: true,
        order: {
          id: createdOrder.id,
          order_code: orderCode,
          customer_name: createdOrder.customer_name,
          total_amount: finalTotal,
          delivery_fee: deliveryFee,
          subtotal_amount: trustedSubtotal,
          discount_amount: discountAmount,
          promo_code: promoResult.code,
          items_count: orderItemsToSave.length,
          store_slug: store.slug,
          store_name: store.name,
          whatsapp_number: store.whatsapp_number,
        },
      };

      if (idempotencyKey) {
        recentSubmissions.set(idempotencyKey, {
          timestamp: Date.now(),
          response: successResp,
        });
      }

      return NextResponse.json(successResp);
    };

    if (!isSupabaseConfigured()) {
      return await placeLocalOrDemoOrder();
    }

    // -------------------------------------------------------------
    // LIVE SUPABASE TRANSACTION & VALIDATION
    // -------------------------------------------------------------
    const supabase = await createServiceRoleSupabaseClient();

    const { data: store, error: storeErr } = await supabase
      .from("stores")
      .select("id, name, slug, whatsapp_number, is_published, seller_id, email, plan_id, plan_expires_at, selected_hero, installed_components")
      .ilike("slug", escapeSqlLike(storeSlug))
      .maybeSingle();

    if (storeErr || !store) {
      return await placeLocalOrDemoOrder();
    }

    if (!store.is_published) {
      return NextResponse.json(
        { error: "This storefront is currently offline and not accepting orders." },
        { status: 403 }
      );
    }

    const { data: storeSub } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("store_id", store.id)
      .maybeSingle();

    if (getStorePlanLockStatus(store as any, storeSub as any).isLocked) {
      return NextResponse.json(
        { error: "This storefront is temporarily unavailable." },
        { status: 403 }
      );
    }

    const uniqueProductIds = Array.from(new Set(items.map((it) => it.productId)));
    const { data: dbProducts, error: prodErr } = await supabase
      .from("products")
      .select("*")
      .in("id", uniqueProductIds)
      .eq("store_id", store.id);

    if (prodErr || !dbProducts || dbProducts.length === 0) {
      return NextResponse.json(
        { error: "Products could not be validated. Please refresh your cart." },
        { status: 400 }
      );
    }

    const qtyByProduct = new Map<string, number>();
    for (const it of items) {
      qtyByProduct.set(it.productId, (qtyByProduct.get(it.productId) || 0) + it.quantity);
    }

    let trustedSubtotal = 0;
    const validatedItems: Array<{
      product_id: string;
      product_name: string;
      quantity: number;
      unit_price: number;
      total_price: number;
      currentStock: number;
      remainingStock: number;
    }> = [];

    for (const reqItem of items) {
      const product = dbProducts.find((p: any) => p.id === reqItem.productId) as Product | undefined;
      if (!product) {
        return NextResponse.json(
          { error: `Product "${reqItem.productId}" is currently unavailable.` },
          { status: 400 }
        );
      }

      const totalProdQty = qtyByProduct.get(reqItem.productId) || reqItem.quantity;
      const resolved = resolveLineItemPriceAndCheckStock(product, reqItem, totalProdQty);
      if (resolved.error || resolved.unitPrice === undefined || !resolved.displayName) {
        return NextResponse.json({ error: resolved.error || "Invalid item." }, { status: 400 });
      }

      const itemTotal = resolved.unitPrice * reqItem.quantity;
      trustedSubtotal += itemTotal;

      const currentStock = Number(product.stock_quantity) || 0;
      const remainingStock =
        currentStock > 0 ? Math.max(0, currentStock - totalProdQty) : 0;

      validatedItems.push({
        product_id: product.id,
        product_name: resolved.displayName,
        quantity: reqItem.quantity,
        unit_price: resolved.unitPrice,
        total_price: itemTotal,
        currentStock,
        remainingStock,
      });
    }

    const promoResult = validateAndComputePromo(promoCodeInput, trustedSubtotal);
    if (promoCodeInput && !promoResult.valid) {
      return NextResponse.json(
        { error: promoResult.error || "Invalid promo code." },
        { status: 400 }
      );
    }
    const discountAmount = promoResult.discount;
    const deliveryFee = trustedSubtotal >= 1000 ? 0 : 60;
    const trustedTotal = Math.max(0, trustedSubtotal + deliveryFee - discountAmount);
    const orderCode = `SN-${crypto.randomInt(100000, 1000000)}`;

    const coreOrderRow = {
      store_id: store.id,
      order_code: orderCode,
      customer_name: customerName,
      customer_phone: customerPhoneRaw,
      customer_email: customerEmail || null,
      delivery_address: deliveryAddress,
      city,
      state,
      pincode,
      subtotal_amount: trustedSubtotal,
      delivery_fee: deliveryFee,
      total_amount: trustedTotal,
      status: "pending",
      notes: notes || null,
    };

    const fullOrderRow = {
      ...coreOrderRow,
      delivery_date: deliveryDate || null,
      delivery_slot: deliverySlot || null,
      custom_message: customMessage || null,
      dietary_preference: dietaryPreference || null,
      discount_amount: discountAmount,
      promo_code: promoResult.code || null,
    };

    let { data: newOrder, error: orderInsertErr } = await supabase
      .from("orders")
      .insert(fullOrderRow)
      .select()
      .single();

    // Fallback if DB hasn't been migrated with optional delivery/promo columns yet
    if (orderInsertErr && (orderInsertErr.code === "42703" || orderInsertErr.code === "PGRST204")) {
      const extraDetails = [
        deliveryDate ? `Scheduled: ${deliveryDate}${deliverySlot ? ` (${deliverySlot})` : ""}` : "",
        dietaryPreference && dietaryPreference !== "Standard" ? `Dietary: ${dietaryPreference}` : "",
        customMessage ? `Cake/Box Note: ${customMessage}` : "",
        promoResult.code ? `Promo: ${promoResult.code} (-₹${discountAmount})` : "",
        notes,
      ]
        .filter(Boolean)
        .join(" | ");

      const retry = await supabase
        .from("orders")
        .insert({ ...coreOrderRow, notes: extraDetails || null })
        .select()
        .single();
      newOrder = retry.data;
      orderInsertErr = retry.error;
    }

    if (orderInsertErr || !newOrder) {
      console.error("Order creation database error:", orderInsertErr);
      return NextResponse.json(
        { error: "Failed to place order. Please try again." },
        { status: 500 }
      );
    }

    // Insert order items
    const orderItemsToInsert = validatedItems.map((it) => ({
      order_id: newOrder.id,
      product_id: it.product_id,
      product_name: it.product_name,
      quantity: it.quantity,
      unit_price: it.unit_price,
      total_price: it.total_price,
    }));

    const { error: itemsInsertErr } = await supabase.from("order_items").insert(orderItemsToInsert);
    if (itemsInsertErr) {
      console.error("Order items insert error:", itemsInsertErr);
    }

    // Update stock once per unique product with optimistic stock guard
    for (const [prodId, reqQty] of Array.from(qtyByProduct.entries())) {
      const sample = validatedItems.find((v) => v.product_id === prodId);
      if (sample && sample.currentStock > 0) {
        const { error: stockErr } = await supabase
          .from("products")
          .update({ stock_quantity: Math.max(0, sample.currentStock - reqQty) })
          .eq("id", prodId)
          .gte("stock_quantity", reqQty);
        if (stockErr) {
          console.warn("Stock update warning:", stockErr.message);
        }
      }
    }

    // Upsert customer history (prefer phone match, then email, then case-insensitive name)
    try {
      const last10 = cleanPhone.slice(-10);
      const { data: candidates } = await supabase
        .from("customers")
        .select("id, name, phone, email, total_orders, total_spent")
        .eq("store_id", store.id);

      const existingCust = (candidates || []).find((c: any) => {
        const cDigits = (c.phone || "").replace(/[^0-9]/g, "");
        if (last10 && cDigits.endsWith(last10)) return true;
        if (customerEmail && c.email && c.email.toLowerCase().trim() === customerEmail.toLowerCase()) {
          return true;
        }
        return c.name?.toLowerCase().trim() === customerName.toLowerCase();
      });

      if (existingCust) {
        await supabase
          .from("customers")
          .update({
            total_orders: existingCust.total_orders + 1,
            total_spent: Number(existingCust.total_spent) + trustedTotal,
            last_order_at: new Date().toISOString(),
            phone: customerPhoneRaw,
            email: customerEmail || existingCust.email || null,
            address: deliveryAddress,
          })
          .eq("id", existingCust.id);
      } else {
        await supabase.from("customers").insert({
          store_id: store.id,
          name: customerName,
          phone: customerPhoneRaw,
          email: customerEmail || null,
          address: deliveryAddress,
          total_orders: 1,
          total_spent: trustedTotal,
          last_order_at: new Date().toISOString(),
        });
      }
    } catch (custErr) {
      console.warn("Non-critical customer record update:", custErr);
    }

    // Trigger notifications
    try {
      await notifyNewOrder({
        sellerId: store.seller_id || "seller-1",
        sellerEmail: store.email || undefined,
        sellerName: store.name,
        storeName: store.name,
        orderCode,
        totalAmount: trustedTotal,
        customerName,
        customerEmail: customerEmail || undefined,
        customerPhone: customerPhoneRaw,
        deliveryAddress,
        items: validatedItems,
      });

      const notifiedProducts = new Set<string>();
      for (const it of validatedItems) {
        if (it.currentStock > 0 && it.remainingStock <= 0 && !notifiedProducts.has(it.product_id)) {
          notifiedProducts.add(it.product_id);
          await notifyProductOutOfStock({
            sellerId: store.seller_id || "seller-1",
            productName: it.product_name,
            productId: it.product_id,
          });
        }
      }
    } catch (notifErr) {
      console.warn("Order placement notification non-critical error:", notifErr);
    }

    const successResponse = {
      success: true,
      order: {
        id: newOrder.id,
        order_code: orderCode,
        customer_name: newOrder.customer_name,
        total_amount: trustedTotal,
        delivery_fee: deliveryFee,
        subtotal_amount: trustedSubtotal,
        discount_amount: discountAmount,
        promo_code: promoResult.code,
        items_count: validatedItems.length,
        store_slug: store.slug,
        store_name: store.name,
        whatsapp_number: store.whatsapp_number,
      },
    };

    if (idempotencyKey) {
      recentSubmissions.set(idempotencyKey, {
        timestamp: Date.now(),
        response: successResponse,
      });
    }

    return NextResponse.json(successResponse);
  } catch (err: any) {
    console.error("Place order API exception:", err);
    return NextResponse.json(
      { error: err.message || "An unexpected error occurred while placing your order." },
      { status: 500 }
    );
  }
}
