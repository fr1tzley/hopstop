import { createSlice } from "@reduxjs/toolkit";

type User = {
    name: string,
    id: string
};

export const noUser: User = {
    name: "",
    id: ""
};

const userSlice = createSlice({
    name: "user",
    initialState: {
        activeAccount: noUser
    },
    reducers: {
        login(state, action) {
            // Set the active account from backend response
            state.activeAccount = action.payload;
        },
        logout(state) {
            state.activeAccount = noUser;
        },
        // signIn(state, action) {
        //     state.userId = action.payload;
        // }
    }
});

export const { login, logout } = userSlice.actions;

export default userSlice.reducer;
