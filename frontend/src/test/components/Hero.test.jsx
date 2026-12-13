import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Hero from "../../components/Hero";
import { AppContext } from "../../context/AppContext";

const city = "Paris";

const renderHero = (props = {}) =>
  render(
    <MemoryRouter>
      <AppContext.Provider
        value={{
          navigate: () => {},
          formatPrice: (value) => `$${value}`,
          rooms: [],
          ...props,
        }}
      >
        <Hero />
      </AppContext.Provider>
    </MemoryRouter>
  );

describe("Hero", () => {
  it("renders the search form and its labelled controls", () => {
    renderHero();
    expect(screen.getByRole("heading", { name: /Discover Your Next Sanctuary/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search Hotels" })).toBeInTheDocument();
    expect(screen.getByLabelText("Destination")).toBeInTheDocument();
    expect(screen.getByLabelText("Check-in date")).toBeInTheDocument();
    expect(screen.getByLabelText("Check-out date")).toBeInTheDocument();
    expect(screen.getByLabelText("Guests")).toBeInTheDocument();
  });

  it("does not render a booking modal", () => {
    renderHero();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("navigates to the rooms page with a destination", () => {
    const navigate = vi.fn();
    render(
      <MemoryRouter>
        <AppContext.Provider value={{ navigate, formatPrice: (v) => `$${v}`, rooms: [{ hotel: { city } }] }}>
          <Hero />
        </AppContext.Provider>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: city } });
    fireEvent.click(screen.getByRole("button", { name: "Search Hotels" }));

    expect(navigate).toHaveBeenCalledWith(expect.stringContaining(`/rooms?destination=${encodeURIComponent(city)}`));
    expect(navigate).toHaveBeenCalledWith(expect.stringContaining(`guests=2`));
  });
});