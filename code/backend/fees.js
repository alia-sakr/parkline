// Parking fee: FEE_PER_HOUR (default 10 EGP) for every started hour,
// so 45 minutes costs 10 and 61 minutes costs 20.
const FEE_PER_HOUR = Number(process.env.FEE_PER_HOUR) || 10;

function calculateFee(durationMinutes) {
  if (!durationMinutes || durationMinutes <= 0) return 0;
  return Math.ceil(durationMinutes / 60) * FEE_PER_HOUR;
}

module.exports = { FEE_PER_HOUR, calculateFee };
