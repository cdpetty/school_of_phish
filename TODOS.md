# TODOS

## Hard Gates (must resolve before launch)

### Enformion FCRA Compliance Verification
- **What:** Confirm with Enformion that their API can be used in a consumer-facing product without FCRA permissible-purpose requirements blocking the use case.
- **Why:** FCRA violations carry serious legal liability. The exposure reveal is the core conversion moment — if Enformion isn't available for this use case, we need an alternative data source (e.g., BeenVerified API, direct public records scraping).
- **Context:** Enformion provides public records data (addresses, phone numbers, relatives, employers). FCRA governs how consumer report data can be used. Some public records APIs require FCRA compliance infrastructure; others operate outside FCRA because they only aggregate publicly available data. Need to confirm which category Enformion falls into for our use case (educational/training, not employment screening or credit decisions).
- **Depends on:** Contacting Enformion sales/legal team.
- **Owner:** Founder (not a code task).

### TCPA Legal Review
- **What:** Get legal review of TCPA compliance for AI-generated outbound calls to consumer phones, even with explicit opt-in consent.
- **Why:** TCPA fines are $500-$1,500 per violation. The app has a feature flag gating outbound calls (disabled by default), but the legal review must be completed before enabling it for any non-paying-customer participant.
- **Context:** The app sends simulated phishing calls to consenting participants. Consent is collected via a dedicated consent page with clear disclosure. Existing paying customers with documented consent may have different TCPA coverage than new signups. Key question: does explicit, informed opt-in consent via a web form satisfy TCPA's prior express consent requirement for AI-generated calls?
- **Depends on:** Legal counsel familiar with TCPA and AI-generated voice calls.
- **Owner:** Founder (not a code task).
