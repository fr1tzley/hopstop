import React, { useState } from "react";
import MultiSelect from "../components/POIMultiSelect";
import { FormControl, InputLabel, MenuItem, Select } from "@mui/material";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { PickerValue } from "@mui/x-date-pickers/internals";

// me testing stuff pls ignore for now
const UserPreferences = () => {
  const [detourRadius, setDetourRadius] = useState(0); // should formally decide on default states and put them in here?
  const [budget, setBudget] = useState<number | null>(0);
  const [poiTypes, setPoiTypes] = useState<string[]>([]);
  const [numStops, setNumStops] = useState(0);
  const [tripDateTime, setTripDateTime] = useState<PickerValue>();

  return (
    <div>
      <MultiSelect />
      <LocalizationProvider dateAdapter={AdapterDateFns}>
        <DateTimePicker
          label="Trip Start Date & Time"
          value={tripDateTime}
          onChange={(newValue) => setTripDateTime(newValue)}
        />
      </LocalizationProvider>
      {/* snippet from  https://mui.com/material-ui/react-select/, do more research later */}
      <FormControl fullWidth>
        <InputLabel id="demo-simple-select-label">Age</InputLabel>
        <Select
          labelId="demo-simple-select-label"
          id="demo-simple-select"
          value={budget}
          label="Age"
          onChange={(e) => setBudget(Number(e.target.value))}
        >
          <MenuItem value={10}>Ten</MenuItem>
          <MenuItem value={20}>Twenty</MenuItem>
          <MenuItem value={30}>Thirty</MenuItem>
        </Select>
      </FormControl>
    </div>
  );
};

export default UserPreferences;
