// One flat delivery fee for the whole country.
// Free when the order reaches the threshold AND ships to one of the free states.
export function deliveryFee(subtotal, state, settings) {
  const fee = Number(settings.delivery_fee) || 0;
  const threshold = Number(settings.free_delivery_threshold) || 0;
  const freeStates = String(settings.free_delivery_states || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const inFreeState = freeStates.some((s) => String(state).toLowerCase().includes(s));
  return threshold > 0 && subtotal >= threshold && inFreeState ? 0 : fee;
}
