import { createContext, useContext } from "react";

export const ThemeContext = createContext({
  themeMode:
    localStorage.getItem("theme") === null
      ? localStorage.setItem("theme", "light")
      : localStorage.getItem("theme"),
  darkTheme: () => {},
  lightTheme: () => {},
});

export const ThemeProvider = ThemeContext.Provider;

export default function useTheme() {
  return useContext(ThemeContext);
}
