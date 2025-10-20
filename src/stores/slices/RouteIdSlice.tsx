import { createSlice } from "@reduxjs/toolkit";
import { FullRouteResult } from "../../backend/utils/models";

const routeIdSlice = createSlice({
  name: "route",
  initialState: {
    routeId: ''
  },
  reducers: {
    setRouteId(state, action) {
      state.routeId = action.payload;
    }
  },
});

export const { setRouteId } = routeIdSlice.actions;

export default routeIdSlice.reducer;
