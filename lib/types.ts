/** Shared domain types for the POS app. */

export interface Category {
  id: string;
  label: string;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
  categoryId: string;
  /** Placeholder "image" — swap for a real image URL when you have assets */
  emoji: string;
  /** Hue used to generate a deterministic gradient placeholder */
  hue: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
}

/** One line inside the current order */
export interface CartLine {
  productId: string;
  qty: number;
}
