import React from "react";
import useTheme from "../../context/theme";
import { MoonOutlined, SunOutlined } from "@ant-design/icons";


export default function ThemeBtn() {
  const { themeMode, lightTheme, darkTheme } = useTheme();
  const onChangeBtn = (theme) => {
    const darkModeStatus = theme;
    if (darkModeStatus === "dark") {
      darkTheme();
    } else {
      lightTheme();
    }
  };
  return (
    <div>
      <span style={{ fontSize: "14px" }}>
        {themeMode === "light" ? (
          <button
            className="w-max flex items-center gap-3"
            onClick={() => onChangeBtn("dark")}
          >
            <SunOutlined
              className="text-mercury"
              style={{ fontSize: "14px" }}
            />{" "}
            <span className="text-nightsky dark:text-silver">Light</span>
          </button>
        ) : (
          <button
            className="w-max flex items-center gap-3"
            onClick={() => onChangeBtn("light")}
          >
            <MoonOutlined
              className="text-mercury"
              style={{ fontSize: "14px" }}
            />{" "}
            <span className="text-nightsky dark:text-silver">Dark</span>
          </button>
        )}
      </span>
    </div>
  );
}
