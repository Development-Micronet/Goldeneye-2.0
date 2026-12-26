import { useQuery } from "@tanstack/react-query";
import { GEO_DATA } from "../Shared/Quotation";

// Free and open source, no key needed: https://github.com/MartinsOnuoha/countriesNowAPI
// Plain fetch and not our apiClient, which would send the user's token to them.
const API = "https://countriesnow.space/api/v0.1/countries";

// The API limits the number of calls, so the country list is kept in the browser
const STORAGE_KEY = "locations";
const KEEP_FOR = 30 * 24 * 60 * 60 * 1000; // 30 days

type Countries = Record<string, string[]>;

const readSaved = (): { savedAt: number; countries: Countries } | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    return saved && Date.now() - saved.savedAt < KEEP_FOR ? saved : null;
  } catch {
    return null;
  }
};

const get = async (path: string, params: Record<string, string> = {}) => {
  const res = await fetch(`${API}${path}?${new URLSearchParams(params)}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 404) return []; // a state it does not know
  if (!res.ok) throw new Error(`Countries API: ${res.status}`);
  return (await res.json()).data;
};

const fetchCountries = async (): Promise<Countries> => {
  const list: { name: string; states: { name: string }[] }[] = await get("/states");
  const countries = Object.fromEntries(
    list.map((c) => [c.name, c.states.map((s) => s.name.trim())]),
  );
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ savedAt: Date.now(), countries }));
  } catch {
    // storage full: it is only asked again next time
  }
  return countries;
};

const fetchCities = (country: string, state: string): Promise<string[]> =>
  state ? get("/state/cities/q", { country, state }) : get("/cities/q", { country });

/** Sorted, without doubles. The saved country or state is always in it, also when the API spells it differently. */
const options = (names: string[], current = "") =>
  [...new Set([...names, current])].filter(Boolean).sort((a, b) => a.localeCompare(b));

/** Lists for the country, state and city boxes. Uses our own short list when the API does not answer. */
export function useLocations(country: string, state: string) {
  // Asks again after 2, 4 and 8 seconds when the API is busy
  const settings = {
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 3,
    retryDelay: (attempt: number) => 2000 * 2 ** attempt,
  };

  const { data: countries, isLoading: loadingCountries } = useQuery({
    queryKey: ["locations"],
    queryFn: fetchCountries,
    initialData: () => readSaved()?.countries,
    ...settings,
  });

  const ownStates = Object.keys(GEO_DATA[country] ?? {});
  const states = countries?.[country] ?? ownStates;
  // About 50 small countries have no states: there the city is chosen directly
  const hasNoStates = Boolean(country && countries?.[country] && !states.length);

  const { data: cities, isLoading: loadingCities } = useQuery({
    queryKey: ["locations", country, state],
    queryFn: () => fetchCities(country, state),
    enabled: Boolean(country && (state || hasNoStates)),
    ...settings,
  });

  return {
    countries: options(Object.keys(countries ?? GEO_DATA), country),
    states: options(states, state),
    cities: options([...(cities ?? []), ...(GEO_DATA[country]?.[state] ?? [])]),
    hasNoStates,
    // The API is down and our own list does not have this country
    canTypeState: Boolean(country && !loadingCountries && !hasNoStates && !states.length),
    loadingStates: loadingCountries && !ownStates.length,
    loadingCities,
  };
}
