import toast from "react-hot-toast";

/**
 * Apply an optimistic UI update immediately, run the async mutation in the background,
 * and roll back with a user-facing error toast if the request fails.
 */
export async function runOptimistic({ apply, rollback, request, successMessage, errorMessage = "Action failed" }) {
  apply();
  try {
    const result = await request();
    if (result && result.success === false) {
      throw new Error(result.message || errorMessage);
    }
    if (successMessage) toast.success(result?.message || successMessage);
    return true;
  } catch (error) {
    rollback();
    toast.error(error?.response?.data?.message || error?.message || errorMessage);
    return false;
  }
}
