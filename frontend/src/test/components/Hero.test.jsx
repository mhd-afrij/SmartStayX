import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

  it("navigates to the rooms page with a destination", async () => {
    if (!Element.prototype.hasPointerCapture) {
      Element.prototype.hasPointerCapture = () => false;
    }
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => {};
    }

    const user = userEvent.setup();
    const navigate = vi.fn();
    render(
      <MemoryRouter>
        <AppContext.Provider value={{ navigate, formatPrice: (v) => `$${v}`, rooms: [{ hotel: { city } }] }}>
          <Hero />
        </AppContext.Provider>
      </MemoryRouter>
    );

    await user.click(screen.getByRole("combobox", { name: "Destination" }));
    await user.click(screen.getByRole("option", { name: city }));
    await user.click(screen.getByRole("button", { name: "Search Hotels" }));

    expect(navigate).toHaveBeenCalledWith(expect.stringContaining(`/rooms?destination=${encodeURIComponent(city)}`));
    expect(navigate).toHaveBeenCalledWith(expect.stringContaining(`guests=2`));
  });
});