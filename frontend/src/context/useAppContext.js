import { createContext, useContext } from "react";

// React context holding global app state
export const AppContext = createContext();

// Custom hook to access AppContext — throws if used outside AppProvider
export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useAppContext must be used within an AppProvider");
  }
  return context;
};
