import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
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

  it("opens walk-in and QR scanner modals without crashing", async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        success: true,
        frontDesk: { arrivals: [], departures: [], inHouse: [], rooms: [], stats: {} },
      },
    });

    render(<FrontDesk />);
    await waitFor(() => {
      expect(screen.getByText("No arrivals today")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /walk-in check-in/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));

    fireEvent.click(screen.getByRole("button", { name: /scan qr/i }));
    expect(screen.getByText("Scan Reservation QR")).toBeInTheDocument();
  });

  it("supports Pay & Check in on QR lookup for unpaid Pay At Hotel reservations", async () => {
    let checkedIn = false;
    mockGet.mockImplementation((url) => {
      if (String(url).includes("lookup")) {
        return Promise.resolve({
          data: {
            success: true,
            booking: {
              _id: "b-pay-hotel",
              guestDisplayName: "Nadia Silva",
              guestEmail: "nadia@example.com",
              status: checkedIn ? "checked_in" : "pending",
              isPaid: checkedIn,
              paymentMethod: "Pay At Hotel",
              totalPrice: 420,
              checkInDate: "2026-12-30T00:00:00.000Z",
              checkOutDate: "2027-01-01T00:00:00.000Z",
              room: { _id: "r1", roomNumber: "204", roomType: "Ocean Suite" },
              hotel: { name: "Galle Face Hotel" },
            },
          },
        });
      }
      return Promise.resolve({
        data: {
          success: true,
          frontDesk: { arrivals: [], departures: [], inHouse: [], rooms: [], stats: {} },
        },
      });
    });
    mockPost.mockImplementation(() => {
      checkedIn = true;
      return Promise.resolve({ data: { success: true, message: "Guest checked in" } });
    });

    render(<FrontDesk />);
    await waitFor(() => {
      expect(screen.getByText("No arrivals today")).toBeInTheDocument();
    });

    const qrInput = screen.getByPlaceholderText(/scan qr or paste booking id/i);
    fireEvent.change(qrInput, { target: { value: "SMARTSTAYX:BOOKING:b-pay-hotel" } });
    fireEvent.click(screen.getByRole("button", { name: /^find$/i }));

    await waitFor(() => {
      expect(screen.getByText("Nadia Silva")).toBeInTheDocument();
    });

    const payCheckInBtn = screen.getByRole("button", { name: /pay & check in/i });
    fireEvent.click(payCheckInBtn);

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        expect.stringContaining("/check-in"),
        { bookingId: "b-pay-hotel", markPaid: true },
        expect.any(Object)
      );
    });
  });
});
