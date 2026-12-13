// seedCatalog.js — Enriches the 15 curated SmartStayX hotels and seeds 45 tailored rooms across 5 destinations.
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../.env") });

// Curated Unsplash room photography pools (high-res, reliable CDN)
const ROOM_IMAGES = {
  heritage: [
    "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80",
  ],
  ocean: [
    "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1573843981267-be1999ff37cd?auto=format&fit=crop&w=1200&q=80",
  ],
  skyline: [
    "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=1200&q=80",
  ],
  villa: [
    "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1602002418082-a4443e081dd1?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1544124499-58912cbddaad?auto=format&fit=crop&w=1200&q=80",
  ],
  jungle: [
    "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80",
  ],
};

const CATALOG = [
  // 1. SRI LANKA
  {
    name: "Galle Face Hotel",
    city: "Colombo",
    country: "Sri Lanka",
    destination: "Colombo, Sri Lanka",
    rating: 4.8,
    coordinates: [79.846208, 6.920008],
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1400&q=80",
    description:
      "Iconic 1864 oceanfront heritage landmark along Colombo's seafront promenade with colonial verandas, saltwater pool, and sunset dining.",
    rooms: [
      {
        roomType: "Heritage Classic Room",
        pricePerNight: 210,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 410,
        roomNumber: "101",
        floor: 1,
        amenities: ["Free WiFi", "Air Conditioning", "Breakfast Included", "Swimming Pool", "Fine Dining"],
        images: [ROOM_IMAGES.heritage[0], ROOM_IMAGES.heritage[1]],
      },
      {
        roomType: "Oceanfront Premier Room",
        pricePerNight: 310,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 520,
        roomNumber: "204",
        floor: 2,
        amenities: ["Free WiFi", "Ocean View", "Spa & Wellness", "Swimming Pool", "Fine Dining"],
        images: [ROOM_IMAGES.heritage[1], ROOM_IMAGES.ocean[0]],
      },
      {
        roomType: "Regency Sea View Suite",
        pricePerNight: 520,
        bedType: "suite",
        maxGuests: 4,
        sizeSqFt: 880,
        roomNumber: "301",
        floor: 3,
        amenities: ["Free WiFi", "Ocean View", "Butler Service", "Spa & Wellness", "Family Friendly"],
        images: [ROOM_IMAGES.heritage[2], ROOM_IMAGES.ocean[1]],
      },
    ],
  },
  {
    name: "The Kandy House",
    city: "Kandy",
    country: "Sri Lanka",
    destination: "Kandy, Sri Lanka",
    rating: 4.9,
    coordinates: [80.6456, 7.2847],
    image: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1400&q=80",
    description:
      "Intimate ancestral manor nestled in lush Sri Lankan hill gardens with an infinity pool, Ayurvedic spa, and open-air veranda dining.",
    rooms: [
      {
        roomType: "Garden Veranda Room",
        pricePerNight: 195,
        bedType: "queen",
        maxGuests: 2,
        sizeSqFt: 390,
        roomNumber: "102",
        floor: 1,
        amenities: ["Free WiFi", "Breakfast Included", "Spa & Wellness", "Swimming Pool"],
        images: [ROOM_IMAGES.jungle[1], ROOM_IMAGES.heritage[0]],
      },
      {
        roomType: "Manor Deluxe Room",
        pricePerNight: 275,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 480,
        roomNumber: "202",
        floor: 2,
        amenities: ["Free WiFi", "Spa & Wellness", "Fine Dining", "Adventure Tours"],
        images: [ROOM_IMAGES.heritage[1], ROOM_IMAGES.jungle[2]],
      },
      {
        roomType: "Kandyan Plantation Suite",
        pricePerNight: 410,
        bedType: "suite",
        maxGuests: 3,
        sizeSqFt: 740,
        roomNumber: "302",
        floor: 2,
        amenities: ["Free WiFi", "Private Terrace", "Spa & Wellness", "Fine Dining", "Swimming Pool"],
        images: [ROOM_IMAGES.heritage[2], ROOM_IMAGES.jungle[0]],
      },
    ],
  },
  {
    name: "Fort Bazaar",
    city: "Galle",
    country: "Sri Lanka",
    destination: "Galle, Sri Lanka",
    rating: 4.7,
    coordinates: [80.2168, 6.0263],
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1400&q=80",
    description:
      "Restored 17th-century merchant townhouse inside UNESCO-listed Galle Fort, blending Middle Eastern spice dining with boutique luxury.",
    rooms: [
      {
        roomType: "Bazaar Heritage Room",
        pricePerNight: 185,
        bedType: "queen",
        maxGuests: 2,
        sizeSqFt: 380,
        roomNumber: "103",
        floor: 1,
        amenities: ["Free WiFi", "Air Conditioning", "Breakfast Included", "Fine Dining"],
        images: [ROOM_IMAGES.heritage[0], ROOM_IMAGES.skyline[1]],
      },
      {
        roomType: "Banyan Courtyard Room",
        pricePerNight: 260,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 460,
        roomNumber: "203",
        floor: 2,
        amenities: ["Free WiFi", "Spa & Wellness", "Fine Dining", "Beach Access"],
        images: [ROOM_IMAGES.heritage[2], ROOM_IMAGES.heritage[1]],
      },
      {
        roomType: "Galle Fort Master Suite",
        pricePerNight: 390,
        bedType: "suite",
        maxGuests: 4,
        sizeSqFt: 720,
        roomNumber: "303",
        floor: 2,
        amenities: ["Free WiFi", "Family Friendly", "Spa & Wellness", "Fine Dining", "Room Service"],
        images: [ROOM_IMAGES.villa[1], ROOM_IMAGES.heritage[2]],
      },
    ],
  },

  // 2. MALDIVES
  {
    name: "Samann Grand",
    city: "Malé",
    country: "Maldives",
    destination: "Malé, Maldives",
    rating: 4.6,
    coordinates: [73.5108, 4.175],
    image: "https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=1400&q=80",
    description:
      "Contemporary Maldivian city boutique hotel overlooking the turquoise waters of Malé with rooftop dining and seamless seaplane transfers.",
    rooms: [
      {
        roomType: "City Deluxe Room",
        pricePerNight: 175,
        bedType: "queen",
        maxGuests: 2,
        sizeSqFt: 360,
        roomNumber: "101",
        floor: 3,
        amenities: ["Free WiFi", "Air Conditioning", "Breakfast Included", "Airport Shuttle"],
        images: [ROOM_IMAGES.skyline[0], ROOM_IMAGES.ocean[0]],
      },
      {
        roomType: "Ocean Balcony Room",
        pricePerNight: 245,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 440,
        roomNumber: "201",
        floor: 5,
        amenities: ["Free WiFi", "Ocean View", "Fine Dining", "Adventure Tours"],
        images: [ROOM_IMAGES.ocean[0], ROOM_IMAGES.skyline[1]],
      },
      {
        roomType: "Grand Horizon Suite",
        pricePerNight: 360,
        bedType: "suite",
        maxGuests: 3,
        sizeSqFt: 680,
        roomNumber: "301",
        floor: 7,
        amenities: ["Free WiFi", "Ocean View", "Family Friendly", "Fine Dining", "Room Service"],
        images: [ROOM_IMAGES.ocean[1], ROOM_IMAGES.skyline[2]],
      },
    ],
  },
  {
    name: "Kaani Palm Beach",
    city: "Maafushi",
    country: "Maldives",
    destination: "Maafushi, Maldives",
    rating: 4.7,
    coordinates: [73.4916, 3.9453],
    image: "https://images.unsplash.com/photo-1573843981267-be1999ff37cd?auto=format&fit=crop&w=1400&q=80",
    description:
      "Beachfront island resort on Maafushi featuring the island's highest rooftop infinity pool, house-reef snorkeling, and sunset cruises.",
    rooms: [
      {
        roomType: "Island Sea View Room",
        pricePerNight: 160,
        bedType: "queen",
        maxGuests: 2,
        sizeSqFt: 350,
        roomNumber: "104",
        floor: 2,
        amenities: ["Free WiFi", "Beach Resort", "Swimming Pool", "Breakfast Included"],
        images: [ROOM_IMAGES.ocean[1], ROOM_IMAGES.ocean[2]],
      },
      {
        roomType: "Beachfront Balcony Room",
        pricePerNight: 230,
        bedType: "king",
        maxGuests: 3,
        sizeSqFt: 450,
        roomNumber: "204",
        floor: 4,
        amenities: ["Free WiFi", "Beach Resort", "Adventure Tours", "Swimming Pool"],
        images: [ROOM_IMAGES.ocean[2], ROOM_IMAGES.ocean[0]],
      },
      {
        roomType: "Palm Penthouse Suite",
        pricePerNight: 350,
        bedType: "suite",
        maxGuests: 4,
        sizeSqFt: 710,
        roomNumber: "304",
        floor: 6,
        amenities: ["Free WiFi", "Beach Resort", "Family Friendly", "Spa & Wellness", "Swimming Pool"],
        images: [ROOM_IMAGES.villa[0], ROOM_IMAGES.ocean[2]],
      },
    ],
  },
  {
    name: "Soneva Fushi",
    city: "Baa Atoll",
    country: "Maldives",
    destination: "Baa Atoll, Maldives",
    rating: 5.0,
    coordinates: [72.869, 5.0214],
    image: "https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1400&q=80",
    description:
      "Ultra-luxury barefoot island sanctuary in the UNESCO Baa Atoll Biosphere Reserve with overwater reserves, private slides, and open-air cinema.",
    rooms: [
      {
        roomType: "Crusoe Beach Villa",
        pricePerNight: 980,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 1450,
        roomNumber: "V01",
        floor: 1,
        amenities: ["Free WiFi", "Beach Resort", "Swimming Pool", "Spa & Wellness", "Fine Dining"],
        images: [ROOM_IMAGES.villa[0], ROOM_IMAGES.ocean[2]],
      },
      {
        roomType: "Water Reserve with Slide",
        pricePerNight: 1650,
        bedType: "suite",
        maxGuests: 4,
        sizeSqFt: 2400,
        roomNumber: "W02",
        floor: 1,
        amenities: ["Free WiFi", "Beach Resort", "Private Pool", "Spa & Wellness", "Adventure Tours"],
        images: [ROOM_IMAGES.ocean[2], ROOM_IMAGES.villa[2]],
      },
      {
        roomType: "Sunset Beach Pool Villa",
        pricePerNight: 2200,
        bedType: "suite",
        maxGuests: 6,
        sizeSqFt: 3200,
        roomNumber: "S03",
        floor: 1,
        amenities: ["Free WiFi", "Beach Resort", "Private Pool", "Family Friendly", "Fine Dining"],
        images: [ROOM_IMAGES.villa[2], ROOM_IMAGES.ocean[1]],
      },
    ],
  },

  // 3. UNITED ARAB EMIRATES
  {
    name: "Rove Downtown",
    city: "Dubai",
    country: "United Arab Emirates",
    destination: "Dubai, United Arab Emirates",
    rating: 4.7,
    coordinates: [55.2796, 25.1975],
    image: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1400&q=80",
    description:
      "Design-forward urban hotel steps from Burj Khalifa and Dubai Mall featuring a sunlit pool deck, 24-hour gym, and boutique cinema.",
    rooms: [
      {
        roomType: "Rover City Room",
        pricePerNight: 145,
        bedType: "queen",
        maxGuests: 2,
        sizeSqFt: 310,
        roomNumber: "401",
        floor: 4,
        amenities: ["Free WiFi", "Air Conditioning", "Swimming Pool", "Breakfast Included"],
        images: [ROOM_IMAGES.skyline[0], ROOM_IMAGES.skyline[1]],
      },
      {
        roomType: "Rover Burj View Room",
        pricePerNight: 210,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 340,
        roomNumber: "802",
        floor: 8,
        amenities: ["Free WiFi", "City View", "Swimming Pool", "Fine Dining"],
        images: [ROOM_IMAGES.skyline[1], ROOM_IMAGES.skyline[2]],
      },
      {
        roomType: "Connecting Family Rover",
        pricePerNight: 295,
        bedType: "double",
        maxGuests: 4,
        sizeSqFt: 620,
        roomNumber: "903",
        floor: 9,
        amenities: ["Free WiFi", "Family Friendly", "Swimming Pool", "Breakfast Included"],
        images: [ROOM_IMAGES.skyline[2], ROOM_IMAGES.skyline[0]],
      },
    ],
  },
  {
    name: "Emirates Palace Mandarin Oriental",
    city: "Abu Dhabi",
    country: "United Arab Emirates",
    destination: "Abu Dhabi, United Arab Emirates",
    rating: 5.0,
    coordinates: [54.317, 24.461],
    image: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=80",
    description:
      "Palatial Arabian Gulf landmark set on a 1.3 km private beach with Michelin-starred dining, marble domes, and a royal Moroccan hammam spa.",
    rooms: [
      {
        roomType: "Coral Garden Room",
        pricePerNight: 590,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 600,
        roomNumber: "210",
        floor: 2,
        amenities: ["Free WiFi", "Beach Resort", "Spa & Wellness", "Swimming Pool", "Fine Dining"],
        images: [ROOM_IMAGES.heritage[2], ROOM_IMAGES.skyline[2]],
      },
      {
        roomType: "Pearl Sea View Room",
        pricePerNight: 780,
        bedType: "king",
        maxGuests: 3,
        sizeSqFt: 680,
        roomNumber: "412",
        floor: 4,
        amenities: ["Free WiFi", "Beach Resort", "Ocean View", "Spa & Wellness", "Fine Dining"],
        images: [ROOM_IMAGES.skyline[2], ROOM_IMAGES.ocean[0]],
      },
      {
        roomType: "Khaleej Palace Suite",
        pricePerNight: 1450,
        bedType: "suite",
        maxGuests: 4,
        sizeSqFt: 1480,
        roomNumber: "601",
        floor: 6,
        amenities: ["Free WiFi", "Beach Resort", "Butler Service", "Spa & Wellness", "Family Friendly"],
        images: [ROOM_IMAGES.villa[2], ROOM_IMAGES.heritage[2]],
      },
    ],
  },
  {
    name: "Waldorf Astoria Ras Al Khaimah",
    city: "Ras Al Khaimah",
    country: "United Arab Emirates",
    destination: "Ras Al Khaimah, United Arab Emirates",
    rating: 4.9,
    coordinates: [55.7767, 25.7043],
    image: "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1400&q=80",
    description:
      "Palace-inspired coastal sanctuary flanked by the Hajar Mountains, an 18-hole championship golf course, and 350 meters of white-sand shoreline.",
    rooms: [
      {
        roomType: "King Classic Sea View",
        pricePerNight: 340,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 600,
        roomNumber: "305",
        floor: 3,
        amenities: ["Free WiFi", "Beach Resort", "Swimming Pool", "Spa & Wellness"],
        images: [ROOM_IMAGES.ocean[0], ROOM_IMAGES.heritage[1]],
      },
      {
        roomType: "Junior Beachfront Suite",
        pricePerNight: 520,
        bedType: "suite",
        maxGuests: 3,
        sizeSqFt: 890,
        roomNumber: "505",
        floor: 5,
        amenities: ["Free WiFi", "Beach Resort", "Fine Dining", "Adventure Tours", "Spa & Wellness"],
        images: [ROOM_IMAGES.villa[1], ROOM_IMAGES.ocean[1]],
      },
      {
        roomType: "Imperial Arabian Suite",
        pricePerNight: 890,
        bedType: "suite",
        maxGuests: 4,
        sizeSqFt: 1520,
        roomNumber: "705",
        floor: 7,
        amenities: ["Free WiFi", "Beach Resort", "Family Friendly", "Fine Dining", "Swimming Pool"],
        images: [ROOM_IMAGES.villa[2], ROOM_IMAGES.skyline[2]],
      },
    ],
  },

  // 4. THAILAND
  {
    name: "Eastin Grand Hotel Sathorn",
    city: "Bangkok",
    country: "Thailand",
    destination: "Bangkok, Thailand",
    rating: 4.8,
    coordinates: [100.52185, 13.71862],
    image: "https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=1400&q=80",
    description:
      "Upscale Bangkok high-rise connected directly to Surasak BTS Skytrain with a dramatic 14th-floor infinity pool overlooking the skyline.",
    rooms: [
      {
        roomType: "Superior Sky Room",
        pricePerNight: 155,
        bedType: "queen",
        maxGuests: 2,
        sizeSqFt: 355,
        roomNumber: "1501",
        floor: 15,
        amenities: ["Free WiFi", "Air Conditioning", "Swimming Pool", "Breakfast Included"],
        images: [ROOM_IMAGES.skyline[0], ROOM_IMAGES.skyline[2]],
      },
      {
        roomType: "Executive Club Room",
        pricePerNight: 235,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 430,
        roomNumber: "2402",
        floor: 24,
        amenities: ["Free WiFi", "City View", "Fine Dining", "Swimming Pool", "Spa & Wellness"],
        images: [ROOM_IMAGES.skyline[1], ROOM_IMAGES.heritage[1]],
      },
      {
        roomType: "Sathorn Panoramic Suite",
        pricePerNight: 380,
        bedType: "suite",
        maxGuests: 4,
        sizeSqFt: 790,
        roomNumber: "3101",
        floor: 31,
        amenities: ["Free WiFi", "Family Friendly", "Fine Dining", "Swimming Pool", "Room Service"],
        images: [ROOM_IMAGES.skyline[2], ROOM_IMAGES.villa[1]],
      },
    ],
  },
  {
    name: "The Slate",
    city: "Phuket",
    country: "Thailand",
    destination: "Phuket, Thailand",
    rating: 4.9,
    coordinates: [98.2989, 8.0915],
    image: "https://images.unsplash.com/photo-1589394815804-964ed0be2eb5?auto=format&fit=crop&w=1400&q=80",
    description:
      "Bill Bensley-designed tropical resort on Nai Yang Beach blending industrial-chic art, three lagoon pools, and the Coqoon rainforest spa.",
    rooms: [
      {
        roomType: "Pearl Bed Suite",
        pricePerNight: 290,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 650,
        roomNumber: "110",
        floor: 1,
        amenities: ["Free WiFi", "Beach Resort", "Spa & Wellness", "Swimming Pool"],
        images: [ROOM_IMAGES.villa[0], ROOM_IMAGES.jungle[1]],
      },
      {
        roomType: "D-Buk Family Suite",
        pricePerNight: 430,
        bedType: "suite",
        maxGuests: 4,
        sizeSqFt: 820,
        roomNumber: "212",
        floor: 2,
        amenities: ["Free WiFi", "Beach Resort", "Family Friendly", "Fine Dining", "Swimming Pool"],
        images: [ROOM_IMAGES.villa[1], ROOM_IMAGES.ocean[1]],
      },
      {
        roomType: "Private Pool Villa",
        pricePerNight: 720,
        bedType: "suite",
        maxGuests: 4,
        sizeSqFt: 1650,
        roomNumber: "P08",
        floor: 1,
        amenities: ["Free WiFi", "Beach Resort", "Private Pool", "Spa & Wellness", "Fine Dining"],
        images: [ROOM_IMAGES.villa[2], ROOM_IMAGES.jungle[2]],
      },
    ],
  },
  {
    name: "Shangri-La Chiang Mai",
    city: "Chiang Mai",
    country: "Thailand",
    destination: "Chiang Mai, Thailand",
    rating: 4.8,
    coordinates: [98.9991, 18.7793],
    image: "https://images.unsplash.com/photo-1528181304800-259b08848526?auto=format&fit=crop&w=1400&q=80",
    description:
      "Lanna-inspired urban sanctuary surrounded by botanical gardens, Chiang Mai's largest resort swimming pool, and CHI The Spa.",
    rooms: [
      {
        roomType: "Deluxe Mountain View",
        pricePerNight: 190,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 460,
        roomNumber: "502",
        floor: 5,
        amenities: ["Free WiFi", "Swimming Pool", "Spa & Wellness", "Breakfast Included"],
        images: [ROOM_IMAGES.jungle[1], ROOM_IMAGES.heritage[0]],
      },
      {
        roomType: "Horizon Club Room",
        pricePerNight: 280,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 510,
        roomNumber: "904",
        floor: 9,
        amenities: ["Free WiFi", "Fine Dining", "Spa & Wellness", "Adventure Tours"],
        images: [ROOM_IMAGES.heritage[1], ROOM_IMAGES.jungle[2]],
      },
      {
        roomType: "Executive Lanna Suite",
        pricePerNight: 460,
        bedType: "suite",
        maxGuests: 4,
        sizeSqFt: 920,
        roomNumber: "1101",
        floor: 11,
        amenities: ["Free WiFi", "Family Friendly", "Fine Dining", "Spa & Wellness", "Swimming Pool"],
        images: [ROOM_IMAGES.heritage[2], ROOM_IMAGES.villa[0]],
      },
    ],
  },

  // 5. INDONESIA (BALI)
  {
    name: "Bisma Eight",
    city: "Ubud",
    country: "Indonesia",
    destination: "Ubud, Indonesia",
    rating: 4.9,
    coordinates: [115.25834, -8.51175],
    image: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1400&q=80",
    description:
      "Architectural boutique retreat in central Ubud famed for its heated jungle-canopy infinity pool, artisanal Japanese soaking tubs, and organic farm dining.",
    rooms: [
      {
        roomType: "Garden Suite",
        pricePerNight: 240,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 560,
        roomNumber: "105",
        floor: 1,
        amenities: ["Free WiFi", "Spa & Wellness", "Swimming Pool", "Breakfast Included"],
        images: [ROOM_IMAGES.jungle[0], ROOM_IMAGES.jungle[1]],
      },
      {
        roomType: "Canopy Jungle Suite",
        pricePerNight: 320,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 620,
        roomNumber: "206",
        floor: 2,
        amenities: ["Free WiFi", "Spa & Wellness", "Fine Dining", "Adventure Tours", "Swimming Pool"],
        images: [ROOM_IMAGES.jungle[1], ROOM_IMAGES.jungle[2]],
      },
      {
        roomType: "Forest Pool Villa",
        pricePerNight: 560,
        bedType: "suite",
        maxGuests: 4,
        sizeSqFt: 1280,
        roomNumber: "V12",
        floor: 1,
        amenities: ["Free WiFi", "Private Pool", "Spa & Wellness", "Fine Dining", "Family Friendly"],
        images: [ROOM_IMAGES.villa[0], ROOM_IMAGES.jungle[0]],
      },
    ],
  },
  {
    name: "Hotel Indigo Bali Seminyak Beach",
    city: "Seminyak",
    country: "Indonesia",
    destination: "Seminyak, Indonesia",
    rating: 4.8,
    coordinates: [115.1577, -8.6969],
    image: "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1400&q=80",
    description:
      "Vibrant beachfront resort on Seminyak's golden sands featuring Balinese craft interiors, Sava Spa, SugarSand beach club, and private courtyard villas.",
    rooms: [
      {
        roomType: "Standard Oasis Room",
        pricePerNight: 230,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 540,
        roomNumber: "208",
        floor: 2,
        amenities: ["Free WiFi", "Beach Resort", "Swimming Pool", "Breakfast Included"],
        images: [ROOM_IMAGES.jungle[2], ROOM_IMAGES.ocean[0]],
      },
      {
        roomType: "Ocean View Suite",
        pricePerNight: 370,
        bedType: "suite",
        maxGuests: 3,
        sizeSqFt: 840,
        roomNumber: "408",
        floor: 4,
        amenities: ["Free WiFi", "Beach Resort", "Spa & Wellness", "Fine Dining", "Swimming Pool"],
        images: [ROOM_IMAGES.ocean[1], ROOM_IMAGES.villa[1]],
      },
      {
        roomType: "Wangsa One-Bedroom Pool Villa",
        pricePerNight: 640,
        bedType: "suite",
        maxGuests: 4,
        sizeSqFt: 1500,
        roomNumber: "V04",
        floor: 1,
        amenities: ["Free WiFi", "Beach Resort", "Private Pool", "Spa & Wellness", "Fine Dining"],
        images: [ROOM_IMAGES.villa[1], ROOM_IMAGES.villa[2]],
      },
    ],
  },
  {
    name: "The Apurva Kempinski Bali",
    city: "Nusa Dua",
    country: "Indonesia",
    destination: "Nusa Dua, Indonesia",
    rating: 5.0,
    coordinates: [115.2157, -8.8283],
    image: "https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1400&q=80",
    description:
      "Majestic open-air clifftop theater resort overlooking the Indian Ocean in Nusa Dua, home to Bali's first underwater aquarium restaurant, Koral.",
    rooms: [
      {
        roomType: "Grand Deluxe Room",
        pricePerNight: 360,
        bedType: "king",
        maxGuests: 2,
        sizeSqFt: 700,
        roomNumber: "310",
        floor: 3,
        amenities: ["Free WiFi", "Beach Resort", "Swimming Pool", "Spa & Wellness", "Fine Dining"],
        images: [ROOM_IMAGES.villa[0], ROOM_IMAGES.heritage[2]],
      },
      {
        roomType: "Cliff Private Pool Junior Suite",
        pricePerNight: 620,
        bedType: "suite",
        maxGuests: 3,
        sizeSqFt: 1080,
        roomNumber: "612",
        floor: 6,
        amenities: ["Free WiFi", "Beach Resort", "Private Pool", "Fine Dining", "Spa & Wellness"],
        images: [ROOM_IMAGES.villa[2], ROOM_IMAGES.ocean[2]],
      },
      {
        roomType: "Nusantara Oceanfront Villa",
        pricePerNight: 1280,
        bedType: "suite",
        maxGuests: 6,
        sizeSqFt: 2800,
        roomNumber: "N01",
        floor: 1,
        amenities: ["Free WiFi", "Beach Resort", "Private Pool", "Family Friendly", "Fine Dining"],
        images: [ROOM_IMAGES.ocean[2], ROOM_IMAGES.villa[1]],
      },
    ],
  },
];

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set in backend/.env");
  }

  await mongoose.connect(uri, { dbName: "SmartStayX" });
  const hotelsCol = mongoose.connection.collection("hotels");
  const roomsCol = mongoose.connection.collection("rooms");

  // Clear legacy/mismatched hotels and rooms so SmartStayX has the exact 15 curated hotels & 45 rooms
  const delHotels = await hotelsCol.deleteMany({});
  console.log(`Cleared ${delHotels.deletedCount} legacy hotel(s) in SmartStayX.`);

  const now = new Date();
  const updatedHotels = [];

  for (const item of CATALOG) {
    const hotelDoc = {
      name: item.name,
      city: item.city,
      country: item.country,
      destination: item.destination,
      rating: item.rating,
      approvalStatus: "approved",
      image: item.image,
      description: item.description,
      address: item.destination,
      contact: "+1-800-555-0199",
      owner: "system_catalog",
      currency: "USD",
      location: {
        type: "Point",
        coordinates: item.coordinates,
      },
      createdAt: now,
      updatedAt: now,
    };

    const res = await hotelsCol.insertOne(hotelDoc);
    updatedHotels.push({ _id: res.insertedId, ...hotelDoc, rooms: item.rooms });
  }

  // Replace rooms cleanly with the 45 tailored rooms
  const delRes = await roomsCol.deleteMany({});
  console.log(`Cleared ${delRes.deletedCount} legacy room(s).`);

  const roomsToInsert = [];
  updatedHotels.forEach((hotel, hIdx) => {
    const code = `H${String(hIdx + 1).padStart(2, "0")}`;
    for (const r of hotel.rooms) {
      roomsToInsert.push({
        hotel: hotel._id,
        hotelName: hotel.name,
        hotelAddress: hotel.address,
        hotelCity: hotel.city,
        roomType: r.roomType,
        pricePerNight: r.pricePerNight,
        amenities: r.amenities,
        images: r.images,
        isAvailable: true,
        roomNumber: `${code}-${r.roomNumber}`,
        bedType: r.bedType,
        maxGuests: r.maxGuests,
        sizeSqFt: r.sizeSqFt,
        floor: r.floor,
        housekeepingStatus: "ready",
        maintenanceStatus: "operational",
        createdAt: now,
        updatedAt: now,
      });
    }
  });

  const insRes = await roomsCol.insertMany(roomsToInsert);
  console.log(`Updated ${updatedHotels.length} hotels across 5 countries.`);
  console.log(`Seeded ${insRes.insertedCount} tailored rooms.`);

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Failed to seed catalog:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
