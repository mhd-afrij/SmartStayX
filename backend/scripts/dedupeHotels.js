import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../.env") });

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set in backend/.env");
  }

  await mongoose.connect(uri);
  const collection = mongoose.connection.collection("hotels");

  const hotels = await collection.find({}).toArray();
  const seen = new Set();
  const duplicateIds = [];

  for (const hotel of hotels) {
    const key = `${(hotel.name || "").trim().toLowerCase()}|${(hotel.city || "").trim().toLowerCase()}`;
    if (seen.has(key)) {
      duplicateIds.push(hotel._id);
    } else {
      seen.add(key);
    }
  }

  if (duplicateIds.length === 0) {
    console.log("No duplicate hotels found.");
  } else {
    const result = await collection.deleteMany({ _id: { $in: duplicateIds } });
    console.log(`Removed ${result.deletedCount} duplicate hotel(s).`);
  }

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Failed to deduplicate hotels:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
