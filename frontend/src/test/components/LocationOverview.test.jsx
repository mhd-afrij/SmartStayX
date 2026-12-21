import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import LocationOverview from "../../pages/LocationOverview";

const mockNavigate = vi.fn();
const mockGet = vi.fn();

vi.mock("../../context/useAppContext", () => ({
  useAppContext: () => ({
    axios: { get: mockGet },
    navigate: mockNavigate,
  }),
}));

vi.mock("../../components/NormalMap", () => ({
  default: ({ locations, selectedHotelId }) => (
    <div data-testid="mock-normal-map">
      NormalMap:{locations.length}:{selectedHotelId || "none"}
    </div>
  ),
}));

vi.mock("../../components/EarthGlobe", () => ({
  default: ({ locations, selectedHotelId }) => (
    <div data-testid="mock-earth-globe">
      EarthGlobe:{locations.length}:{selectedHotelId || "none"}
    </div>
  ),
}));

const SAMPLE_LOCATIONS = [
  {
    hotelId: "h1",
    name: "Shangri-La Colombo",
    city: "Colombo",
    country: "Sri Lanka",
    destination: "Colombo",
    latitude: 6.9271,
    longitude: 79.8612,
  },
  {
    hotelId: "h2",
    name: "Hotel Indigo Bali",
    city: "Bali",
    country: "Indonesia",
    destination: "Seminyak",
    latitude: -8.6913,
    longitude: 115.1682,
  },
];

describe("LocationOverview 2D & 3D Map Switcher", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: { locations: SAMPLE_LOCATIONS } });
  });

  it("renders Normal 2D map by default and switches to 3D Earth on toggle", async () => {
    render(<LocationOverview />);

    const normalBtn = screen.getByRole("button", { name: /normal/i });
    const threeDBtn = screen.getByRole("button", { name: /3d/i });

    expect(normalBtn).toHaveAttribute("aria-pressed", "true");
    expect(threeDBtn).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Interactive 2D Map")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId("mock-normal-map")).toHaveTextContent("NormalMap:2:h1");
    });
    expect(screen.queryByTestId("mock-earth-globe")).not.toBeInTheDocument();

    fireEvent.click(threeDBtn);

    expect(threeDBtn).toHaveAttribute("aria-pressed", "true");
    expect(normalBtn).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Interactive 3D Earth")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId("mock-earth-globe")).toHaveTextContent("EarthGlobe:2:h1");
    });
    expect(screen.queryByTestId("mock-normal-map")).not.toBeInTheDocument();

    fireEvent.click(normalBtn);
    await waitFor(() => {
      expect(screen.getByTestId("mock-normal-map")).toHaveTextContent("NormalMap:2:h1");
    });
  });

  it("filters locations via search input while preserving active map mode", async () => {
    render(<LocationOverview />);

    await waitFor(() => {
      expect(screen.getByTestId("mock-normal-map")).toHaveTextContent("NormalMap:2:h1");
    });

    fireEvent.change(screen.getByPlaceholderText(/search hotel, city, country/i), {
      target: { value: "Bali" },
    });

    await waitFor(() => {
      expect(screen.getByTestId("mock-normal-map")).toHaveTextContent("NormalMap:1:h1");
    });
  });
});
