import React, { useState } from "react";
import {
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Checkbox,
  ListItemText,
  OutlinedInput,
} from "@mui/material";

const POI_OPTIONS = ["restaurant", "museum"];

const POILabelMap: Record<string, string> = {
  restaurant: "Restaurant",
  museum: "Museum",
};

const POIMultiSelect = () => {
  const [poiTypeArray, setPoiTypeArray] = useState<string[]>([]);

  const handleChange = (event: any) => {
    const {
      target: { value },
    } = event;
    setPoiTypeArray(typeof value === "string" ? value.split(",") : value);
  };

  return (
    <FormControl fullWidth>
      <InputLabel id="poi-type-label">Place Types</InputLabel>
      <Select
        labelId="poi-type-label"
        id="poi-type"
        multiple
        value={poiTypeArray}
        onChange={handleChange}
        input={<OutlinedInput label="Place Types" />}
        renderValue={(selected) =>
          selected.map((val) => POILabelMap[val]).join(", ")
        }
      >
        {POI_OPTIONS.map((type) => (
          <MenuItem key={type} value={type}>
            <Checkbox checked={poiTypeArray.indexOf(type) > -1} />
            <ListItemText primary={POILabelMap[type]} />
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
};

export default POIMultiSelect;
