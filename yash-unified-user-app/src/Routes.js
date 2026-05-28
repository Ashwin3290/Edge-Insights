import React from "react";
import { routes } from "./utils/constants";
import { Route, Routes } from "react-router-dom";

export default function AppRoutes() {
  return (
    <Routes location={location}>
      <Route
        exact
        path={routes.ADMIN_DASHBOARD}
        element={<AdminDashboard location={location} />}
      />
    </Routes>
  );
}
