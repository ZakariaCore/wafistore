export const FREE_SHIPPING_FROM = 200
export const SHIPPING_FEE = 25

export function shippingFor(subtotalAfterDiscount: number) {
  return subtotalAfterDiscount >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE
}