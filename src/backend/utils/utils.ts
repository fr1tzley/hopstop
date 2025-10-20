import { get } from "http";
import { PlaceType, PlaceCategories, PlaceCategorization } from "./models.js";
import { AddressType } from "@googlemaps/google-maps-services-js";
import FormData from "form-data";
import Mailgun from "mailgun.js";


// Size between 1 and 64 characters, contains the allowable characters in square bracket, ensures '.' is not at the beginning or end [chars]+(\.?[chars])*
const emailLocalPartRegEx: RegExp = new RegExp(/^(?=.{1,64}$)[a-zA-Z0-9!#$%&'*\+\-\/=?^_`{|}~]+(\.?[a-zA-Z0-9!#$%&'*\+\-\/=?^_`{|}~])*$/)
// Size of each part of domain is between 1 and 64 characters, can only have characters in square bracket, ensures '-' is not at the beginning or end [chars]+(-*[chars])*
const dnsRegEx: RegExp = new RegExp(/^(?=.{1,63}$)[a-zA-Z0-9]+(-*[a-zA-Z0-9])*$/)
// Size of domain part of email is between 1 and 253 characters
const emailDomainLengthRegEx: RegExp = new RegExp(/^(?=.{1,253}$).*$/)
// Password must be 8 characters long, regex then looks through the password from beginning, identifying at least an upper character, lower character, special character and number
const passwordRegEx: RegExp = new RegExp(/^(?=.{8,}$)(?=.*[!@#$%^&*()_+{}\[\]:;<>,.?~\\-].*$)(?=.*[0-9].*$)(?=.*[A-Z].*$)(?=.*[a-z].*$)[a-zA-Z0-9!@#$%^&*()_+{}\[\]:;<>,.?~\\-]*$/)

export function validateEmail( email: string ): boolean {
  let valid = true;

  // Split email into local and domain part
  let splitEmail = email.split('@');

  // Implies no clear split
  if ( splitEmail.length != 2 ) {
    return false;
  }

  // Test local part and domain length
  valid = valid && emailLocalPartRegEx.test( splitEmail[0] );
  valid = valid && emailDomainLengthRegEx.test( splitEmail[1] );

  // Split the domain by .
  let splitDomain = splitEmail[1].split('.');

  // No domain
  if ( splitDomain.length == 0 ) {
    return false;
  }

  // Check each local part of the domain for validity
  for( let i = 0; i < splitDomain.length; ++i ) {
    valid = valid && dnsRegEx.test( splitDomain[i] );
  }
  return valid;
}

export function validatePassword( password: string ): boolean {
  return passwordRegEx.test( password );
}

/* export function transformPassword( password: string ): string {
  let result = '';
  for (let i = 0; i < password.length; i++) {
    // Check if the character is not special character
    if (password.charCodeAt(i) >= 0x20 && password.charCodeAt(i) <= 0x7E) {
      result += password.charAt(i);
    } else {
      result += `%${password.charCodeAt(i)}`; // Replace with %char
    }
  }
  return result;
} */

// Ensure PlaceCategories is typed as Record<string, PlaceType[]>
export function formatDistance(meters: number): string {
    if (meters < 1000) {
        return `${meters} m`;
    } else {
        return `${(meters / 1000).toFixed(1)} km`;
    }
}

export function formatDuration(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (hours > 0) {
        return `${hours}h ${minutes}m`;
    } else {
        return `${minutes}m`;
    }
}

export function getPlaceCategory(placeType: PlaceType | null): keyof typeof PlaceCategorization | null {
  for (const [category, types] of Object.entries(PlaceCategorization)) {
    if (placeType && (types as unknown as PlaceType[]).includes(placeType)) {
      return category as keyof typeof PlaceCategorization;
    }
  }
  return null;
}

export function placeTypesToCategories(placeTypes: PlaceType[]): (keyof typeof PlaceCategorization)[] {
    const retval: (keyof typeof PlaceCategorization)[]  = []
    for (const pt of placeTypes) {
        const res = getPlaceCategory(pt);
        if (res) {
            retval.push(res);
        }
    }
    return retval;
}

export function categoriesToPlaceTypes(
  categories: (keyof typeof PlaceCategorization)[]
): PlaceType[] {
  const typesSet = new Set<PlaceType>();

  for (const category of categories) {
    const types = PlaceCategorization[category] ?? [];
    for (const type of types) {
      if (Object.values(PlaceType).includes(type as PlaceType)) {
        typesSet.add(type as PlaceType);
      }
    }
  }

  return Array.from(typesSet);
}

export function dateToTimePreference(dateString: string) {
  const date = new Date(dateString)
  const dayOfWeek = date.getDay()

  return [
    {
      open: {
        day: dayOfWeek,
        time: "0000"
      },
      close: {
        day: dayOfWeek,
        time: "2359"
      },
    }
  ]
}



export function toPlaceType(type: string | null | undefined): PlaceType | null {
  if (Object.values(PlaceType).includes(type as PlaceType)) {
    return type as PlaceType;
  }
  return null;
}


export function mapAddressTypesToPlaceTypes(types: string[]): PlaceType[] {
  return types
    .map(toPlaceType)
    .filter((type): type is PlaceType => type !== null);
}
