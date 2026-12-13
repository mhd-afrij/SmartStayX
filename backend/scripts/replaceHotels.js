import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const JSON_PATH = "C:\\Users\\Dell\\Downloads\\smartstayx_hotels_replacement_15.json";

function convertExtendedJson(doc) {
  const converted = { ...doc };

  if (converted._id && typeof converted._id === "object" && converted._id.$oid) {
    converted._id = new mongoose.Types.ObjectId(converted._id.$oid);
  }
  if (converted.createdAt && typeof converted.createdAt === "object" && converted.createdAt.$date) {
    converted.createdAt = new Date(converted.createdAt.$date);
  }
  if (converted.updatedAt && typeof converted.updatedAt === "object" && converted.updatedAt.$date) {
    converted.updatedAt = new Date(converted.updatedAt.$date);
  }

  return converted;
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set in backend/.env");
  }

  const raw = fs.readFileSync(JSON_PATH, "utf-8");
  const hotels = JSON.parse(raw).map(convertExtendedJson);

  await mongoose.connect(uri);
  const collection = mongoose.connection.collection("hotels");

  const deleteResult = await collection.deleteMany({});
  console.log(`Deleted ${deleteResult.deletedCount} existing hotels.`);

  const insertResult = await collection.insertMany(hotels);
  console.log(`Inserted ${insertResult.insertedCount} hotels.`);

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Failed to replace hotels:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
