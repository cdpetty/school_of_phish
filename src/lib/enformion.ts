export async function lookupPerson(params: {
  fullName: string;
  phone?: string;
  city?: string;
  state?: string;
}) {
  try {
    const response = await fetch("https://api.enformion.com/v3/person/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.ENFORMION_API_KEY}`,
      },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      console.error(`Enformion API error: ${response.status} ${response.statusText}`);
      return null;
    }

    return await response.json();
  } catch (error) {
    console.error("Enformion lookup failed:", error);
    return null;
  }
}
