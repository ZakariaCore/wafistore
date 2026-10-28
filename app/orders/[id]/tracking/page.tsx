import { OrderTracking } from '@/components/order-tracking'

export default async function OrderTrackingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <OrderTracking orderId={id} />
}
