// EnformionGO API integration
// Auth uses three headers: galaxy-ap-name, galaxy-ap-password, galaxy-search-type
// Endpoint: https://devapi.enformion.com/PersonSearch

export interface PersonData {
  name: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  age?: number;
  dateOfBirth?: string;
  gender?: string;
  addresses: Array<{
    fullAddress: string;
    city: string;
    state: string;
    zip: string;
    isCurrent?: boolean;
  }>;
  phones: Array<{
    phone: string;
    type?: string;
    carrier?: string;
  }>;
  emails: Array<{
    email: string;
    type?: string;
  }>;
  relatives: Array<{
    name: string;
    relationship?: string;
    age?: number;
  }>;
  associates: Array<{
    name: string;
    relationship?: string;
  }>;
  workplace: Array<{
    company: string;
    title?: string;
  }>;
  property: Array<{
    address: string;
    type?: string;
    value?: string;
  }>;
}

export async function lookupPerson(params: {
  fullName: string;
  phone?: string;
}): Promise<PersonData | null> {
  const apName = process.env.ENFORMION_ACCESS_PROFILE_NAME;
  const apPassword = process.env.ENFORMION_ACCESS_PROFILE_PASSWORD;

  if (!apName || !apPassword) {
    console.error("Missing EnformionGO credentials: ENFORMION_ACCESS_PROFILE_NAME and ENFORMION_ACCESS_PROFILE_PASSWORD are required");
    return null;
  }

  try {
    // Parse name into first and last
    const nameParts = params.fullName.trim().split(" ");
    const firstName = nameParts[0] || "";
    const lastName = nameParts.slice(1).join(" ") || "";

    const searchData: Record<string, unknown> = {
      Page: 1,
      ResultsPerPage: 10,
    };

    if (firstName) searchData.FirstName = firstName;
    if (lastName) searchData.LastName = lastName;
    if (params.phone) {
      // Strip to digits only — Enformion requires exactly 10 digits
      const digits = params.phone.replace(/\D/g, "");
      if (digits.length === 10) {
        searchData.Phone = digits;
      } else if (digits.length === 11 && digits.startsWith("1")) {
        searchData.Phone = digits.slice(1);
      }
      // If phone doesn't match expected format, skip it — name search still works
    }

    console.log("Enformion search request:", JSON.stringify(searchData));

    const response = await fetch("https://devapi.enformion.com/PersonSearch", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "galaxy-ap-name": apName,
        "galaxy-ap-password": apPassword,
        "galaxy-search-type": "Person",
      },
      body: JSON.stringify(searchData),
    });

    console.log(`Enformion response: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Enformion API error:", errorText.substring(0, 500));
      return null;
    }

    const data = await response.json();

    // Check for API-level errors
    if (data.isError) {
      console.error("Enformion API error:", {
        code: data.error?.code,
        message: data.error?.message,
        technical: data.error?.technicalErrorMessage,
      });
      return null;
    }

    if (!data.persons || data.persons.length === 0) {
      console.log("No persons found in Enformion response");
      return null;
    }

    const person = data.persons[0];

    // Build full address helper
    const buildFullAddress = (addr: Record<string, string>) => {
      const parts = [];
      if (addr.houseNumber) parts.push(addr.houseNumber);
      if (addr.streetPreDirection) parts.push(addr.streetPreDirection);
      if (addr.streetName) parts.push(addr.streetName);
      if (addr.streetType) parts.push(addr.streetType);
      if (addr.unitType && addr.unitNumber) parts.push(`${addr.unitType} ${addr.unitNumber}`);
      else if (addr.unitNumber) parts.push(`#${addr.unitNumber}`);

      const streetPart = parts.join(" ");
      const cityStatePart = [addr.city, addr.state].filter(Boolean).join(", ");
      return [streetPart, cityStatePart, addr.zip].filter(Boolean).join(", ");
    };

    // Parse into structured format
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const personData: PersonData = {
      name: person.name?.firstName && person.name?.lastName
        ? `${person.name.firstName} ${person.name.middleName ? person.name.middleName + " " : ""}${person.name.lastName}${person.name.suffix ? " " + person.name.suffix : ""}`
        : params.fullName,
      firstName: person.name?.firstName || undefined,
      middleName: person.name?.middleName || undefined,
      lastName: person.name?.lastName || undefined,
      age: person.age || undefined,
      dateOfBirth: person.dob || person.dateOfBirth || undefined,
      gender: person.gender || undefined,

      addresses: (person.addresses || []).map((addr: any) => ({
        fullAddress: buildFullAddress(addr),
        city: addr.city || "",
        state: addr.state || "",
        zip: addr.zip || addr.zipCode || "",
        isCurrent: addr.isPublic || addr.isCurrent || undefined,
      })),

      phones: (person.phoneNumbers || person.phones || []).map((p: any) => ({
        phone: p.phoneNumber || p.phone || p.number || "",
        type: p.phoneType || p.type || "unknown",
        carrier: p.carrier || p.provider || undefined,
      })).filter((p: any) => p.phone),

      emails: (person.emailAddresses || person.emails || []).map((e: any) => ({
        email: e.emailAddress || e.email || e.address || "",
        type: e.type || "personal",
      })).filter((e: any) => e.email),

      relatives: (person.relativesSummary || person.relatives || []).map((r: any) => ({
        name: r.fullName || (r.firstName && r.lastName ? `${r.firstName} ${r.lastName}` : "") || "",
        relationship: r.relativeType || r.relationship || "relative",
        age: r.age || undefined,
      })).filter((r: any) => r.name),

      associates: (person.associatesSummary || person.associates || []).map((a: any) => ({
        name: a.fullName || (a.firstName && a.lastName ? `${a.firstName} ${a.lastName}` : "") || "",
        relationship: a.associateType || a.relationship || "associate",
      })).filter((a: any) => a.name),

      workplace: (person.employment || person.employers || person.workplaces || []).map((w: any) => ({
        company: w.companyName || w.employer || w.company || "",
        title: w.jobTitle || w.title || w.position || undefined,
      })).filter((w: any) => w.company),

      property: person.isCurrentPropertyOwner
        ? (person.addresses?.filter((a: any) => a.isPublic) || []).map((a: any) => ({
            address: buildFullAddress(a),
            type: "residential",
            value: a.assessedValue || a.propertyValue || undefined,
          }))
        : [],
    };
    /* eslint-enable @typescript-eslint/no-explicit-any */

    console.log("Enformion found:", personData.name, "with", personData.addresses.length, "addresses,", personData.phones.length, "phones,", personData.relatives.length, "relatives");

    return personData;
  } catch (error) {
    console.error("Enformion lookup failed:", error);
    return null;
  }
}
