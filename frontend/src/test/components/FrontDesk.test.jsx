import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import FrontDesk from "../../owner/pages/FrontDesk";

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockGetToken = vi.fn(async () => "test-token");

vi.mock("../../context/useAppContext", () => ({
  useAppContext: () => ({
    currency: "$",
    selectedHotelId: "all",
    dashboardData: { hotel: { _id: "h1" }, allHotels: [{ _id: "h1", name: "Grand Hotel" }] },
    axios: { get: mockGet, post: mockPost, patch: mockPatch },
    getToken: mockGetToken,
  }),
}));

describe("FrontDesk page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders front desk board with arrivals and stats", async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        frontDesk: {
          arrivals: [
            {
              _id: "b1",
              guestDisplayName: "Afrij Alpha",
              guestEmail: "afrij@example.com",
              status: "confirmed",
              isPaid: true,
              totalPrice: 740,
              checkInDate: "2026-12-17T00:00:00.000Z",
              checkOutDate: "2026-12-19T00:00:00.000Z",
              room: { _id: "r1", roomNumber: "101", roomType: "Suite" },
            },
          ],
          departures: [],
          inHouse: [],
          rooms: [{ _id: "r1", hotel: "h1", roomNumber: "101", roomType: "Suite", isAvailable: true, housekeepingStatus: "ready" }],
          stats: { arrivals: 1, departures: 0, inHouse: 0 },
        },
      },
    });

    render(<FrontDesk />);

    expect(screen.getByText("Front Desk")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText("Afrij Alpha")).toBeInTheDocument();
    });
  });

  it("survives partial or missing frontDesk fields without crashing", async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        frontDesk: {},
      },
    });

    render(<FrontDesk />);

    await waitFor(() => {
      expect(screen.getByText("No arrivals today")).toBeInTheDocument();
    });
  });
});
