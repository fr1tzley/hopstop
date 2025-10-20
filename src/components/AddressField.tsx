import React, { useRef } from "react";
import { Autocomplete } from "@react-google-maps/api";

interface AddressFieldProps {
  address: string;
  setAddress: React.Dispatch<React.SetStateAction<string>>;
  coords: { latitude: number; longitude: number } | null;
  setCoords: React.Dispatch<
    React.SetStateAction<{ latitude: number; longitude: number } | null>
  >;
}

const AddressField = ({
  address,
  setAddress,
  coords,
  setCoords,
}: AddressFieldProps) => {
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);

  const onLoad = (autocomplete: google.maps.places.Autocomplete) => {
    autocompleteRef.current = autocomplete;
  };

  const onPlaceChanged = () => {
    const place = autocompleteRef.current?.getPlace();
    if (place?.formatted_address) {
      setAddress(place.formatted_address);
    }
    if (place?.geometry?.location) {
      setCoords({
        latitude: place.geometry.location.lat(),
        longitude: place.geometry.location.lng(),
      });
    } else {
      setCoords(null);
    }
  };

  const handleManualChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAddress(e.target.value);
    setCoords(null); 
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

export default AddressField;
