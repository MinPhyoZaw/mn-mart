"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext";
import { getProductPrice, getWholesalePrice, normalizeWholesaleTiers } from "../lib/pricing";

const CART_STORAGE_PREFIX = "mn-mart-cart";

const CartContext = createContext(null);

function normalizeCartItem(item, requestedQuantity = item?.quantity) {
  const wholesaleTiers = normalizeWholesaleTiers(
    item?.wholesaleTiers ?? item?.extra?.wholesaleTiers
  );
  const basePrice = getProductPrice(item);
  const quantity = Math.max(Number(requestedQuantity) || 0, 1);
  const selectedWholesaleTier =
    wholesaleTiers.filter((tier) => quantity >= tier.minQty).at(-1) || null;

  return {
    _id: String(item._id),
    shopId: String(item.shopId),
    shopName: item.shopName || "Unknown Shop",
    vendorId: String(item.vendorId),
    vendorName: item.vendorName || "Unknown Vendor",
    name: item.name || "Unnamed Item",
    description: typeof item.description === "string" ? item.description : "",
    basePrice,
    price: getWholesalePrice({ basePrice, wholesaleTiers }, quantity),
    wholesaleTiers,
    selectedWholesaleTier,
    image: item.image || null,
    quantity,
  };
}

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const [cartItems, setCartItems] = useState([]);
  const [welcomeSelection, setWelcomeSelection] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [storageKey, setStorageKey] = useState("");

  const sanitizeItem = (item) => {
    if (!item || !item._id || !item.shopId || !item.vendorId) return null;
    return normalizeCartItem(item);
  };

  useEffect(() => {
    if (authLoading) return;

    const identity = user?._id ? String(user._id) : "guest";
    setStorageKey(`${CART_STORAGE_PREFIX}:${identity}`);
  }, [authLoading, user?._id]);

  useEffect(() => {
    if (!storageKey) return;

    setHydrated(false);
    try {
      const savedCart = localStorage.getItem(storageKey);
      const parsed = savedCart ? JSON.parse(savedCart) : [];
      const normalized = Array.isArray(parsed) ? parsed.map(sanitizeItem).filter(Boolean) : [];
      setCartItems(normalized);
    } catch (error) {
      console.error("Unable to load cart from storage", error);
      setCartItems([]);
    } finally {
      setHydrated(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated || !storageKey) return;

    localStorage.setItem(storageKey, JSON.stringify(cartItems));
  }, [cartItems, hydrated, storageKey]);

  const addToCart = (item) => {
    setCartItems((prevItems) => {
      const selectedWholesaleTier = item.selectedWholesaleTier
        ? { minQty: Number(item.selectedWholesaleTier.minQty), price: Number(item.selectedWholesaleTier.price) }
        : null;
      const requestedQuantity = Math.max(Number(item.quantity) || 0, selectedWholesaleTier?.minQty || 1);
      const baseCartItem = normalizeCartItem(item, requestedQuantity);

      const existing = prevItems.find(
        (cartItem) => cartItem._id === item._id && cartItem.shopId === item.shopId
      );

      if (existing) {
        return prevItems.map((cartItem) => {
          if (cartItem._id !== item._id || cartItem.shopId !== item.shopId) return cartItem;
          const quantity = cartItem.quantity + requestedQuantity;
          const selectedTier = baseCartItem.wholesaleTiers
            .filter((tier) => quantity >= tier.minQty)
            .at(-1) || null;
          return {
            ...cartItem,
            ...baseCartItem,
            selectedWholesaleTier: selectedTier,
            quantity,
            price: getWholesalePrice({ ...cartItem, ...baseCartItem }, quantity),
          };
        });
      }

      return [
        ...prevItems,
        {
          ...baseCartItem,
        },
      ];
    });
  };

  const incrementItem = (itemId, shopId) => {
    setCartItems((prevItems) =>
      prevItems.map((item) => {
        if (item._id !== itemId || item.shopId !== shopId) return item;
        const quantity = item.quantity + 1;
        const selectedWholesaleTier = item.wholesaleTiers.filter((tier) => quantity >= tier.minQty).at(-1) || null;
        return { ...item, quantity, selectedWholesaleTier, price: getWholesalePrice(item, quantity) };
      })
    );
  };

  const decrementItem = (itemId, shopId) => {
    setCartItems((prevItems) =>
      prevItems
        .map((item) =>
          item._id === itemId && item.shopId === shopId
            ? (() => {
                const quantity = Math.max(item.quantity - 1, 0);
                const selectedWholesaleTier = item.wholesaleTiers.filter((tier) => quantity >= tier.minQty).at(-1) || null;
                return { ...item, quantity, selectedWholesaleTier, price: getWholesalePrice(item, quantity || 1) };
              })()
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const totalItems = useMemo(() => cartItems.length, [cartItems]);

  const totalPrice = useMemo(
    () =>
      cartItems.reduce((sum, item) => {
        return sum + Number(item.price) * Number(item.quantity);
      }, 0),
    [cartItems]
  );

  const cartSignature = JSON.stringify(cartItems.map(({ _id, quantity, price }) => [String(_id), quantity, price]));
  const accountId = String(user?._id ?? user?.id ?? "");
  const welcomeOffer = accountId && welcomeSelection?.accountId === accountId &&
    welcomeSelection.cartSignature === cartSignature ? welcomeSelection.offer : null;

  const value = {
    welcomeOffer,
    setWelcomeOffer: (offer) => setWelcomeSelection(offer ? { offer, accountId, cartSignature } : null),
    cartItems,
    isCartOpen,
    addToCart,
    incrementItem,
    decrementItem,
    removeItem: (itemId, shopId) => {
      setCartItems((items) => items.filter((item) => item._id !== itemId || item.shopId !== shopId));
      setWelcomeSelection(null);
    },
    clearCart: () => { setCartItems([]); setWelcomeSelection(null); },
    totalItems,
    totalPrice,
    openCart: () => setIsCartOpen(true),
    closeCart: () => setIsCartOpen(false),
    toggleCart: () => setIsCartOpen((prev) => !prev),
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return context;
}
