import { useState } from "react";
import { skipToken, useQuery } from "@tanstack/react-query";

import { useAuthStore } from "../../../store/useAuthStore";
import {
  fetchOrderOptions,
  orderMode,
  orderSatellite,
  productionInputs,
} from "../components/sidebar/api/OrderOptions.service";
import type { OrderOptionsRequest } from "../components/sidebar/api/OrderOptions.service";

/** The Production step of an order: what the API offers for this satellite, mode and area. */
export const useProduction = (
  satelliteName: unknown,
  modeName: unknown,
  aoi: OrderOptionsRequest["aoi"],
  /** What was chosen before, in the request that is ordered now. */
  requested: Record<string, string> = {},
) => {
  const accessToken = useAuthStore((state) => state.accessToken) ?? "";
  // Only what the user chose. The rest follows the defaults of the API.
  const [picked, setPicked] = useState(requested);

  const satellite = orderSatellite(satelliteName);
  const mode = orderMode(modeName);

  const { data, error, refetch } = useQuery({
    queryKey: ["order-options", satellite, mode, aoi],
    queryFn: satellite ? () => fetchOrderOptions({ satellite, mode, aoi }, accessToken) : skipToken,
    staleTime: 0, // Asked again each time the form opens
  });

  return {
    /** False for a satellite the API has no options for. It can be requested without them. */
    hasOptions: Boolean(satellite),
    isReady: !satellite || Boolean(data),
    error: data ? null : error,
    retry: () => void refetch(),
    inputs: productionInputs(data ?? [], picked),
    pick: (key: string, value: string) => setPicked((current) => ({ ...current, [key]: value })),
  };
};

export type Production = ReturnType<typeof useProduction>;
