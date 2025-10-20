import { createSlice } from "@reduxjs/toolkit";
import { FullRouteResult } from "../../backend/utils/models";

const routeNameSlice = createSlice({
  name: "routeName",
  initialState: {
    routeName: ''
  },
  reducers: {
    setRouteName(state, action) {
      state.routeName = action.payload;
    }
  },
});

export const { setRouteName } = routeNameSlice.actions;

export default routeNameSlice.reducer;
