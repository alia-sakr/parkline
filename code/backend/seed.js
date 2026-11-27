// Rebuilds the demo accounts and their sample data: `npm run seed`
// Only demo records are touched; real users' data is left alone.
require("dotenv").config();
const mongoose = require("mongoose");
const { resetDemoData, DEMO_USERS } = require("./demo");

async function main() {
  await mongoose.connect(process.env.MONGO_URL);
  await resetDemoData();
  console.log("Demo data reset. Demo accounts (log in with the Try the demo buttons):");
  console.log(`  driver  ${DEMO_USERS.driver.email}`);
  console.log(`  guard   ${DEMO_USERS.guard.email}`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Seed failed:", err);
  await mongoose.disconnect();
  process.exit(1);
});
