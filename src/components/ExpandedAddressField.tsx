import React, { useRef } from "react";
import { Autocomplete } from "@react-google-maps/api";
import { sanitizeSearchInput } from "../utils/inputSanitizer";

interface EnhancedAddressFieldProps {
  address: string;
  setAddress: (address: string) => void;
  setNewPOIInfo: any;
}

const EnhancedAddressField = ({
  address,
  setAddress,
  setNewPOIInfo,
}: EnhancedAddressFieldProps) => {
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);

  const onLoad = (autocomplete: google.maps.places.Autocomplete) => {
    autocompleteRef.current = autocomplete;
  };

  const onPlaceChanged = () => {
    const place = autocompleteRef.current?.getPlace();
    if (place?.formatted_address) {
      setAddress(place.formatted_address);
      setNewPOIInfo(place);
    } else {
      setNewPOIInfo(null); 
    }
  };

  const handleManualChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = sanitizeSearchInput(e.target.value);
    setAddress(input);
    setNewPOIInfo(null);
  };

  return (
    <Autocomplete onLoad={onLoad} onPlaceChanged={onPlaceChanged}>
      <input
        className="autocomplete-input"
        type="text"
        placeholder="Start typing an address"
        value={address}
        onChange={handleManualChange}
      />
    </Autocomplete>
  );
};

export default EnhancedAddressField;
