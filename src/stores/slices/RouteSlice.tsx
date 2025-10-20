import { createSlice } from "@reduxjs/toolkit";
import { FullRouteResult } from "../../backend/utils/models";

const routeSlice = createSlice({
  name: "route",
  initialState: {
    route: {} as FullRouteResult,
  },
  reducers: {
    updateRoute(state, action) {
      state.route = action.payload;
    }
  },
});

export const { updateRoute } = routeSlice.actions;

export default routeSlice.reducer;
