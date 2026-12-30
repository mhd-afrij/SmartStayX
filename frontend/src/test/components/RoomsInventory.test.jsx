import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AddRoom from "../../owner/pages/rooms/AddRoom";
import ListRoom from "../../owner/pages/rooms/ListRoom";
import { AppContext } from "../../context/useAppContext";

const sampleHotels = [{ _id: "h1", name: "Galle Face Hotel", city: "Colombo" }];
const sampleRooms = [
  {
    _id: "r1",
    hotel: { _id: "h1", name: "Galle Face Hotel" },
    roomType: "Luxury Room",
    roomNumber: "101",
    bedType: "king",
    maxGuests: 3,
    floor: 2,
    sizeSqFt: 450,
    pricePerNight: 220,
    amenities: ["Free Wifi", "Pool Access"],
    isAvailable: true,
    maintenanceStatus: "operational",
    images: [],
  },
  {
    _id: "r2",
    hotel: { _id: "h1", name: "Galle Face Hotel" },
    roomType: "Single Bed",
    roomNumber: "102",
    bedType: "single",
    maxGuests: 1,
    floor: 1,
    sizeSqFt: 220,
    pricePerNight: 95,
    amenities: ["Free Wifi"],
    isAvailable: false,
    maintenanceStatus: "needs_attention",
    images: [],
  },
];

const makeContext = (overrides = {}) => ({
  axios: {
    get: vi.fn((url) => {
      if (url === "/api/hotels/owner") return Promise.resolve({ data: { success: true, hotels: sampleHotels } });
      if (url === "/api/rooms/Owner") return Promise.resolve({ data: { success: true, rooms: sampleRooms } });
      return Promise.resolve({ data: { success: true } });
    }),
    post: vi.fn().mockResolvedValue({ data: { success: true, message: "Saved" } }),
    put: vi.fn().mockResolvedValue({ data: { success: true, message: "Room updated" } }),
    delete: vi.fn().mockResolvedValue({ data: { success: true, message: "Deleted" } }),
  },
  getToken: vi.fn().mockResolvedValue("tok"),
  user: { id: "u1" },
  currency: "$",
  selectedHotelId: "h1",
  ...overrides,
});

describe("AddRoom & ListRoom inventory features", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("AddRoom renders physical inventory inputs and pre-selects navbar hotel", async () => {
    const ctx = makeContext();
    render(
      <MemoryRouter>
        <AppContext.Provider value={ctx}>
          <AddRoom />
        </AppContext.Provider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue("Colombo")).toBeInTheDocument();
    });
    expect(screen.getByPlaceholderText("Auto (e.g. 101)")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("350")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /rooms & inventory/i })).toBeInTheDocument();
  });

  it("ListRoom hides Room ID badges, filters by hotel/search, and edits inventory fields", async () => {
    const ctx = makeContext();
    render(
      <MemoryRouter>
        <AppContext.Provider value={ctx}>
          <ListRoom />
        </AppContext.Provider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Luxury Room" })).toBeInTheDocument();
    });
    expect(screen.queryByText("#101")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Single Bed" })).toBeInTheDocument();
    expect(screen.getByLabelText("Filter by hotel")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Search rooms"), { target: { value: "Luxury" } });
    expect(screen.getByRole("heading", { name: "Luxury Room" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Single Bed" })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Search rooms"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /edit luxury room/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByDisplayValue("101")).toBeInTheDocument();
    expect(screen.getByDisplayValue("450")).toBeInTheDocument();
  });
});
