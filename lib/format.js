// Indian rupee formatting, usable from both server and client components
const inr = (n) => "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
module.exports = { inr };
