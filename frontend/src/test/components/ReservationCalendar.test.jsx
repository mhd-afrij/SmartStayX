import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ReservationCalendar from "../../owner/pages/ReservationCalendar";
import { AppContext } from "../../context/useAppContext";

const today = new Date();
const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

const sampleRooms = [
  {
    _id: "r1",
    roomNumber: "101",
    roomType: "Ocean Suite",
    hotel: { _id: "h1", name: "Galle Face Hotel" },
  },
];

const sampleBookings = [
  {
    _id: "b1",
    room: { _id: "r1", roomNumber: "101", roomType: "Ocean Suite" },
    hotel: "h1",
    guestDisplayName: "Amara Perera",
    status: "confirmed",
    isPaid: true,
    paymentMethod: "Stripe",
    checkInDate: today.toISOString(),
    checkOutDate: tomorrow.toISOString(),
    guests: 2,
    totalPrice: 380,
  },
];

describe("ReservationCalendar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders rooms, booking bars, and opens reservation details modal", async () => {
    const axiosMock = {
      get: vi.fn((url) => {
        if (url === "/api/rooms/Owner") return Promise.resolve({ data: { success: true, rooms: sampleRooms } });
        if (url === "/api/bookings/hotel") return Promise.resolve({ data: { success: true, dashboardData: { bookings: sampleBookings } } });
        return Promise.resolve({ data: { success: true } });
      }),
    };

    render(
      <MemoryRouter>
        <AppContext.Provider
          value={{
            axios: axiosMock,
            getToken: vi.fn().mockResolvedValue("tok"),
            user: { id: "u1" },
            currency: "$",
            selectedHotelId: "all",
            dashboardData: { bookings: sampleBookings },
          }}
        >
          <ReservationCalendar />
        </AppContext.Provider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Ocean Suite")).toBeInTheDocument();
    });
    expect(screen.queryByText("#101")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Filter by hotel")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Month$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Year$/i }));
    expect(screen.getByText("Jan")).toBeInTheDocument();

    const guestBar = screen.getByRole("button", { name: /amara perera/i });
    expect(guestBar).toBeInTheDocument();

    fireEvent.click(guestBar);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open front desk/i })).toBeInTheDocument();
  });
});
