import { describe, it, expect, vi, beforeEach } from "vitest";
import toast from "react-hot-toast";
import { runOptimistic } from "../../utils/optimistic";

vi.mock("react-hot-toast", () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("runOptimistic", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("applies immediately and keeps state on success", async () => {
    let value = false;
    const ok = await runOptimistic({
      apply: () => { value = true; },
      rollback: () => { value = false; },
      request: async () => ({ success: true, message: "Saved" }),
      successMessage: "Saved",
    });
    expect(ok).toBe(true);
    expect(value).toBe(true);
    expect(toast.success).toHaveBeenCalledWith("Saved");
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("rolls back and shows error toast when request fails", async () => {
    let value = false;
    const ok = await runOptimistic({
      apply: () => { value = true; },
      rollback: () => { value = false; },
      request: async () => { throw new Error("Network error"); },
      errorMessage: "Failed",
    });
    expect(ok).toBe(false);
    expect(value).toBe(false);
    expect(toast.error).toHaveBeenCalledWith("Network error");
  });
});
