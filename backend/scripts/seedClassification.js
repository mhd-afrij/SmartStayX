import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import HotelType from "../models/HotelType.js";
import Facility from "../models/Facility.js";
import Hotel from "../models/Hotel.js";
import Room from "../models/Room.js";
import RoomCategory from "../models/RoomCategory.js";
import HotelFacility from "../models/HotelFacility.js";
import HotelService from "../models/HotelService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const HOTEL_TYPES = [
  { name: "Luxury Hotels", code: "LUXURY", image: "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=900&q=80", description: "Five-star architectural icons with bespoke concierge and fine dining." },
  { name: "Boutique Hotels", code: "BOUTIQUE", image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80", description: "Intimate design-forward properties rooted in local culture." },
  { name: "Business Hotels", code: "BUSINESS", image: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=900&q=80", description: "Connected urban stays with executive lounges and workspaces." },
  { name: "Budget Hotels", code: "BUDGET", image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80", description: "Smart, comfortable stays offering essential value." },
  { name: "Premium Hotels", code: "PREMIUM", image: "https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=900&q=80", description: "Elevated contemporary hospitality with curated amenities." },
  { name: "Five-Star Hotels", code: "FIVE_STAR", image: "https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=900&q=80", description: "Flagship properties delivering world-class service." },
  { name: "Four-Star Hotels", code: "FOUR_STAR", image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80", description: "Refined comfort, dining, and wellness facilities." },
  { name: "Three-Star Hotels", code: "THREE_STAR", image: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80", description: "Reliable, welcoming stays in prime locations." },
  { name: "Beach Resorts", code: "BEACH_RESORT", image: "https://images.unsplash.com/photo-1573843981267-be1999ff37cd?auto=format&fit=crop&w=900&q=80", description: "Direct shoreline access, ocean views, and coastal living." },
  { name: "Mountain Resorts", code: "MOUNTAIN_RESORT", image: "https://images.unsplash.com/photo-1528181304800-259b08848526?auto=format&fit=crop&w=900&q=80", description: "Highland sanctuaries surrounded by misty peaks and tea hills." },
  { name: "Island Resorts", code: "ISLAND_RESORT", image: "https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=900&q=80", description: "Secluded coral-atoll retreats accessible by boat or seaplane." },
  { name: "Spa & Wellness Resorts", code: "SPA_WELLNESS", image: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=900&q=80", description: "Holistic retreats with Ayurvedic spas, yoga, and thermal baths." },
  { name: "Eco-Friendly Hotels", code: "ECO_FRIENDLY", image: "https://images.unsplash.com/photo-1589394815804-964ed0be2eb5?auto=format&fit=crop&w=900&q=80", description: "Sustainable sanctuaries built with local materials and solar energy." },
  { name: "Heritage Hotels", code: "HERITAGE", image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80", description: "Historic landmarks, manors, and restored colonial estates." },
  { name: "Airport Hotels", code: "AIRPORT", image: "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=900&q=80", description: "Seamless transit stays with 24-hour shuttle service." },
  { name: "Family-Friendly Hotels", code: "FAMILY_FRIENDLY", image: "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=900&q=80", description: "Spacious connecting suites, kids clubs, and family pools." },
  { name: "Honeymoon Hotels", code: "HONEYMOON", image: "https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=900&q=80", description: "Romantic private villas, sunset dining, and couples' spas." },
  { name: "Villas & Private Stays", code: "VILLAS", image: "https://images.unsplash.com/photo-1602002418082-a4443e081dd1?auto=format&fit=crop&w=900&q=80", description: "Standalone pool villas with dedicated butler service." },
  { name: "Apartment Hotels", code: "APARTMENT_HOTEL", image: "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=900&q=80", description: "Extended-stay residences with kitchenettes and hotel services." },
  { name: "Serviced Apartments", code: "SERVICED_APARTMENT", image: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=900&q=80", description: "Home-style living with daily housekeeping." },
  { name: "Guest Houses", code: "GUEST_HOUSE", image: "https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=900&q=80", description: "Warm, locally hosted stays with personal charm." },
  { name: "Bed & Breakfast", code: "BED_BREAKFAST", image: "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=900&q=80", description: "Cozy mornings with homemade local breakfast." },
  { name: "Hostels", code: "HOSTEL", image: "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=900&q=80", description: "Social, budget-friendly stays for modern explorers." },
  { name: "Countryside Retreats", code: "COUNTRYSIDE", image: "https://images.unsplash.com/photo-1544124499-58912cbddaad?auto=format&fit=crop&w=900&q=80", description: "Peaceful estates surrounded by nature and tea gardens." },
  { name: "Safari Lodges", code: "SAFARI_LODGE", image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80", description: "Wilderness lodges with guided wildlife expeditions." },
  { name: "Boutique Resorts", code: "BOUTIQUE_RESORT", image: "https://images.unsplash.com/photo-1589394815804-964ed0be2eb5?auto=format&fit=crop&w=900&q=80", description: "Curated resort experiences with bespoke architecture." },
];

const HOTEL_FACILITY_GROUPS = {
  "General": ["Free Wi-Fi", "24-Hour Reception", "Concierge Service", "Luggage Storage", "Elevator", "Air Conditioning", "Heating", "Daily Housekeeping", "Laundry Service", "Dry Cleaning", "Room Service", "Wake-Up Service"],
  "Food & Dining": ["Restaurant", "Buffet Restaurant", "Fine Dining", "Cafe", "Bar", "Breakfast Included", "Continental Breakfast", "Halal Food Options", "Vegetarian Options", "Vegan Options", "In-Room Dining", "Private Dining"],
  "Swimming & Recreation": ["Outdoor Swimming Pool", "Indoor Swimming Pool", "Infinity Pool", "Private Pool", "Children's Pool", "Pool Bar", "Sun Loungers", "Beach Access", "Private Beach", "Water Sports"],
  "Wellness & Fitness": ["Spa", "Massage Services", "Sauna", "Steam Room", "Fitness Centre", "Gym", "Yoga Classes", "Wellness Centre", "Hot Tub", "Jacuzzi"],
  "Business": ["Business Centre", "Meeting Rooms", "Conference Hall", "Event Spaces", "Projector", "Printing Services", "High-Speed Internet", "Workspaces"],
  "Transportation": ["Airport Shuttle", "Airport Transfer", "Free Parking", "Paid Parking", "Valet Parking", "Car Rental", "Bicycle Rental", "Electric Vehicle Charging"],
  "Family": ["Family Rooms", "Kids Club", "Children's Playground", "Babysitting Service", "Children's Activities", "Children's Menu", "Baby Cots", "Family Swimming Pool"],
  "Safety & Security": ["CCTV", "24-Hour Security", "Fire Safety System", "Smoke Detectors", "Fire Extinguishers", "Electronic Key Cards", "First Aid Facilities", "Secure Luggage Storage"],
  "Accessibility": ["Wheelchair Accessible", "Accessible Entrance", "Accessible Parking", "Accessible Bathroom", "Elevators", "Accessible Restaurant Areas"],
};

const ROOM_FACILITY_GROUPS = {
  "Basic Room": ["Air Conditioning", "Free Wi-Fi", "Television", "Smart TV", "Telephone", "Work Desk", "Wardrobe", "Safe", "Seating Area", "Balcony", "Terrace"],
  "Bathroom": ["Private Bathroom", "Bathtub", "Shower", "Rain Shower", "Hair Dryer", "Bathrobes", "Slippers", "Towels", "Complimentary Toiletries", "Separate Toilet"],
  "Sleeping": ["King Bed", "Queen Bed", "Double Bed", "Single Bed", "Twin Beds", "Sofa Bed", "Extra Bed", "Premium Mattress", "Blackout Curtains"],
  "Food & Beverage": ["Mini Bar", "Refrigerator", "Electric Kettle", "Coffee Machine", "Tea/Coffee Facilities", "Microwave", "Kitchenette", "Dining Area", "Bottled Water"],
  "Entertainment & Comfort": ["Streaming Services", "Bluetooth Speaker", "Soundproofing", "City View", "Garden View", "Sea View", "Mountain View", "Pool View", "Private Jacuzzi"],
};

const HOTEL_TYPE_MAPPING = {
  "Galle Face Hotel": { types: ["LUXURY", "HERITAGE", "FIVE_STAR"], stars: 5 },
  "The Kandy House": { types: ["BOUTIQUE", "HERITAGE", "COUNTRYSIDE"], stars: 5 },
  "Fort Bazaar": { types: ["BOUTIQUE", "HERITAGE"], stars: 4 },
  "Samann Grand": { types: ["BUSINESS", "PREMIUM", "FOUR_STAR"], stars: 4 },
  "Kaani Palm Beach": { types: ["BEACH_RESORT", "FAMILY_FRIENDLY", "FOUR_STAR"], stars: 4 },
  "Soneva Fushi": { types: ["LUXURY", "ISLAND_RESORT", "ECO_FRIENDLY", "VILLAS", "HONEYMOON", "FIVE_STAR"], stars: 5 },
  "Rove Downtown": { types: ["BUSINESS", "BUDGET", "THREE_STAR"], stars: 3 },
  "Emirates Palace Mandarin Oriental": { types: ["LUXURY", "BEACH_RESORT", "FIVE_STAR", "FAMILY_FRIENDLY"], stars: 5 },
  "Waldorf Astoria Ras Al Khaimah": { types: ["LUXURY", "BEACH_RESORT", "FIVE_STAR"], stars: 5 },
  "Eastin Grand Hotel Sathorn": { types: ["BUSINESS", "PREMIUM", "FOUR_STAR"], stars: 4 },
  "The Slate": { types: ["BOUTIQUE_RESORT", "BEACH_RESORT", "SPA_WELLNESS", "FIVE_STAR"], stars: 5 },
  "Shangri-La Chiang Mai": { types: ["LUXURY", "MOUNTAIN_RESORT", "FAMILY_FRIENDLY", "FIVE_STAR"], stars: 5 },
  "Bisma Eight": { types: ["BOUTIQUE", "SPA_WELLNESS", "HONEYMOON"], stars: 5 },
  "Hotel Indigo Bali Seminyak Beach": { types: ["BOUTIQUE_RESORT", "BEACH_RESORT", "FIVE_STAR"], stars: 5 },
  "The Apurva Kempinski Bali": { types: ["LUXURY", "BEACH_RESORT", "VILLAS", "FIVE_STAR"], stars: 5 },
};

async function main() {
  await mongoose.connect(process.env.MONGODB_URI, { dbName: "SmartStayX" });

  // 1. Seed 26 Hotel Types
  for (let i = 0; i < HOTEL_TYPES.length; i++) {
    const t = HOTEL_TYPES[i];
    await HotelType.findOneAndUpdate(
      { code: t.code },
      { ...t, slug: slugify(t.name), displayOrder: i + 1, isActive: true },
      { upsert: true, new: true }
    );
  }
  console.log(`Seeded ${HOTEL_TYPES.length} hotel types.`);

  // 2. Seed Hotel & Room Facilities
  const facilityDocs = [];
  for (const [category, names] of Object.entries(HOTEL_FACILITY_GROUPS)) {
    for (const name of names) {
      const doc = await Facility.findOneAndUpdate(
        { slug: `hotel-${slugify(name)}` },
        { name, slug: `hotel-${slugify(name)}`, scope: "HOTEL", category, isActive: true },
        { upsert: true, new: true }
      );
      facilityDocs.push(doc);
    }
  }
  for (const [category, names] of Object.entries(ROOM_FACILITY_GROUPS)) {
    for (const name of names) {
      const doc = await Facility.findOneAndUpdate(
        { slug: `room-${slugify(name)}` },
        { name, slug: `room-${slugify(name)}`, scope: "ROOM", category, isActive: true },
        { upsert: true, new: true }
      );
      facilityDocs.push(doc);
    }
  }
  console.log(`Seeded ${facilityDocs.length} facilities (HOTEL + ROOM).`);

  // 3. Link existing hotels to hotelTypes, starRating, default facilities & services
  const hotels = await Hotel.find({});
  const defaultHotelFacilities = await Facility.find({
    scope: "HOTEL",
    name: { $in: ["Free Wi-Fi", "24-Hour Reception", "Concierge Service", "Restaurant", "Outdoor Swimming Pool", "Spa", "Free Parking"] },
  });

  for (const hotel of hotels) {
    const map = HOTEL_TYPE_MAPPING[hotel.name] || { types: ["LUXURY", "FOUR_STAR"], stars: 4 };
    hotel.hotelTypes = map.types;
    hotel.starRating = map.stars;
    await hotel.save();

    for (const fac of defaultHotelFacilities) {
      await HotelFacility.findOneAndUpdate(
        { hotel: hotel._id, facility: fac._id },
        { hotel: hotel._id, facility: fac._id, isFree: true, isActive: true },
        { upsert: true }
      );
    }

    await HotelService.findOneAndUpdate(
      { hotel: hotel._id, slug: "airport-pickup" },
      { hotel: hotel._id, name: "Airport Pickup", slug: "airport-pickup", description: "Private chauffeur airport transfer", isFree: false, price: 45, operatingHours: "24 Hours", advanceBookingRequired: true, isAvailable: true },
      { upsert: true }
    );
    await HotelService.findOneAndUpdate(
      { hotel: hotel._id, slug: "24-hour-room-service" },
      { hotel: hotel._id, name: "24-Hour Room Service", slug: "24-hour-room-service", description: "In-room dining delivered anytime", isFree: true, price: 0, operatingHours: "24 Hours", advanceBookingRequired: false, isAvailable: true },
      { upsert: true }
    );
  }

  // 4. Create RoomCategory docs for each hotel's rooms and link Room.roomCategory
  const rooms = await Room.find({});
  for (const room of rooms) {
    const cat = await RoomCategory.findOneAndUpdate(
      { hotel: room.hotel, slug: slugify(room.roomType) },
      {
        hotel: room.hotel,
        name: room.roomType,
        slug: slugify(room.roomType),
        description: `${room.roomType} at ${room.hotelName || "SmartStayX"}`,
        basePricePerNight: room.pricePerNight,
        maxAdults: room.maxGuests || 2,
        totalCapacity: room.maxGuests || 2,
        bedConfiguration: room.bedType || "king",
        sizeSqFt: room.sizeSqFt || 400,
        images: room.images || [],
        isActive: true,
      },
      { upsert: true, new: true }
    );
    if (!room.roomCategory) {
      room.roomCategory = cat._id;
      await room.save();
    }
  }
  console.log(`Linked ${hotels.length} hotels and ${rooms.length} rooms to classification catalog.`);

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Failed to seed classification:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
