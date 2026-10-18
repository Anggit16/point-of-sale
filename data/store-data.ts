import type { Category, Customer, Product } from "@/lib/types";

/* ------------------------------------------------------------------ */
/*  Dummy catalog data — replace with API calls / a database later.    */
/* ------------------------------------------------------------------ */

export const CATEGORIES: Category[] = [
  { id: "food", label: "Food" },
  { id: "drinks", label: "Drinks" },
  { id: "snacks", label: "Snacks" },
];

export const PRODUCTS: Product[] = [
  // Food
  { id: "p01", name: "Margherita Pizza", price: 12.9, stock: 12, categoryId: "food", emoji: "🍕", hue: 8 },
  { id: "p02", name: "Cheeseburger", price: 9.5, stock: 18, categoryId: "food", emoji: "🍔", hue: 28 },
  { id: "p03", name: "Caesar Salad", price: 7.25, stock: 20, categoryId: "food", emoji: "🥗", hue: 140 },
  { id: "p04", name: "Grilled Sandwich", price: 6.8, stock: 9, categoryId: "food", emoji: "🥪", hue: 42 },
  { id: "p05", name: "Sushi Roll", price: 14.0, stock: 0, categoryId: "food", emoji: "🍣", hue: 200 },
  { id: "p06", name: "Pasta Carbonara", price: 11.4, stock: 14, categoryId: "food", emoji: "🍝", hue: 36 },
  // Drinks
  { id: "p07", name: "Iced Latte", price: 4.75, stock: 30, categoryId: "drinks", emoji: "☕", hue: 24 },
  { id: "p08", name: "Orange Juice", price: 3.9, stock: 24, categoryId: "drinks", emoji: "🧃", hue: 26 },
  { id: "p09", name: "Sparkling Water", price: 2.2, stock: 40, categoryId: "drinks", emoji: "💧", hue: 192 },
  { id: "p10", name: "Green Smoothie", price: 5.6, stock: 15, categoryId: "drinks", emoji: "🥤", hue: 120 },
  { id: "p11", name: "Iced Tea", price: 3.4, stock: 22, categoryId: "drinks", emoji: "🍵", hue: 96 },
  // Snacks
  { id: "p12", name: "Potato Chips", price: 2.99, stock: 35, categoryId: "snacks", emoji: "🍟", hue: 44 },
  { id: "p13", name: "Chocolate Bar", price: 1.99, stock: 28, categoryId: "snacks", emoji: "🍫", hue: 18 },
  { id: "p14", name: "Mixed Nuts", price: 4.5, stock: 11, categoryId: "snacks", emoji: "🥜", hue: 32 },
  { id: "p15", name: "Butter Croissant", price: 3.2, stock: 3, categoryId: "snacks", emoji: "🥐", hue: 38 },
];

export const CUSTOMERS: Customer[] = [
  { id: "walk-in", name: "Walk-in Customer", phone: "" },
  { id: "c01", name: "Maria Garcia", phone: "+1 555 0102" },
  { id: "c02", name: "James Chen", phone: "+1 555 0148" },
  { id: "c03", name: "Aisha Patel", phone: "+1 555 0177" },
  { id: "c04", name: "Liam O'Brien", phone: "+1 555 0199" },
];
