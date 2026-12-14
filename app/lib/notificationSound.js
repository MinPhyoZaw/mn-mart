export function playNotificationSound(context) {
  const start = context.currentTime;
  for (const [index, frequency] of [660, 880].entries()) {
    const time = start + index * 0.12;
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0, time);
    volume.gain.linearRampToValueAtTime(0.16, time + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
    tone.connect(volume).connect(context.destination);
    tone.start(time);
    tone.stop(time + 0.16);
  }
}

export function orderSoundKey(notice, role) {
  if (role === "admin") return `order-submitted:${notice._id}`;
  if (role === "vendor") return `order-confirmed:${notice._id}`;
  const phase = notice.vendorStatus === "accepted" || notice.vendorStatus === "rejected"
    ? `vendor-${notice.vendorStatus}`
    : notice.status;
  return `order-${phase}:${notice._id}`;
}

export function pushSoundKey(eventId) {
  return typeof eventId === "string" ? eventId.replace(/^shopping-/, "") : "";
}
