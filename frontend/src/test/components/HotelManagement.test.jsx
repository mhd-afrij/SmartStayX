import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import HotelManagement from "../../owner/pages/HotelManagement";
import { AppContext } from "../../context/useAppContext";

const sampleHotels = [
  {
    _id: "h1",
    name: "Galle Face Heritage",
    city: "Colombo",
    country: "Sri Lanka",
    address: "2 Galle Face Rd",
    contact: "+94 11 254 1010",
    rating: 4.8,
    approvalStatus: "approved",
    createdAt: "2026-12-01T00:00:00Z",
  },
  {
    _id: "h2",
    name: "Kandy Manor Villa",
    city: "Kandy",
    country: "Sri Lanka",
    address: "18 Lake Rd",
    contact: "+94 81 222 3344",
    rating: 4.2,
    approvalStatus: "pending",
    createdAt: "2026-12-10T00:00:00Z",
  },
];

const renderPage = () => {
  const axiosMock = {
    get: vi.fn().mockResolvedValue({ data: { success: true, hotels: sampleHotels } }),
    post: vi.fn().mockResolvedValue({ data: { success: true, message: "Submitted" } }),
    put: vi.fn().mockResolvedValue({ data: { success: true } }),
    patch: vi.fn().mockResolvedValue({ data: { success: true } }),
    delete: vi.fn().mockResolvedValue({ data: { success: true } }),
  };

  return render(
    <MemoryRouter>
      <AppContext.Provider
        value={{
          axios: axiosMock,
          getToken: vi.fn().mockResolvedValue("tok"),
          user: { id: "u1" },
          userRole: "HOTEL_OWNER",
          dashboardData: { rooms: [], bookings: [] },
          setSelectedHotelId: vi.fn(),
          formatPrice: (v) => `$${v}`,
        }}
      >
        <HotelManagement />
      </AppContext.Provider>
    </MemoryRouter>
  );
};

describe("Hotels Management Dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders KPI overview, hotel cards, status badges, and switches to list view", async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.getByText("Galle Face Heritage")).toBeInTheDocument();
    });
    expect(screen.getByText("Kandy Manor Villa")).toBeInTheDocument();
    expect(screen.getByText("Total Hotels")).toBeInTheDocument();
    expect(screen.getByText("Pending Approval")).toBeInTheDocument();

    // Switch to List view
    fireEvent.click(screen.getByRole("button", { name: /List/i }));
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("filters hotels by search and opens Details drawer and 6-step Add Hotel wizard", async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.getByText("Galle Face Heritage")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Search hotels"), { target: { value: "Kandy" } });
    expect(screen.queryByText("Galle Face Heritage")).not.toBeInTheDocument();
    expect(screen.getByText("Kandy Manor Villa")).toBeInTheDocument();

    // Clear filter
    fireEvent.click(screen.getByRole("button", { name: /Clear Filters/i }));
    expect(screen.getByText("Galle Face Heritage")).toBeInTheDocument();

    // Open Details Drawer (Kandy Manor Villa is first under default "Recently Added" sort)
    fireEvent.click(screen.getAllByRole("button", { name: /View Details/i })[0]);
    expect(screen.getByRole("dialog", { name: /Kandy Manor Villa details/i })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Close details drawer"));

    // Open 6-step Add New Hotel wizard
    fireEvent.click(screen.getByRole("button", { name: /Add New Hotel/i }));
    expect(screen.getByRole("dialog", { name: /Add New Hotel/i })).toBeInTheDocument();
    expect(screen.getByText(/Step 1 of 6/i)).toBeInTheDocument();
  });

  it("switches to Rooms & Inventory and Add Room tabs inside Hotels", async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.getByText("Galle Face Heritage")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("tab", { name: /Rooms & Inventory/i }));
    expect(await screen.findByLabelText("Search rooms")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Add Room/i }));
    expect(await screen.findByText(/Physical Inventory & Capacity/i)).toBeInTheDocument();
  });
});
