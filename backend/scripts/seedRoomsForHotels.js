import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const ROOM_TEMPLATES = [
  {
    roomType: "Deluxe Room",
    pricePerNight: 180,
    amenities: ["Free WiFi", "Air Conditioning", "Breakfast Included", "Room Service"],
    bedType: "king",
    maxGuests: 2,
    sizeSqFt: 420,
    roomNumber: "101",
    floor: 1,
  },
  {
    roomType: "Luxury Suite",
    pricePerNight: 320,
    amenities: ["Free WiFi", "Air Conditioning", "Ocean/City View", "Breakfast Included", "Spa Access"],
    bedType: "suite",
    maxGuests: 4,
    sizeSqFt: 760,
    roomNumber: "201",
    floor: 2,
  },
];

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set in backend/.env");
  }

  await mongoose.connect(uri);
  const hotels = await mongoose.connection.collection("hotels").find({}).toArray();
  const roomsCollection = mongoose.connection.collection("rooms");

  if (hotels.length === 0) {
    console.log("No hotels found in database. Run replaceHotels.js first.");
    await mongoose.disconnect();
    return;
  }

  const deleteResult = await roomsCollection.deleteMany({});
  console.log(`Cleared ${deleteResult.deletedCount} old room(s).`);

  const now = new Date();
  const roomsToInsert = [];

  for (const hotel of hotels) {
    for (const template of ROOM_TEMPLATES) {
      roomsToInsert.push({
        hotel: hotel._id,
        hotelName: hotel.name || "",
        hotelAddress: hotel.address || "",
        hotelCity: hotel.city || "",
        roomType: template.roomType,
        pricePerNight: template.pricePerNight,
        amenities: template.amenities,
        images: hotel.image ? [hotel.image] : [],
        isAvailable: true,
        roomNumber: template.roomNumber,
        bedType: template.bedType,
        maxGuests: template.maxGuests,
        sizeSqFt: template.sizeSqFt,
        floor: template.floor,
        housekeepingStatus: "ready",
        maintenanceStatus: "operational",
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  const insertResult = await roomsCollection.insertMany(roomsToInsert);
  console.log(`Inserted ${insertResult.insertedCount} rooms for ${hotels.length} hotels.`);

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Failed to seed rooms:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
