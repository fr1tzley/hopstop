import { createSlice } from "@reduxjs/toolkit";
import { PlaceCategories } from "../../backend/utils/models";

const userPreferenceSlice = createSlice({
  name: "userPreference",
  initialState: {
    detour: 15,
    budget: 1,
    types: [] as PlaceCategories[],
    time: new Date().toISOString().slice(0, 16),
    stopNumber: 3,
  },
  reducers: {
    changeUserPreference(state, action) {
      state.detour = action.payload.detour;
      state.budget = action.payload.budget;
      state.types = action.payload.types;
      state.time = action.payload.time;
      state.stopNumber = action.payload.stopNumber;
    },
  },
});

export const { changeUserPreference } = userPreferenceSlice.actions;

export default userPreferenceSlice.reducer;
