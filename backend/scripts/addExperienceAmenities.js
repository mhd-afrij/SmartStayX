import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const EXPERIENCE_AMENITIES = [
  "Spa & Wellness",
  "Beachfront",
  "Fine Dining & Restaurant",
  "Swimming Pool",
  "Excursions",
  "Family Friendly",
];

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set in backend/.env");
  }

  await mongoose.connect(uri);
  const roomsCollection = mongoose.connection.collection("rooms");
  const hotelsCollection = mongoose.connection.collection("hotels");

  const roomRes = await roomsCollection.updateMany(
    {},
    { $addToSet: { amenities: { $each: EXPERIENCE_AMENITIES } } }
  );

  const hotelRes = await hotelsCollection.updateMany(
    {},
    { $addToSet: { amenities: { $each: EXPERIENCE_AMENITIES } } }
  );

  console.log(
    `Updated rooms (matched=${roomRes.matchedCount}, modified=${roomRes.modifiedCount}) ` +
      `and hotels (matched=${hotelRes.matchedCount}, modified=${hotelRes.modifiedCount}) ` +
      `with Experiences & Amenities.`
  );
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("Failed to add Experiences & Amenities:", err.message);
  process.exit(1);
});
